"""Rebuild numerical data and images in a separate checkout. Run from its root."""

from pathlib import Path
import argparse
import os
import json
import shlex
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCES = json.loads((ROOT / "scripts/sources.json").read_text())
VIEWS = [
    s.split() for s in (ROOT / "optics/views.txt").read_text().splitlines() if s.strip()
]
KIND = list(dict.fromkeys(v[0] for v in VIEWS))


def build(work, steps, jobs, preview=False, models=(), spice=None):
    work = work.resolve()
    assets, gas, mesh = work / "inputs", work / "gas", work / "geometry"
    env = os.environ.copy()
    for key in [
        "OPENBLAS_NUM_THREADS",
        "MKL_NUM_THREADS",
        "VECLIB_MAXIMUM_THREADS",
        "OMP_NUM_THREADS",
    ]:
        env[key] = "1"

    def run(*args, environment=None):
        print("+", shlex.join(map(str, args)), flush=True)
        if not preview:
            subprocess.run(args, cwd=ROOT, check=True, env=env if environment is None else environment)

    def module(name, *args):
        run_env = env
        if name in {"cad.bowl_card", "cad.bowl_cross", "cad.bowl_shutter", "cad.shell_card"}:
            # Use the bundled font's modification time for derived TrueType subsets.
            run_env = env.copy()
            run_env.setdefault("SOURCE_DATE_EPOCH", "1699201241")
        run(sys.executable, "-m", name, *map(str, args), environment=run_env)

    def compile_native(name, folder, output):
        run(
            os.environ.get("CXX", "c++"),
            "-std=c++17",
            "-O3",
            "-fPIC",
            "-shared",
            f"sim/{name}.cpp",
            "-o",
            folder / (output + ".so"),
        )

    def move_volumes(pattern):
        found = list(gas.glob(pattern))
        if not preview and not found:
            raise FileNotFoundError(pattern)
        for src in found:
            print(src.name, "→", mesh)
            if not preview:
                shutil.copyfile(src, mesh / src.name)

    if not preview:
        for p in (
            assets,
            gas,
            mesh,
            work / "pressure",
            work / "bubble",
            ROOT / "web/public/optics",
            ROOT / "web/public/lab",
        ):
            p.mkdir(parents=True, exist_ok=True)

    for stage in steps:
        print("==", stage, flush=True)
        if stage in ("sources", "filters"):
            urls = (
                SOURCES
                if stage == "sources"
                else json.loads((ROOT / "scripts/filters.json").read_text())
            )
            for key, url in urls.items():
                run(
                    "curl",
                    "--fail",
                    "--location",
                    "--retry",
                    "2",
                    "--output",
                    assets / key,
                    url,
                )
            if stage == "sources" and not preview:
                key = "artist_workshop_2k.hdr"
                shutil.copyfile(assets / key, ROOT / "web/public/optics" / key)
        if stage == "check":
            run(sys.executable, "-m", "pytest", "tests/sim", "-q")
        if stage == "geometry":
            module("cad.folio")
            module("cad.cassettes")
            module("cad.for_render", mesh)
            module("cad.fixture", mesh)
            module("cad.curl_coupon")
            module("cad.shutter", mesh)
            module("cad.mirror", mesh)
            module("cad.reader", mesh)
            module("cad.diaphragm", mesh)
            module("sim.elastic", work / "flex")
        if stage == "planar":
            module("sim.panel_gain", work / "gain", "--compute")
        if stage == "metal":
            for f in [
                "gallium",
                "pickup3d",
                "identify",
                "paired",
                "contact",
                "contact3d",
                "tracks",
                "layer",
                "retention",
                "timing",
                "mirror",
                "mirror3d",
            ]:
                module("sim." + f)
            module("sim.pad_search", work / "pads", "--search")
            module("sim.grains", work / "grains")
        if stage == "sensing":
            for f in [
                "sim.interface",
                "sim.porro",
                "cad.porro",
                "sim.optical_bounds",
                "sim.footprint",
            ]:
                module(f)
        if stage == "sliding":
            stripe = work / "stripe"
            module("sim.sliding", work / "sliding")
            module("sim.striped", stripe)
            for dx in [0.25, 0.20]:
                module("sim.striped", stripe, "--check", dx)
            module("sim.striped", stripe, "--publish")
            for dx in [0.2, 0.125, 0.1]:
                module("sim.crosscheck", stripe, "--step", dx)
            module("sim.crosscheck", stripe)
        if stage == "pressure":
            p = work / "pressure"
            for phase in ["search", "ranges"]:
                module("sim.diaphragm_study", p, phase, "--jobs", jobs)
            module("sim.pressure_rank", p, "--jobs", jobs)
            module("sim.pressure_rank", p, "--jobs", jobs, "--validate")
            module("sim.pressure_report", p, "--jobs", jobs)
            module("sim.squeeze", "--jobs", jobs)
            module("sim.ports")
        if stage == "merge":
            paths = []
            for name, dx, n, m in [
                ("fine", 0.075, 27000, 151),
                ("middle", 0.1, 15200, 80),
                ("coarse", 0.125, 9728, 65),
            ]:
                paths.append(work / name)
                module("sim.fusion", paths[-1], "--dx", dx, "--steps", n, "--frames", m)
            module("cad.fluid_mesh", mesh, *paths)
            module("cad.loft", mesh)
        if stage == "prism":
            module("sim.prism_drop", mesh)
            module("sim.prism_card", mesh)
            module("sim.compare_flow", work, "--compute", "--jobs", jobs)
            module("cad.for_render", mesh, work / "p13")
        if stage == "bubble":
            compile_native("bubble", work / "bubble", "bubble")
            module("sim.bubble", work / "bubble")
            module("sim.highlights", work / "bubble")
            module("cad.bubble")
        if stage == "neon":
            compile_native("neon", gas, "trace")
            compile_native("avalanche", gas, "avalanche")
            module("sim.neon_data", assets, gas)
        if stage == "comb-screen":
            compile_native("neon", gas, "trace-filament")
            studies = "screening digits checks rail retainer guarded".split()
            module("sim.wire_trials", gas, *studies, "--jobs", jobs)
            module("sim.wire_report", gas, mesh, "screen")
        if stage == "comb-field":
            compile_native("hot", gas, "steady")
            studies = (
                "progression small adapt finale offsets variables refine lowest contact tuning "
                "compensated widths levels cross stress balance verify"
            ).split()
            module("sim.wire_runs", gas, *studies, "--jobs", jobs)
        if stage == "comb-shape":
            module("cad.hot_panel", mesh)
            module("cad.comb_card")
            module("sim.wire_hood")
        if stage == "comb-report":
            module("sim.wire_report", gas, mesh, "core", "stress", "balance", "verify")
            module("sim.wire_light", gas, mesh, assets)
            module("sim.wire_filter", gas, assets)
        if stage == "comb-drive":
            exe = spice.resolve() if spice else shutil.which("ngspice")
            if not exe and not preview:
                raise FileNotFoundError(
                    "Install ngspice or use --spice /path/to/ngspice"
                )
            module("sim.wire_heat", gas, "--jobs", jobs)
            module("sim.wire_circuit", gas, exe or "ngspice")
            module("sim.wire_clock", gas, exe or "ngspice", "--jobs", jobs)
            module("sim.wire_repeat", "--jobs", jobs)
        if stage == "emission":
            module("sim.emission", gas)
            module("sim.emission", gas, "--h", 0.1, "--rows", 0, 1, 4, 6)
            module(
                "sim.emission",
                gas,
                "--digits",
                *range(10),
                "--guard",
                0,
                "--rows",
                3,
                4,
                6,
                0,
            )
            module(
                "sim.electron_survey",
                gas,
                "screening",
                "checks",
                "planes",
                "driven",
                "comparison",
                "response",
                "labels",
                "sheet",
                "residence",
                "--jobs",
                jobs,
            )
            module("sim.electron_report", gas)
            module("sim.radiance", assets, gas)
            move_volumes("emission-8-*.npz")
        if stage == "feedback":
            module("sim.backing", gas)
            for variant in [[], ["--panels", 24], ["--step", 0.25], ["--step", 0.125]]:
                module("sim.shutter", gas, *variant)
            module(
                "sim.feedback",
                gas,
                "sweep",
                "materials",
                "cross",
                "pressures",
                "late",
                "backing",
                "support_check",
                "cycle",
                "resolution",
                "matching",
                "trade",
                "--jobs",
                jobs,
            )
            run(
                sys.executable,
                "-c",
                "from pathlib import Path; import sys; from sim.distribution import benchmark; benchmark(Path(sys.argv[1]),int(sys.argv[2]),6000)",
                gas,
                str(jobs),
            )
            module("sim.feedback_report", gas)
            module("sim.backfield")
            module("sim.sag")
            module("sim.polarity", gas, "--jobs", jobs)
            module("sim.rebin", gas, "--jobs", jobs)
            module("sim.flare", assets, gas, gas)
            move_volumes("radiance-*.npz")
        if stage == "patch":
            module(
                "sim.patch",
                gas,
                "base",
                "large",
                "fine",
                "finer",
                "short",
                "long",
                "af",
                "near",
                "far",
            )
            module("sim.patch_slide", gas, "moving", "refined", "expanded")
            module(
                "sim.patch_rate",
                gas,
                "glass",
                "bare16",
                "film",
                "fouled",
                "thick",
                "narrow",
                "mesh",
                "spec",
            )
            module(
                "sim.patch_gas",
                gas,
                "screen",
                "matched",
                "loss",
                "fair",
                "controls",
                "opposite",
                "leak",
                "runoff",
                "contrast",
                "extended",
                "pace",
                "--jobs",
                jobs,
            )
            module("sim.patch_report", gas)
            move_volumes("patch-map-*.npz")
        if stage == "reader":
            if not all(
                (gas / f"patch-{key}.json").is_file()
                for key in ("moving", "refined", "expanded")
            ):
                module("sim.patch_slide", gas, "moving", "refined", "expanded")
            module(
                "sim.track_reader",
                gas,
                "moving",
                "near",
                "medium",
                "thin",
                "refined",
                "expanded",
                "between",
                "collect",
            )
            module("sim.reader_check")
            module("sim.reader_audit", gas, "scan")
            module("sim.reader_audit", gas, "resolution")
            module("sim.reader_audit", gas, "collect")
            module(
                "sim.reader_design", gas, "moving", "medium", "near", "thin", "collect"
            )
        if stage == "bridge":
            module("sim.bridge")
            module("cad.bridge", mesh)
        if stage == "facing":
            module("sim.facing", gas, "--jobs", jobs)
            module("sim.facing_report", gas)
        if stage == "liner":
            for study in ("liner", "rear_gap", "dividers"):
                module("sim." + study, gas, "--jobs", jobs)
        if stage == "flex":
            module("sim.liner_plate")
            for study in ("liner_flex", "liner_contact"):
                module("sim." + study, "--jobs", jobs)
        if stage == "streak":
            module("sim.residue", gas, "--jobs", jobs)
        if stage == "kinetic":
            for solver in ("pulse", "pulse_ray", "resonance", "guide"):
                compile_native(solver, gas, solver)
        if stage == "pulse":
            module("sim.pulse_delay", gas, "--jobs", jobs)
            for mode in ("seeds", "histories", "batch"):
                module("sim.pulse_trials", gas, mode, "--jobs", jobs)
            module("sim.pulse_report", gas, "first", "pulses")
            module("sim.pulse_volume", gas)
            move_volumes("pulse-map-*.npz")
        if stage == "relay":
            for mode in ("screen", "evolve"):
                module("sim.pair_trials", gas, mode, "--jobs", jobs)
            module("sim.pair_report", gas, "relay")
        if stage == "recheck":
            module("sim.screen_check", gas, "--jobs", jobs)
            module("sim.pair_report", gas, "verify")
        if stage == "flash":
            module("sim.flash_report", gas)
            module("sim.vision_spot", gas)
        if stage == "uv":
            module("sim.line_flight", gas, "--jobs", jobs)
            module("sim.uv_report", gas)
        if stage == "guide":
            module("sim.guide", gas, "--jobs", jobs)
            module("sim.guide_route", gas, "--jobs", jobs)
        if stage == "rings":
            module("sim.ring_design", jobs)
            module("cad.rings", mesh)
        if stage == "oilview":
            module("sim.oil_report")
        if stage == "relax":
            module("sim.vane_time")
            module("sim.vane_early")
            module("sim.vane_seat")
            module("cad.coin_cam")
            module("cad.quiet", mesh)
        if stage == "oxygen":
            module("sim.oxygen_report", work / "oxygen", "--jobs", jobs)
            module("sim.oxygen_pull", "--jobs", jobs)
        if stage == "attraction":
            module("sim.turn_charge", "--jobs", jobs)
        if stage == "core":
            cache = work / "core"
            module("sim.core_runs", cache, "--jobs", jobs)
            module("sim.core_report", cache)
            module("sim.core_slice")
            module("sim.core_trial")
            module("sim.core_network", "--jobs", jobs)
            options = ["--spice", spice.resolve()] if spice else []
            module("sim.core_amp", *options)
            module("cad.core_pack", mesh)
        if stage == "shell":
            module("sim.shell_atlas")
            module("sim.shell_space")
            module("sim.shell_trials")
            module("sim.shell_map")
            module("sim.shell_search")
            module("sim.shell_repeat", "--jobs", jobs)
            module("sim.shell_edge")
            module("sim.shell_modes")
            module("sim.shell_support")
            options = ["--spice", spice.resolve()] if spice else []
            module("sim.shell_circuit", *options)
            module("sim.shell_width", "--jobs", jobs)
            module("sim.shell_stock")
            module("sim.shell_window")
            module("sim.shell_fraction")
            module("sim.shell_guard")
            module("sim.shell_leads")
            module("sim.shell_sight", "--jobs", jobs)
            module("sim.shell_sections", "--jobs", jobs)
            module("sim.shell_round", "--jobs", jobs)
            module("sim.shell_three", "--jobs", jobs)
            module("sim.shell_fan", "--jobs", jobs)
            module("sim.shell_contrast")
            module("sim.shell_blind", "--jobs", jobs)
            module("cad.shell_pack")
            module("cad.shell_card")
            module("sim.shell_photo")
        if stage == "bowl-sources":
            module("sim.bowl_sources", work / "bowl", "--download")
        if stage == "bowl":
            options = ["--spice", spice.resolve()] if spice else []
            module("sim.bowl_report", work / "bowl", *options)
            module("sim.bowl_optics")
            module("sim.bowl_chord")
            module("cad.bowl_pack", mesh)
            module("cad.bowl_card")
            module("sim.bowl_turn", work / "bowl")
            module("sim.bowl_depth", work / "bowl")
            module("sim.bowl_forecast")
            module("sim.bowl_drive")
            module("sim.bowl_spots")
            module("sim.bowl_stress")
            module("sim.bowl_pair")
            module("cad.bowl_shutter")
            module("sim.bowl_gloss_report")
            module("sim.bowl_centres")
            module("sim.bowl_clear")
            module("sim.bowl_anchor")
            module("sim.bowl_chart")
            module("cad.bowl_cross")
        if stage == "cups":
            sock, bare = work / "cups" / "socket", work / "cups" / "bare"
            module("sim.cup_runs", sock, "--socket", "--jobs", jobs)
            module("sim.cup_runs", bare, "--jobs", jobs)
            options = ["--spice", spice.resolve()] if spice else []
            module("sim.cup_report", sock, bare, *options)
            module("cad.cup_pack", mesh)
        if stage == "peel-sources":
            module("sim.peel_sources",work/"peel","--download")
        if stage == "peel":
            options = ["--spice", spice.resolve()] if spice else []
            module("sim.peel_report",work/"peel",*options)
            module("sim.peel_balance")
            module("sim.peel_continuous")
        if stage == "stagger":
            cache = work / "stagger"
            module("sim.stagger_runs", cache, "--jobs", jobs)
            module("sim.stagger_report", cache)
            module("sim.stagger_collar", "--jobs", jobs)
            options = ["--spice", spice.resolve()] if spice else []
            module("sim.stagger_readout", cache, *options)
            module("cad.core_pack", mesh, "--stagger")
        if stage == "rail":
            module("sim.rail_cases", "--jobs", jobs)
            module("sim.rail_water", "--jobs", jobs)
            module("sim.rail_interpolate", "--jobs", jobs)
            module("sim.rail_light")
            module("sim.rail_guard")
            module("sim.rail_mask")
            module("cad.rail_pack", mesh)
            module("cad.rail_card")
        if stage == "tilt":
            module("sim.tilt_runs", "--jobs", jobs)
            module("sim.tilt_paths", "--jobs", jobs)
            module("sim.tilt_decode", "--jobs", jobs)
            module("sim.tilt_null", "--jobs", jobs)
            module("sim.tilt_dose")
            module("sim.tilt_modal", "--jobs", jobs)
            module("sim.tilt_skin", "--jobs", jobs)
            module("sim.tilt_rows", "--jobs", jobs)
            module("sim.tilt_checks")
            module("sim.tilt_bench")
            module("cad.tilt_pack", mesh)
            module("cad.tilt_guide", mesh)
        if stage == "head":
            module("sim.head_range", "--jobs", jobs)
            module("sim.head_report")
            module("sim.head_breath")
            module("sim.head_edge")
            module("cad.head_pack", mesh)
        if stage == "force":
            module("sim.force_report")
        if stage == "loupe":
            module("sim.loupe_grid","--jobs",jobs)
            module("sim.loupe_grid","--jobs",jobs,"--raise-cell")
            module("sim.loupe_roll","--jobs",jobs)
            module("sim.loupe_view")
            module("sim.loupe_capacity")
            module("sim.loupe_route")
            module("sim.loupe_desk")
            module("sim.loupe_mask")
            module("cad.loupe_card")
            module("cad.loupe_pack")
        if stage == "transit":
            module("sim.transit_run", work / "transit", "--jobs", jobs)
            module("sim.transit_view", work / "transit")
            module("sim.transit_report", work / "transit")
            module("cad.transit_card")
            run("node", "scripts/transit_paper.mjs")
            run("node", "scripts/transit_check.mjs")
        if stage == "turn":
            module("sim.turn_report", "--jobs", jobs)
        if stage == "current":
            options = ["--spice", spice.resolve()] if spice else []
            module("sim.vane_amp", *options)
            module("sim.vane_current")
            module("sim.vane_corners", "--jobs", jobs)
            module("sim.vane_window", "--jobs", jobs)
        if stage == "vane":
            module("sim.vane_report")
            module("cad.vane_cam")
            module("cad.vane", mesh)
        if stage == "vane3d":
            module("sim.vane_3d")
        if stage == "memory":
            module("sim.oil_memory")
            module("sim.oil_gate")
            module("cad.through", mesh)
        if stage == "settled":
            module("sim.orbit_stop")
        if stage == "orbit":
            module("sim.orbit")
            module("sim.orbit_wall")
            module("sim.orbit_flow")
            module("sim.orbit_lid")
            module("sim.orbit_focus")
            module("sim.orbit_lock")
            module("sim.orbit_shape")
            module("sim.orbit_season")
            module("sim.orbit_oil")
            module("sim.orbit_pressure")
            module("cad.orbit", mesh)
        if stage == "sleeve":
            module("sim.sleeve_gates", "--jobs", jobs)
            module("sim.sleeve_report", "--jobs", jobs)
            module("sim.footprint_trials", "--jobs", jobs)
            module("sim.annular_audit", "--jobs", jobs)
            module("sim.annular_route")
            module("cad.bounce", mesh, "sleeve")
            module("cad.annular_cam")
            module("cad.annular", mesh)
        if stage == "lift":
            compile_native("meridian", gas, "meridian")
            module("sim.meridian_runs", gas, "--jobs", jobs)
            module("sim.meridian_report", gas)
            module("sim.meridian_glass", gas, "--jobs", jobs)
            module("sim.meridian_alias", gas, "--jobs", jobs)
        if stage == "bounce":
            module("sim.bounce_sweep", "--jobs", jobs)
            module("sim.bounce_report", "--jobs", jobs)
            options = ["--spice", spice.resolve()] if spice else []
            module("sim.bounce_meter", *options)
            module("cad.bounce", mesh)
        if stage == "split":
            module("sim.split_path", "--jobs", jobs)
            module("sim.split_fit")
            module("sim.split_bend")
            module("sim.split_posts", "--jobs", jobs)
            module("sim.split_reflow", "--jobs", jobs)
            for name in ("split_trials", "split_cohort"):
                module("sim." + name, gas, "--jobs", jobs)
            module("sim.split_report", gas)
            module("cad.split", mesh)
        if stage in ("split", "meter"):
            options = ["--spice", spice.resolve()] if spice else []
            module("sim.split_meter", *options)
            module("sim.split_cycle", *options)
            module("sim.split_null")
        if stage == "ratio":
            for name in ("ratio", "ratio_records", "ratio_stress", "ratio_corner"):
                module("sim." + name, "--jobs", jobs)
            module("sim.ratio_report")
        if stage == "edge":
            module("sim.glass_report", "--jobs", jobs)
            module("sim.glass_focus", "--jobs", jobs)
        if stage == "board":
            module("sim.rim_board", "--jobs", jobs)
            module("sim.glass_history", "--jobs", jobs)
            module("cad.board_cam")
            module("cad.board_sheet")
            module("cad.board_check")
            module("cad.board", mesh)
        if stage == "rim":
            module("sim.rim_report", gas, "--jobs", jobs)
        if stage == "induction":
            module("sim.induction", gas, "--jobs", jobs)
            module("sim.induction_report", gas)
        if stage == "render":
            for kind in models or KIND:
                for v in VIEWS:
                    if v[0] != kind:
                        continue
                    extra = (
                        [assets]
                        if v[4] in ("room", "close")
                        or kind
                        in (
                            "pressure",
                            "fixture",
                            "patch",
                            "reader",
                            "bridge",
                            "pulse",
                            "rings",
                            "board",
                            "split",
                            "bounce",
                            "sleeve",
                            "annular",
                            "orbit",
                            "orbitpair",
                            "oildrum",
                            "settled",
                            "through",
                            "memory",
                            "vane",
                            "quiet",
                            "coin",
                            "turn",
                            "transit",
                            "rail",
                            "core",
                            "stagger",
                            "peel",
                            "cups",
                            "bowl",
                            "shell",
                            "loupe",
                            "comb",
                        )
                        and v[4] != "glb"
                        else []
                    )
                    run(
                        "blender",
                        "-b",
                        "--factory-startup",
                        "--python-exit-code",
                        "1",
                        "-P",
                        "optics/objects.py",
                        "--",
                        mesh,
                        *v,
                        *extra,
                    )
                run(sys.executable, "optics/media.py", mesh, kind)
                if kind == "rail":
                    module("sim.rail_probe", mesh)
                    module("sim.rail_frames", mesh)
                if kind == "loupe":
                    module("sim.loupe_mask")
                if kind == "transit":
                    run("node", "scripts/transit_check.mjs")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "work",
        type=Path,
        help="Private scratch directory, outside the published web tree",
    )
    p.add_argument(
        "steps",
        nargs="+",
        choices="check sources geometry planar metal sensing sliding pressure merge prism bubble neon emission feedback patch reader bridge facing liner flex streak kinetic pulse relay recheck induction flash uv guide rings rim board edge ratio split meter bounce sleeve lift orbit settled oilview memory vane vane3d relax current turn transit loupe force head tilt rail core stagger peel-sources peel cups bowl-sources bowl shell attraction oxygen filters comb-screen comb-field comb-shape comb-report comb-drive render".split(),
    )
    p.add_argument("--jobs", type=int, default=3)
    p.add_argument(
        "--preview", action="store_true", help="Print commands without executing them"
    )
    p.add_argument("--models", nargs="+", choices=KIND)
    p.add_argument(
        "--spice",
        type=Path,
        help="Optional ngspice executable for split, meter, bounce, current, core, stagger, peel, cups, bowl, shell and comb-drive",
    )
    args = p.parse_args()
    if args.jobs < 1:
        p.error("jobs must be positive")
    if args.work.resolve().is_relative_to(ROOT / "web"):
        p.error("Use a scratch directory outside web.")
    build(**vars(args))

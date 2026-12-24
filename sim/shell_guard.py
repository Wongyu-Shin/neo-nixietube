"""Check if two borderline decisions depend on angular and radial resolution."""

from itertools import product
from .shell_edge import FINER
from .shell_fraction import STEP, THIN, FINE, row, table, save


def run():
    rows = []
    for mesh in [STEP, THIN, FINE, FINER]:
        for ratio in [-0.5, -0.45, -0.4]:
            t = row(0.145, 0.049, 4.6, 1.25, 90, mesh, ratio, source="voltage")
            rows.append(t)
            print(mesh.degree, ratio, t["k400"], flush=True)
        for height, thick in product([0.048, 0.049], [0.14, 0.145, 0.15]):
            t = row(thick, height, 6.7, 1.15, 100, mesh, source="edge")
            rows.append(t)
            print(mesh.degree, height, thick, t["e"], flush=True)
    table("guard", rows)
    save("guard", dict(rows=rows), digits=11)


if __name__ == "__main__":
    run()

"""Check the static Pages artifact, including the repo sub-path. Standard library only."""

import os
import json
import re
import struct
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit, unquote

WEB = Path(__file__).resolve().parents[2] / "web" / "workshop"
OUT = WEB / "out"
BASE = os.getenv("NEXT_PUBLIC_BASE_PATH", "").rstrip("/")
ORIGIN = "https://preview.invalid"
PAGES = (
    "",
    "build",
    "nixie",
    "nixie/bend",
    "nixie/check",
    "nixie/gas",
    "fountain",
    "fountain/test",
    "fountain/vessel",
    "fountain/poles",
    "fountain/rock",
    "fountain/orbit",
    "fountain/liner",
    "fountain/bottle",
    "fountain/probe",
    "fountain/coin",
    "fountain/sole",
    "fountain/single",
    "fountain/measure",
    "fountain/cup",
    "fountain/contact",
    "fountain/contact/pail",
    "fountain/fiber",
    "fountain/sectors",
    "fountain/light",
    "fountain/atmosphere",
    "fountain/wall",
    "fountain/optics",
    "fountain/waves",
    "fountain/beat",
    "fountain/swing",
    "matrix",
)


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.source = source
        self.ids = set()
        self.links = []
        self.title = False
        self.headings = 0
        self.text = []
        self.feed(source.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "html":
            assert values.get("lang") == "ko"
        if tag == "h1":
            self.headings += 1
        if tag == "title":
            self.title = True
        if name := values.get("id"):
            assert name not in self.ids, (self.source, "duplicate id", name)
            self.ids.add(name)
        for prop in ("href", "src", "poster"):
            if value := values.get(prop):
                self.links.append(value)
        if tag == "img":
            assert "alt" in values, (self.source, values)
        if tag == "video":
            assert "controls" in values and "autoplay" not in values

    def handle_data(self, data):
        if self.cdata_elem is None:
            self.text.append(data)


def check_glb(path):
    raw = path.read_bytes()
    magic, version, size, n, chunk = struct.unpack_from("<4sIII4s", raw)
    assert (magic, version, size, chunk) == (b"glTF", 2, len(raw), b"JSON"), path
    gltf = json.loads(raw[20 : 20 + n])
    assert gltf["meshes"] and gltf["nodes"] and gltf["scenes"], path
    assert not any("uri" in p for tag in ("buffers", "images") for p in gltf.get(tag, [])), path
    assert all(p["byteLength"] > 0 for p in gltf["buffers"]), path


def check():
    sources = {OUT / d / "index.html" for d in PAGES}
    generated = {q for q in OUT.rglob("index.html") if q.parent.name not in ("404", "_not-found")}
    assert sources == generated, sources ^ generated
    documents = {source: Page(source) for source in sorted(sources | {OUT / "404.html"})}
    checked = 0
    linked = set()
    for source, page in documents.items():
        assert page.title and page.headings == 1, (source, page.headings)
        local = source.relative_to(OUT).as_posix().removesuffix("index.html")
        ref = ORIGIN + BASE + "/" + local
        for link in page.links:
            url = urlsplit(urljoin(ref, link))
            if url.hostname != "preview.invalid":
                assert url.scheme in ("https", "data"), (source, link)
                continue
            path = unquote(url.path)
            assert path.startswith(BASE + "/"), (source, link)
            dst = OUT / path[len(BASE) + 1 :]
            if dst.is_dir():
                dst = dst / "index.html"
            assert dst.is_file() and dst.stat().st_size > 0, (source, link)
            if url.fragment and dst in documents:
                assert unquote(url.fragment) in documents[dst].ids, (source, link)
            checked += 1
            linked.add(dst)
    for part, words in {
        "fountain": ("방울", "가정", "정격", "어닐링", "보류"),
        "build": ("22,002원", "246,976원", "86,628원"),
        "fountain/atmosphere": ("헬륨", "차압", "투과", "산소", "이온", "검증"),
        "fountain/wall": ("눈금", "전반사", "열린 원통", "주황색", "브라우저", "1.060 mm", "0.081 mm"),
        "fountain/orbit": (
            "1.16 mm",
            "99.1 mm²",
            "0.39 mm",
            "접촉선",
            "기존 전하",
            "정격",
            "내파",
            "발광",
        ),
        "fountain/sectors": ("한 코일", "두 띠", "무게중심", "광원", "판정", "타원", "전하"),
        "fountain/measure": ("안지름", "0.1 mm", "같은 컵", "접촉각", "16 g", "겹침", "기밀"),
        "fountain/contact/pail": ("전하", "패러데이", "순전하", "교정", "멀티미터", "가정", "8,802원", "모의실험"),
        "fountain/contact": (
            "맨유리", "3.3 mm", "전하", "산소", "비접촉", "기준", "5.97", "기압계",
            "접촉선", "아래판", "교정", "잔사", "소다석회", "세 쌍", "H372", "미확인",
        ),
        "fountain/fiber": (
            "유리봉",
            "0.719 mm",
            "0.751 mm",
            "100.79 kPa",
            "87.99 kPa",
            "받침",
            "어닐링",
            "전기력선",
            "30 µC/m²",
            "실험실",
            "1,785,472",
            "150,772원",
            "고정",
            "510 nm",
        ),
        "fountain/cup": ("4 mm", "12 V", "3 A", "9.2 µm", "42,082원", "97,820원", "시험실"),
        "fountain/single": (
            "반사광",
            "내파",
            "어닐링",
            "8 mm",
            "139,902원",
            "1.25 W",
            "전위차",
            "압력 경계",
            "4 Torr",
            "192,444원",
        ),
        "fountain/sole": ("9.20 mm", "10.5 mm", "18,140원", "4,000원", "0.0277 mm", "7.13 mm"),
        "fountain/coin": ("17.2 mm", "47.2 mm", "100원", "USB", "1.6 mm", "33,746원", "9.6 mm"),
        "fountain/probe": ("16.2 mm", "USB", "A0", "D4", "680 Ω", "192", "1.2%", "33,746원", "30 mm"),
        "fountain/bottle": ("27 mm", "GL 45", "꺼내", "내파", "투과", "4 Torr", "171,748원", "어닐링"),
        "fountain/liner": ("백운모", "이음매", "내파", "근접 효과", "0.93 mm", "4 W", "17 mm"),
        "fountain/rock": ("1.10 mm", "0.41 mm", "산화막", "접촉대전", "3 A", "5 V", "구리 고리"),
        "fountain/poles": ("표식", "남쪽 끝", "단독", "닫음", "0.50초", "5 V"),
        "fountain/vessel": ("정격", "압력", "어닐링", "바닥", "코일", "내파"),
        "fountain/light": ("차압", "누설", "방호", "자체 발광", "내파"),
        "fountain/beat": ("주황선", "광선", "접촉선", "기체", "3.63 µm"),
        "fountain/swing": ("5 V", "85바퀴", "BOUT1", "고리", "0.622", "구리"),
        "fountain/test": ("5 V", "구리", "전류"),
        "nixie/gas": ("24 V", "실험", "전압"),
    }.items():
        combined = "".join(documents[OUT / part / "index.html"].text)
        for word in words:
            assert word in combined, (part, word)
    # Keep the discontinued internal rod off the current user journeys.
    for part in ("", "build", "fountain", "fountain/cup", "fountain/single", "fountain/contact", "fountain/contact/pail"):
        page = documents[OUT / part / "index.html"]
        assert "유리봉" not in "".join(page.text), part
        assert all("fiber/" not in link for link in page.links), part
        assert any("/fountain/contact/" in link for link in page.links), part
    assets = [p for p in (WEB / "public").rglob("*") if p.is_file()]
    for file in assets:
        target = OUT / file.relative_to(WEB / "public")
        raw = target.read_bytes()
        assert raw and raw == file.read_bytes(), target
        assert not re.search(rb"/Users/|/private/tmp/|/home/runner/", raw), target
        if target.suffix == ".glb":
            check_glb(target)
        if target.suffix == ".hdr":
            assert raw.startswith(b"#?RADIANCE\n") and b"-Y 512 +X 1024\n" in raw[:100], target
        if target.name == "orbit-surface.f32":
            assert len(raw) == 96 * 63 * 121 * 4
        if target.name == "sectors-surface.f32":
            assert len(raw) == 5 * 96 * 47 * 97 * 4
        if target.name == "fiber-surface.f32":
            assert len(raw) == 98 * 4211 * 4
        if target.name == "fiber-chance.f32":
            assert len(raw) == 102 * 101 * 6 * 4
        if target.name == "fiber-impact.u32":
            assert len(raw) == 102 * 80 * 80 * 4
        if target.name == "cup-surface.f32":
            assert len(raw) == 96 * 24 * 97 * 4
        if target.name == "single-surface.f32":
            assert len(raw) == 4 * 96 * 24 * 97 * 4
        if target.name == "rock-surface.f32":
            assert len(raw) == 96 * 32 * 121 * 4
        if target.suffix == ".pdf":
            assert raw.startswith(b"%PDF-") and b"%%EOF" in raw[-256:], target
    # The binary heat maps are requested only when the user enters the experiment.
    orphans = [p.name for p in (OUT / "plans").iterdir() if p not in linked and p.name != "neon-map.bin"]
    assert not orphans, orphans
    print(f"Checked {len(sources)} pages and 404, {checked} internal links, {len(assets)} static assets")


if __name__ == "__main__":
    check()

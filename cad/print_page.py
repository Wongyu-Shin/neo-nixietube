"""A4 optical tests in millimetres. Use the site's bundled Pretendard font."""

from contextlib import contextmanager
from tempfile import TemporaryDirectory
from pathlib import Path
import matplotlib as mpl
from matplotlib.figure import Figure
from matplotlib.font_manager import FontProperties
from matplotlib.patches import PathPatch, Rectangle
from matplotlib.path import Path as Shape
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from shapely.geometry.polygon import orient

U = 72 / 25.4
INK = "#162530"
GREY = "#42586a"
ACCENT = "#ae410c"
ORANGE = "#ffad67"
FONT = Path(__file__).resolve().parents[1] / "web/public/fonts/PretendardVariable.woff2"


class Page:
    def __init__(self, folder):
        self.fonts = []
        source = TTFont(FONT)
        for weight in [480, 720]:
            f = instantiateVariableFont(source, {"wght": weight})
            f.flavor = None
            dest = Path(folder) / f"page-{weight}.ttf"
            f.save(dest)
            self.fonts.append(FontProperties(fname=str(dest)))
        self.fig = Figure(figsize=(210 / 25.4, 297 / 25.4))
        self.ax = self.fig.add_axes([0, 0, 1, 1], xlim=(0, 210), ylim=(297, 0))
        self.ax.set_axis_off()

    def box(self, x, y, w, h, fill="none", line=INK, lw=0.18):
        self.ax.add_patch(
            Rectangle((x, y), w, h, facecolor=fill, edgecolor=line, lw=U * lw)
        )

    def line(self, x, y, x2, y2, c=INK, w=0.2):
        self.ax.plot([x, x2], [y, y2], color=c, lw=w * U, solid_capstyle="butt")

    def txt(self, x, y, msg, size=3.3, c=INK, bold=False, align="left"):
        self.ax.text(
            x,
            y,
            msg,
            ha=align,
            va="center",
            fontsize=size * U,
            color=c,
            fontproperties=self.fonts[int(bold)],
        )

    def polygon(self, geom, x, y, c=INK, scale=1):
        if geom.geom_type == "MultiPolygon":
            for g in geom.geoms:
                self.polygon(g, x, y, c, scale)
        else:
            g = orient(geom)
            path = Shape.make_compound_path(
                *(
                    Shape(
                        [(x + u * scale, y - v * scale) for u, v in r.coords],
                        closed=True,
                    )
                    for r in [g.exterior, *g.interiors]
                )
            )
            self.ax.add_patch(PathPatch(path, facecolor=c, edgecolor="none"))

    def heading(self, code, title, sub):
        self.txt(13, 13, code, 3.2, ACCENT, True)
        self.txt(13, 21.5, title, 6.5, INK, True)
        self.txt(13, 29.5, sub, 3.15, GREY)
        self.txt(172, 13, "검사선   50 mm", 3.15, INK, True, "center")
        self.line(147, 20, 197, 20, w=0.26)
        for x in range(147, 198, 5):
            self.line(
                x, 17.5 if x in (147, 197) else 19, x, 22 if x in (147, 197) else 20.5
            )
        self.line(13, 36, 197, 36, c=GREY, w=0.15)

    def footer(self, text):
        self.line(13, 277, 197, 277, c=GREY, w=0.15)
        self.txt(13, 282, text, 2.8, GREY)
        self.txt(197, 282, "NEO NIXIE LAB", 2.8, GREY, True, "right")


@contextmanager
def sheet(file, title):
    with (
        TemporaryDirectory(prefix="print-") as temp,
        mpl.rc_context(
            {
                "pdf.fonttype": 42,
                "svg.fonttype": "path",
                "svg.hashsalt": "neo-nixie",
                "pdf.compression": 8,
            }
        ),
    ):
        p = Page(temp)
        yield p
        p.fig.savefig(
            file,
            format="pdf",
            metadata={"Title": title, "CreationDate": None, "Creator": "Neo Nixie Lab"},
        )

"""Fuentes recortadas para la web: mismas letras, pero solo los caracteres de los idiomas de la app (latín y cirílico)
y solo los iconos que se usan. Pesan unas cinco veces menos que las originales. La app instalada lleva las completas.

    pip install fonttools
    python app/scripts/fuentes_web.py            # las genera en app/assets/fonts/web
    python app/scripts/fuentes_web.py --check    # avisa si falta algún icono (tras usar uno nuevo)
"""
import json, re, sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

APP = Path(__file__).resolve().parents[1]
OUT = APP / "assets/fonts/web"
NM = APP / "node_modules/@expo-google-fonts"
TEXT = ["fira-sans/400Regular/FiraSans_400Regular", "fira-sans/500Medium/FiraSans_500Medium", "fira-sans/600SemiBold/FiraSans_600SemiBold",
        "fira-sans-condensed/600SemiBold/FiraSansCondensed_600SemiBold", "fira-sans-condensed/700Bold/FiraSansCondensed_700Bold"]
RANGES = "U+0020-007E,U+00A0-024F,U+02BB-02DD,U+0300-0331,U+0400-045F,U+0490-0491,U+1E00-1EFF,U+2000-206F,U+20A0-20BF,U+2116,U+2122,U+2190-2199,U+2212,U+2248,U+2260-2265"
VENDOR = APP / "node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons"


def used_icons() -> dict[str, int]:
    """Todo texto entrecomillado del código que sea el nombre de un icono (de más, nunca de menos)."""
    glyphs = json.loads((VENDOR / "glyphmaps/Ionicons.json").read_text(encoding="utf-8"))
    found = set()
    for folder in ("src", "app"):
        for f in (APP / folder).rglob("*.ts*"):
            if "locales" not in f.parts:
                found |= set(re.findall(r"""['"`]([a-z0-9-]+)['"`]""", f.read_text(encoding="utf-8")))
    found |= {n.removesuffix("-outline") for n in found}      # la pestaña activa usa el icono relleno
    return {n: glyphs[n] for n in sorted(found) if n in glyphs}


def cut(src: Path, dest: Path, codes: list[int], layout: bool) -> None:
    o = subset.Options()
    o.hinting = False
    o.layout_features = ["kern", "mark", "mkmk", "ccmp", "locl", "tnum", "liga"] if layout else []
    o.notdef_outline = True
    font = subset.load_font(str(src), o)
    s = subset.Subsetter(o)
    s.populate(unicodes=codes)
    s.subset(font)
    subset.save_font(font, str(dest), o)
    print(f"{dest.name}: {src.stat().st_size // 1024} KB -> {dest.stat().st_size // 1024} KB")


icons = used_icons()
if "--check" in sys.argv:
    have = set(TTFont(OUT / "Ionicons.ttf").getBestCmap())
    missing = [n for n, code in icons.items() if code not in have]
    sys.exit(f"Faltan iconos en la fuente de la web: {missing}. Ejecuta app/scripts/fuentes_web.py" if missing else 0)
OUT.mkdir(parents=True, exist_ok=True)
for name in TEXT:
    cut(NM / f"{name}.ttf", OUT / f"{name.split('/')[-1]}.ttf", subset.parse_unicodes(RANGES.replace("U+", "")), True)
cut(VENDOR / "Fonts/Ionicons.ttf", OUT / "Ionicons.ttf", list(icons.values()), False)
print(len(icons), "iconos")

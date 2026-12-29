"""Cambia los minimaillots de los equipos (app/assets/jerseys) por los que haya en una carpeta.

  python app/scripts/maillots.py maillots-2027            # solo dice qué haría
  python app/scripts/maillots.py maillots-2027 --aplicar  # los cambia

Cada imagen (png, webp, jpg o dds) se reconoce por su nombre: el código del equipo (rbh.png,
rbh_minimaillot.dds) o una palabra del nombre del equipo (red-bull.png). Las palabras y los
códigos de la app salen de src/lib/teamKits.ts.
"""
import re
import sys
import unicodedata
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

APP = Path(__file__).resolve().parents[1]
DEST = APP / 'assets' / 'jerseys'
LADO = 128
TIPOS = {'.png', '.webp', '.jpg', '.jpeg', '.dds'}

# Códigos de la temporada 2027 que no coinciden con el nombre del archivo en la app
CODIGOS = {'apt': 'adc', 'dct': 'dat', 'tlb': 'tvl', 'nci': 'igd', 'nsn': 'ipt', 'soj': 'soq',
           'uex': 'uad', 'bcs': 'vbf'}


def simple(texto: str) -> str:
    texto = unicodedata.normalize('NFKD', texto).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', texto).strip()


def equipos() -> list[tuple[str, str]]:
    codigo = (APP / 'src' / 'lib' / 'teamKits.ts').read_text(encoding='utf-8')
    return [(simple(p), c) for p, c in
            re.findall(r"^\s*\['([^']+)', '#\w+', '#\w+', '(\w+)'\]", codigo, re.M)]


def reconoce(archivo: Path, lista: list[tuple[str, str]]) -> str | None:
    nombre = simple(archivo.stem)
    primera = nombre.split(' ')[0] if nombre else ''
    if primera in CODIGOS:
        return CODIGOS[primera]
    if primera in {c for _, c in lista}:
        return primera
    halladas = {c for p, c in lista if f' {p} ' in f' {nombre} '}
    return halladas.pop() if len(halladas) == 1 else None


def sin_culotte(img: Image.Image) -> Image.Image:
    """Los dibujos de 900x1200 traen el conjunto entero: corta por el bajo del maillot, que es curvo."""
    if img.size != (900, 1200):
        return img
    corte = Image.new('L', img.size, 0)
    curva = [(x, 697 - 17 * ((x - 450) / 178) ** 2) for x in range(272, 629)]
    ImageDraw.Draw(corte).polygon([(0, 0), (899, 0), (899, 680), *reversed(curva), (0, 680)], fill=255)
    img.putalpha(ImageChops.multiply(img.getchannel('A'), corte))
    return img


def prepara(archivo: Path) -> Image.Image:
    img = sin_culotte(Image.open(archivo).convert('RGBA'))
    caja = img.getchannel('A').getbbox()
    if caja:
        img = img.crop(caja)
    escala = LADO / max(img.size)
    img = img.resize([max(1, round(x * escala)) for x in img.size], Image.LANCZOS)
    lienzo = Image.new('RGBA', (LADO, LADO), (0, 0, 0, 0))
    lienzo.paste(img, ((LADO - img.width) // 2, (LADO - img.height) // 2))
    return lienzo


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    aplicar = '--aplicar' in sys.argv
    if len(args) != 1 or not Path(args[0]).is_dir():
        print(__doc__)
        return 2
    lista = equipos()
    vistos: dict[str, Path] = {}
    dudas = []
    for archivo in sorted(Path(args[0]).iterdir()):
        if archivo.suffix.lower() not in TIPOS:
            continue
        codigo = reconoce(archivo, lista)
        if codigo is None or codigo in vistos:
            dudas.append(f'{archivo.name}: ' + ('no sé de qué equipo es' if codigo is None
                                                 else f'repite equipo con {vistos[codigo].name}'))
            continue
        vistos[codigo] = archivo
        img = prepara(archivo)
        opaca = img.getchannel('A').getextrema()[0] == 255
        print(f'{archivo.name} -> {codigo}.png' + ('  (sin fondo transparente)' if opaca else ''))
        if aplicar:
            img.quantize(256, method=Image.Quantize.FASTOCTREE).save(DEST / f'{codigo}.png', optimize=True)
    for d in dudas:
        print('REVISAR', d)
    print(f'{len(vistos)} maillots ' + ('cambiados' if aplicar else 'reconocidos (sin cambiar nada)'))
    return 1 if dudas else 0


if __name__ == '__main__':
    raise SystemExit(main())

import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'icon'
OUT.mkdir(parents=True, exist_ok=True)

S = 512
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
grad = Image.new('RGB', (S, S))
px = grad.load()
for y in range(S):
    t = y / (S - 1)
    for x in range(S):
        u = x / (S - 1)
        r = int(7 + 8 * t + 8 * u)
        g = int(40 + 102 * t + 28 * u)
        b = int(31 + 72 * t + 38 * u)
        px[x, y] = (r, g, b)

mask = Image.new('L', (S, S), 0)
md = ImageDraw.Draw(mask)
md.rounded_rectangle((0, 0, S - 1, S - 1), radius=120, fill=255)
img.paste(grad, (0, 0), mask)

draw = ImageDraw.Draw(img)


def find_font() -> str | None:
    windir = os.environ.get('WINDIR')
    candidates = []
    if windir:
        candidates.extend([Path(windir) / 'Fonts' / 'msyhbd.ttc', Path(windir) / 'Fonts' / 'msyh.ttc'])
    candidates.extend([
        Path('/System/Library/Fonts/PingFang.ttc'),
        Path('/System/Library/Fonts/STHeiti Medium.ttc'),
        Path('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'),
        Path('/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc'),
        Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'),
    ])
    for candidate in candidates:
        if candidate.exists():
            return str(candidate)
    return None


font_path = find_font()
font = ImageFont.truetype(font_path, 292) if font_path else ImageFont.load_default(292)
text = '僧'
bbox = draw.textbbox((0, 0), text, font=font)
tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
x = (S - tw) / 2 - bbox[0]
y = (S - th) / 2 - bbox[1] - 8
draw.text((x + 2, y + 10), text, font=font, fill=(0, 35, 25, 90))
draw.text((x, y), text, font=font, fill=(248, 255, 251, 255))

# lime accent dot
draw.ellipse((374, 378, 430, 434), fill=(183, 243, 74, 235))

img.putalpha(mask)
for size in (16, 32, 48, 96, 128):
    resized = img.resize((size, size), Image.Resampling.LANCZOS)
    resized.save(OUT / f'{size}.png')
print('icons written to', OUT)

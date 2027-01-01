"""design/수달_얼굴.png 하나로 웹, 안드로이드, iOS, 맥, 윈도우의 앱 아이콘을 모두 만듭니다.

얼굴 그림을 바꾼 뒤 gwangcle 폴더에서 돌립니다. (Pillow가 필요합니다)
    python3 tool/make_icons.py
"""
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
FACE = Image.open(ROOT / 'design/수달_얼굴.png').convert('RGBA')
BLUE, WHITE = (47, 100, 217, 255), (255, 255, 255, 255)
BIG = 2048  # 크게 그린 뒤 줄입니다.


def paste_face(canvas, width):
    """얼굴을 가운데에. [width]는 수염까지 넣은 너비가 그림에서 차지하는 비율."""
    w = round(BIG * width)
    face = FACE.convert('RGBa').resize((w, round(FACE.height * w / FACE.width)), Image.LANCZOS).convert('RGBA')
    canvas.alpha_composite(face, ((BIG - w) // 2, (BIG - face.height) // 2))
    return canvas


def circle(canvas, size, color):
    a = BIG * (1 - size) / 2
    ImageDraw.Draw(canvas).ellipse((a, a, BIG - a, BIG - a), fill=color)


def badge(white, ground=BLUE):
    """파란 바탕, 흰 동그라미, 얼굴. [white]는 흰 동그라미의 크기."""
    c = Image.new('RGBA', (BIG, BIG), ground)
    circle(c, white, WHITE)
    return paste_face(c, white * .9)


def ring():
    """원본처럼 파란 고리 안의 얼굴. 바깥은 투명합니다."""
    c = Image.new('RGBA', (BIG, BIG))
    circle(c, .995, BLUE)
    circle(c, .885, WHITE)
    return paste_face(c, .885 * .9)


def save(image, path, size, opaque=False):
    out = image.convert('RGBa').resize((size, size), Image.LANCZOS).convert('RGBA')
    path = ROOT / path
    path.parent.mkdir(parents=True, exist_ok=True)
    (out.convert('RGB') if opaque else out).save(path, optimize=True)


def main():
    full, round_, clear = badge(.87), ring(), (0, 0, 0, 0)

    # 웹. 창의 작은 그림은 얼굴만 크게, maskable은 어떤 모양으로 잘려도 얼굴이 남게.
    save(paste_face(Image.new('RGBA', (BIG, BIG)), 1), 'web/favicon.png', 64)
    FACE.convert('RGBa').resize((234, round(FACE.height * 234 / FACE.width)), Image.LANCZOS).convert('RGBA').save(ROOT / 'web/icons/face.png', optimize=True)  # 불러오는 중 화면
    save(full, 'web/icons/apple-touch-icon.png', 180, opaque=True)
    for n in (192, 512):
        save(round_, f'web/icons/Icon-{n}.png', n)
        save(badge(.71), f'web/icons/Icon-maskable-{n}.png', n, opaque=True)

    # 안드로이드. 8.0부터는 바탕과 앞그림을 따로 받아 폰마다 다른 모양으로 자릅니다. (108 가운데 72만 보임)
    front = badge(.59, clear)
    for name, scale in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
        folder = f'android/app/src/main/res/mipmap-{name}'
        save(round_, f'{folder}/ic_launcher.png', round(48 * scale))
        save(front, f'{folder}/ic_launcher_foreground.png', round(108 * scale))

    # iOS는 투명한 곳이 있으면 안 되고, 모서리는 폰이 깎습니다.
    ios = 'ios/Runner/Assets.xcassets/AppIcon.appiconset'
    for x in json.loads((ROOT / ios / 'Contents.json').read_text())['images']:
        save(full, f"{ios}/{x['filename']}", round(float(x['size'].split('x')[0]) * int(x['scale'][0])), opaque=True)

    # 맥은 둥근 네모와 둘레의 빈자리까지 그려 둡니다.
    a, mask = BIG * 100 // 1024, Image.new('L', (BIG, BIG))
    ImageDraw.Draw(mask).rounded_rectangle((a, a, BIG - a, BIG - a), radius=BIG * 185 // 1024, fill=255)
    mac = Image.composite(badge(.7), Image.new('RGBA', (BIG, BIG)), mask)
    for n in (16, 32, 64, 128, 256, 512, 1024):
        save(mac, f'macos/Runner/Assets.xcassets/AppIcon.appiconset/app_icon_{n}.png', n)

    sizes = [(n, n) for n in (16, 24, 32, 48, 64, 128, 256)]
    round_.convert('RGBa').resize((256, 256), Image.LANCZOS).convert('RGBA').save(ROOT / 'windows/runner/resources/app_icon.ico', sizes=sizes)


if __name__ == '__main__':
    main()

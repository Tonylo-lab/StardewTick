"""
生成画图工具栏 / 指标 / 专注模式用到的 16x16 像素图标（全部原创，代码绘制）。
运行：python scripts/gen_tool_icons.py
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gen_assets import IMG, OUTLINE, ROOT, T, hex_rgba  # noqa: E402

OUT = IMG / "tools"
OUT.mkdir(parents=True, exist_ok=True)

INK = OUTLINE
BLUE = hex_rgba("2f63b5")
ORANGE = hex_rgba("e08a1e")
RED = hex_rgba("d1372b")
GREEN = hex_rgba("1f8f4a")
FILL = hex_rgba("bcd3f2")
GREY = hex_rgba("9a7350")
GOLD = hex_rgba("f5c030")


def canvas():
    img = Image.new("RGBA", (16, 16), T)
    return img, ImageDraw.Draw(img)


def dot(d, x, y, c=ORANGE):
    """2x2 的锚点，外面一圈深色"""
    d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=INK)
    d.point((x, y), fill=c)


def line(d, a, b, c=INK, w=1):
    d.line((*a, *b), fill=c, width=w)


def dashed_h(d, y, x0=1, x1=14, c=GREY):
    for x in range(x0, x1 + 1, 3):
        d.line((x, y, min(x + 1, x1), y), fill=c)


# ---------- 画图工具 ----------
def i_cursor():
    rows = [
        "o...........",
        "oo..........",
        "owo.........",
        "owwo........",
        "owwwo.......",
        "owwwwo......",
        "owwwwwo.....",
        "owwwwwwo....",
        "owwwwoooo...",
        "owoowo......",
        "oo..owo.....",
        "o....owo....",
        ".....oo.....",
    ]
    img, _ = canvas()
    px = img.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == "o":
                px[x + 3, y + 1] = INK
            elif ch == "w":
                px[x + 3, y + 1] = (255, 255, 255, 255)
    return img


def i_segment():
    img, d = canvas()
    line(d, (3, 12), (12, 3), BLUE)
    dot(d, 3, 12)
    dot(d, 12, 3)
    return img


def i_ray():
    img, d = canvas()
    line(d, (3, 12), (15, 0), BLUE)
    dot(d, 3, 12)
    dot(d, 9, 6)
    return img


def i_straight():
    img, d = canvas()
    line(d, (0, 15), (15, 0), BLUE)
    dot(d, 5, 10)
    dot(d, 10, 5)
    return img


def i_arrow():
    img, d = canvas()
    line(d, (2, 13), (12, 3), BLUE, 2)
    d.polygon([(14, 1), (7, 2), (13, 8)], fill=BLUE)
    return img


def i_parallel():
    img, d = canvas()
    line(d, (1, 10), (10, 1), BLUE)
    line(d, (5, 14), (14, 5), BLUE)
    dot(d, 2, 9)
    dot(d, 9, 2)
    dot(d, 12, 7)
    return img


def i_price_channel():
    img, d = canvas()
    line(d, (1, 9), (14, 2), BLUE)
    line(d, (1, 14), (14, 7), BLUE)
    for t in range(0, 14, 3):
        d.point((1 + t, 11 - t // 2), fill=GREY)
    dot(d, 2, 9)
    dot(d, 13, 3)
    return img


def i_hline():
    img, d = canvas()
    line(d, (0, 8), (15, 8), BLUE)
    dot(d, 7, 8)
    return img


def i_hray():
    img, d = canvas()
    line(d, (4, 8), (15, 8), BLUE)
    dot(d, 4, 8)
    return img


def i_hseg():
    img, d = canvas()
    line(d, (3, 8), (12, 8), BLUE)
    dot(d, 3, 8)
    dot(d, 12, 8)
    return img


def i_vline():
    img, d = canvas()
    line(d, (8, 0), (8, 15), BLUE)
    dot(d, 8, 7)
    return img


def i_vray():
    img, d = canvas()
    line(d, (8, 0), (8, 11), BLUE)
    dot(d, 8, 11)
    return img


def i_vseg():
    img, d = canvas()
    line(d, (8, 3), (8, 12), BLUE)
    dot(d, 8, 3)
    dot(d, 8, 12)
    return img


def i_price_line():
    img, d = canvas()
    line(d, (2, 9), (15, 9), BLUE)
    d.rectangle((1, 3, 9, 7), fill=BLUE)
    d.point([(3, 5), (5, 5), (7, 5)], fill=(255, 255, 255, 255))
    dot(d, 2, 9)
    return img


def i_fib():
    img, d = canvas()
    for y, c in ((2, RED), (5, ORANGE), (8, GREEN), (11, BLUE), (14, GREY)):
        line(d, (1, y), (14, y), c)
    line(d, (2, 14), (13, 2), INK)
    return img


def i_fib_ext():
    img, d = canvas()
    for y, c in ((2, RED), (6, ORANGE), (10, GREEN)):
        line(d, (6, y), (15, y), c)
    line(d, (1, 14), (4, 6), INK)
    line(d, (4, 6), (7, 11), INK)
    dot(d, 1, 14)
    dot(d, 4, 6)
    dot(d, 7, 11)
    return img


def i_rect():
    img, d = canvas()
    d.rectangle((2, 4, 13, 12), fill=FILL, outline=BLUE)
    dot(d, 2, 4)
    dot(d, 13, 12)
    return img


def i_circle():
    img, d = canvas()
    d.ellipse((2, 2, 13, 13), fill=FILL, outline=BLUE)
    dot(d, 8, 8)
    return img


def i_triangle():
    img, d = canvas()
    d.polygon([(8, 2), (14, 13), (2, 13)], fill=FILL, outline=BLUE)
    dot(d, 8, 2)
    dot(d, 14, 13)
    dot(d, 2, 13)
    return img


def i_parallelogram():
    img, d = canvas()
    d.polygon([(5, 3), (14, 3), (10, 12), (1, 12)], fill=FILL, outline=BLUE)
    dot(d, 5, 3)
    dot(d, 14, 3)
    dot(d, 10, 12)
    return img


def i_brush():
    img, d = canvas()
    pts = [(1, 12), (3, 9), (5, 11), (7, 7), (9, 9), (11, 4), (14, 6)]
    for a, b in zip(pts, pts[1:]):
        line(d, a, b, BLUE)
    d.rectangle((12, 1, 14, 3), fill=ORANGE, outline=INK)
    return img


def zigzag(pts, labels=False):
    img, d = canvas()
    for a, b in zip(pts, pts[1:]):
        line(d, a, b, BLUE)
    for p in pts:
        dot(d, *p)
    return img


def i_abcd():
    return zigzag([(1, 13), (5, 4), (9, 10), (14, 1)])


def i_xabcd():
    return zigzag([(1, 9), (4, 2), (7, 11), (10, 5), (14, 13)])


def i_three_waves():
    return zigzag([(1, 13), (5, 5), (9, 10), (14, 2)])


def i_five_waves():
    return zigzag([(0, 14), (3, 8), (5, 11), (9, 3), (11, 7), (15, 1)])


def i_text():
    img, d = canvas()
    d.rectangle((2, 2, 13, 4), fill=INK)
    d.rectangle((7, 2, 8, 13), fill=INK)
    d.rectangle((5, 13, 10, 13), fill=INK)
    return img


def i_annotation():
    img, d = canvas()
    d.rectangle((1, 1, 14, 9), fill=(255, 244, 214, 255), outline=INK)
    d.polygon([(4, 9), (8, 9), (4, 13)], fill=INK)
    line(d, (3, 4), (12, 4), GREY)
    line(d, (3, 6), (9, 6), GREY)
    return img


def i_tag():
    img, d = canvas()
    d.polygon([(1, 8), (5, 4), (14, 4), (14, 12), (5, 12)], fill=BLUE, outline=INK)
    d.point((5, 8), fill=(255, 255, 255, 255))
    line(d, (8, 7), (12, 7), (255, 255, 255, 255))
    line(d, (8, 9), (11, 9), (255, 255, 255, 255))
    return img


def i_measure():
    img, d = canvas()
    d.rectangle((2, 3, 13, 12), fill=hex_rgba("cdebd4"), outline=GREEN)
    line(d, (8, 4), (8, 11), GREEN)
    d.polygon([(8, 3), (5, 6), (11, 6)], fill=GREEN)
    d.polygon([(8, 12), (5, 9), (11, 9)], fill=GREEN)
    return img


# ---------- 工具栏功能按钮 ----------
def i_magnet():
    from gen_assets import from_grid

    rows = [
        "................",
        "..gggg....gggg..",
        "..gggg....gggg..",
        "..rrrr....rrrr..",
        "..rrrr....rrrr..",
        "..rrrr....rrrr..",
        "..rrrr....rrrr..",
        "..rrrrr..rrrrr..",
        "...rrrrrrrrrr...",
        "....rrrrrrrr....",
        ".....rrrrrr.....",
        "................",
    ]
    img = Image.new("RGBA", (16, 16), T)
    img.alpha_composite(from_grid(rows, {"g": hex_rgba("e6e6e6"), "r": RED}), (0, 2))
    return add_ink(img)


def i_magnet_strong():
    img = i_magnet()
    d = ImageDraw.Draw(img)
    d.point([(7, 1), (8, 1), (6, 3), (9, 3)], fill=GOLD)
    d.point([(7, 4), (8, 4)], fill=GOLD)
    return img


def i_keep():
    img, d = canvas()
    # 铅笔
    d.polygon([(2, 13), (3, 10), (11, 2), (14, 5), (6, 13)], fill=ORANGE, outline=INK)
    d.polygon([(2, 13), (3, 10), (5, 12)], fill=INK)
    line(d, (9, 4), (12, 7), INK)
    # 小锁表示“保持”
    d.rectangle((10, 10, 15, 15), fill=GOLD, outline=INK)
    return img


def i_lock(locked=True):
    img, d = canvas()
    if locked:
        d.arc((4, 1, 11, 10), 180, 360, fill=INK, width=2)
    else:
        d.arc((7, 0, 14, 9), 180, 360, fill=INK, width=2)
    d.rectangle((3, 7, 12, 14), fill=GOLD, outline=INK)
    d.rectangle((7, 9, 8, 12), fill=INK)
    return img


def i_eye(open_=True):
    img, d = canvas()
    d.ellipse((1, 4, 14, 11), fill=(255, 255, 255, 255), outline=INK)
    d.ellipse((5, 5, 10, 10), fill=BLUE)
    d.point((7, 7), fill=(255, 255, 255, 255))
    if not open_:
        line(d, (1, 14), (14, 1), RED, 2)
    return img


def i_trash():
    img, d = canvas()
    d.rectangle((3, 4, 12, 14), fill=hex_rgba("c9b8a0"), outline=INK)
    d.rectangle((1, 2, 14, 3), fill=INK)
    d.rectangle((6, 0, 9, 1), fill=INK)
    for x in (5, 8, 10):
        line(d, (x, 6), (x, 12), INK)
    return img


def i_fav_bar():
    img, d = canvas()
    d.rectangle((0, 4, 15, 12), fill=(255, 244, 214, 255), outline=INK)
    d.rectangle((1, 5, 2, 11), fill=GREY)
    d.polygon([(9, 5), (10, 7), (13, 7), (11, 9), (12, 11), (9, 10), (6, 11), (7, 9), (5, 7), (8, 7)], fill=GOLD, outline=INK)
    return img


def i_indicator():
    img, d = canvas()
    d.rectangle((1, 1, 14, 14), fill=(255, 244, 214, 255), outline=INK)
    pts = [(2, 11), (5, 7), (7, 9), (10, 4), (13, 6)]
    for a, b in zip(pts, pts[1:]):
        line(d, a, b, BLUE)
    pts2 = [(2, 8), (5, 10), (8, 6), (13, 9)]
    for a, b in zip(pts2, pts2[1:]):
        line(d, a, b, ORANGE)
    return img


def i_focus():
    img, d = canvas()
    for (x, y, dx, dy) in ((1, 1, 1, 1), (14, 1, -1, 1), (1, 14, 1, -1), (14, 14, -1, -1)):
        line(d, (x, y), (x + 4 * dx, y), INK, 2 if False else 1)
        line(d, (x, y), (x, y + 4 * dy), INK)
        line(d, (x + dx, y), (x + 4 * dx, y), INK)
        line(d, (x, y + dy), (x, y + 4 * dy), INK)
        d.point((x + dx, y + dy), fill=INK)
    return img


def i_unfocus():
    img, d = canvas()
    for (x, y, dx, dy) in ((5, 5, -1, -1), (10, 5, 1, -1), (5, 10, -1, 1), (10, 10, 1, 1)):
        line(d, (x, y), (x + 4 * dx, y), INK)
        line(d, (x, y), (x, y + 4 * dy), INK)
        d.point((x + dx * 2, y + dy * 2), fill=INK)
    return img


def i_grip():
    img = Image.new("RGBA", (8, 16), T)
    d = ImageDraw.Draw(img)
    for y in range(2, 14, 3):
        d.point([(2, y), (5, y)], fill=INK)
    return img


def add_ink(img):
    from gen_assets import add_outline

    return add_outline(img)


ICONS = {
    "cursor": i_cursor,
    "segment": i_segment,
    "rayLine": i_ray,
    "straightLine": i_straight,
    "pxArrow": i_arrow,
    "parallelStraightLine": i_parallel,
    "priceChannelLine": i_price_channel,
    "horizontalStraightLine": i_hline,
    "horizontalRayLine": i_hray,
    "horizontalSegment": i_hseg,
    "verticalStraightLine": i_vline,
    "verticalRayLine": i_vray,
    "verticalSegment": i_vseg,
    "priceLine": i_price_line,
    "fibonacciLine": i_fib,
    "pxFibExtension": i_fib_ext,
    "pxRect": i_rect,
    "pxCircle": i_circle,
    "pxTriangle": i_triangle,
    "pxParallelogram": i_parallelogram,
    "brush": i_brush,
    "pxABCD": i_abcd,
    "pxXABCD": i_xabcd,
    "pxThreeWaves": i_three_waves,
    "pxFiveWaves": i_five_waves,
    "pxText": i_text,
    "simpleAnnotation": i_annotation,
    "simpleTag": i_tag,
    "pxMeasure": i_measure,
    "magnet": i_magnet,
    "magnetStrong": i_magnet_strong,
    "keepDrawing": i_keep,
    "lock": lambda: i_lock(True),
    "unlock": lambda: i_lock(False),
    "eye": lambda: i_eye(True),
    "eyeOff": lambda: i_eye(False),
    "trash": i_trash,
    "favBar": i_fav_bar,
    "indicator": i_indicator,
    "focus": i_focus,
    "unfocus": i_unfocus,
    "grip": i_grip,
}


def main() -> None:
    imgs = []
    for name, fn in ICONS.items():
        img = fn()
        img.save(OUT / f"{name}.png")
        imgs.append(img)
    # 预览
    scale = 4
    cols = 12
    cell = 16 * scale + 8
    rows = (len(imgs) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * cell + 8, rows * cell + 8), (251, 231, 186, 255))
    for i, img in enumerate(imgs):
        big = img.resize((img.width * scale, img.height * scale), Image.NEAREST)
        sheet.alpha_composite(big, (8 + (i % cols) * cell, 8 + (i // cols) * cell))
    sheet.save(ROOT / "build" / "tools-preview.png")
    print(f"generated {len(imgs)} tool icons -> {OUT}")


if __name__ == "__main__":
    main()

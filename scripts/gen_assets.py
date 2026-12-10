"""
生成「鹈鹕镇交易所」的全部原创像素素材。

所有图片都由本脚本用代码绘制，不包含任何游戏原版素材。
依赖：Pillow。运行：python scripts/gen_assets.py
"""
from __future__ import annotations

import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "src" / "renderer" / "assets" / "img"
IMG.mkdir(parents=True, exist_ok=True)

# ---------- 调色板 ----------
T = (0, 0, 0, 0)
OUTLINE = (74, 35, 13, 255)
WOOD_HI = (222, 148, 74, 255)
WOOD = (186, 108, 48, 255)
WOOD_LO = (140, 74, 28, 255)
WOOD_DARK = (96, 48, 18, 255)
PAPER = (251, 231, 186, 255)
PAPER_LO = (234, 197, 128, 255)
PAPER_DEEP = (243, 214, 158, 255)
ORANGE_HI = (255, 206, 120, 255)
ORANGE = (238, 156, 62, 255)
ORANGE_LO = (186, 103, 32, 255)
GOLD_HI = (255, 239, 150, 255)
GOLD = (245, 192, 48, 255)
GOLD_LO = (196, 128, 20, 255)
GREEN_HI = (152, 222, 92, 255)
GREEN = (88, 170, 60, 255)
GREEN_LO = (48, 112, 40, 255)
RED = (214, 58, 44, 255)
RED_LO = (150, 32, 24, 255)
WHITE = (255, 255, 255, 255)


def hex_rgba(h: str) -> tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def save(img: Image.Image, name: str, scale: int = 1) -> None:
    if scale != 1:
        img = img.resize((img.width * scale, img.height * scale), Image.NEAREST)
    img.save(IMG / name)


def from_grid(rows: list[str], palette: dict[str, tuple]) -> Image.Image:
    h, w = len(rows), max(len(r) for r in rows)
    img = Image.new("RGBA", (w, h), T)
    px = img.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in palette:
                px[x, y] = palette[ch]
    return img


def add_outline(img: Image.Image, color=OUTLINE) -> Image.Image:
    """给不透明区域描一圈 1px 深色外轮廓（四邻域）。"""
    alpha = img.split()[3].point(lambda a: 255 if a > 0 else 0)
    grown = alpha.filter(ImageFilter.MaxFilter(3))
    # MaxFilter(3) 是八邻域，去掉四个角让轮廓更“像素”
    out = Image.new("RGBA", img.size, T)
    po, pg, pa = out.load(), grown.load(), alpha.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            if pg[x, y] and not pa[x, y]:
                n4 = any(
                    0 <= x + dx < w and 0 <= y + dy < h and pa[x + dx, y + dy]
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                )
                if n4:
                    po[x, y] = color
    out.alpha_composite(img)
    return out


# ---------- 9 宫格边框 ----------
def frame_panel() -> Image.Image:
    """木质面板边框：外描边 + 3px 木头 + 内描边 + 纸张。16x16，切片 6。"""
    s = 16
    img = Image.new("RGBA", (s, s), PAPER)
    px = img.load()
    for y in range(s):
        for x in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y)
            if d == 0:
                c = OUTLINE
            elif d in (1, 2, 3):
                # 上/左偏亮，下/右偏暗，形成立体感
                if d == 1:
                    c = WOOD_HI if (y == 1 or x == 1) and not (y == s - 2 or x == s - 2) else WOOD
                elif d == 3:
                    c = WOOD_LO
                else:
                    c = WOOD
                # 木纹：每隔几格点一个暗点
                if d == 2 and ((x + y) % 5 == 0):
                    c = WOOD_LO
            elif d == 4:
                c = WOOD_DARK
            elif d == 5:
                c = PAPER_LO if (y == 5 or x == 5) else PAPER
            else:
                c = PAPER
            px[x, y] = c
    # 四角挖掉，变成圆角
    for x, y in ((0, 0), (s - 1, 0), (0, s - 1), (s - 1, s - 1)):
        px[x, y] = T
    for x, y in ((1, 1), (s - 2, 1), (1, s - 2), (s - 2, s - 2)):
        px[x, y] = OUTLINE
    return img


def frame_inset() -> Image.Image:
    """凹陷的纸面区域（列表、图表底）。12x12，切片 4。"""
    s = 12
    img = Image.new("RGBA", (s, s), PAPER)
    px = img.load()
    for y in range(s):
        for x in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y)
            if d == 0:
                c = WOOD_LO
            elif d == 1:
                c = PAPER_LO if (x == 1 or y == 1) else PAPER
            else:
                c = PAPER
            px[x, y] = c
    for x, y in ((0, 0), (s - 1, 0), (0, s - 1), (s - 1, s - 1)):
        px[x, y] = T
    return img


def frame_button(pressed: bool = False, hi=ORANGE_HI, mid=ORANGE, lo=ORANGE_LO) -> Image.Image:
    """按钮：12x12，切片 4。按下时高光与阴影互换。"""
    s = 12
    img = Image.new("RGBA", (s, s), mid)
    px = img.load()
    top, bottom = (lo, hi) if pressed else (hi, lo)
    for y in range(s):
        for x in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y)
            if d == 0:
                c = OUTLINE
            elif y == 1 or (x == 1 and y < s - 2):
                c = top
            elif y >= s - 3 or x == s - 2:
                c = bottom
            else:
                c = mid
            px[x, y] = c
    for x, y in ((0, 0), (s - 1, 0), (0, s - 1), (s - 1, s - 1)):
        px[x, y] = T
    return img


def frame_plaque() -> Image.Image:
    """标题牌：卷轴式纸面 + 深色描边。24x16，切片 6。"""
    w, h = 24, 16
    img = Image.new("RGBA", (w, h), PAPER)
    px = img.load()
    for y in range(h):
        for x in range(w):
            d = min(x, y, w - 1 - x, h - 1 - y)
            if d == 0:
                c = OUTLINE
            elif d == 1:
                c = GOLD_HI if y == 1 else GOLD
            elif d == 2:
                c = GOLD_LO
            elif d == 3:
                c = OUTLINE
            else:
                c = PAPER if y < h - 6 else PAPER_DEEP
            px[x, y] = c
    # 左右两端的卷轴
    for y in range(2, h - 2):
        for x in (0, 1, 2):
            px[x, y] = (WOOD_LO, WOOD, WOOD_HI)[x] if 0 < x else OUTLINE
            px[w - 1 - x, y] = (WOOD_LO, WOOD, WOOD_HI)[x] if 0 < x else OUTLINE
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        px[x, y] = T
    return img


# ---------- 平铺背景 ----------
def wood_floor() -> Image.Image:
    """深色木地板，32x32 平铺。"""
    rnd = random.Random(7)
    base = [hex_rgba("6b3a1c"), hex_rgba("74401f"), hex_rgba("633519")]
    img = Image.new("RGBA", (32, 32))
    px = img.load()
    plank_h = 8
    for row in range(4):
        tone = base[row % 3]
        seam = (row * 13) % 32
        for y in range(row * plank_h, row * plank_h + plank_h):
            for x in range(32):
                c = tone
                if y == row * plank_h:
                    c = hex_rgba("3f2010")
                elif y == row * plank_h + 1:
                    c = hex_rgba("85502a")
                elif x == seam:
                    c = hex_rgba("3f2010")
                elif rnd.random() < 0.06:
                    c = hex_rgba("5a2f15")
                px[x, y] = c
    return img


def ground_strip(season: str) -> Image.Image:
    """窗口底部的季节地面装饰条，32x12 平铺。"""
    rnd = random.Random({"spring": 1, "summer": 2, "fall": 3, "winter": 4}[season])
    pal = {
        "spring": (hex_rgba("7cc950"), hex_rgba("5aa83a"), hex_rgba("3d7a2a"), [hex_rgba("ff9ec6"), hex_rgba("fff27a"), WHITE]),
        "summer": (hex_rgba("62b744"), hex_rgba("47963a"), hex_rgba("2f6a2a"), [hex_rgba("ffd84a"), hex_rgba("ff7a4a")]),
        "fall": (hex_rgba("c99a42"), hex_rgba("a8742e"), hex_rgba("7a4f22"), [hex_rgba("e8562e"), hex_rgba("f2a33a"), hex_rgba("b8331f")]),
        "winter": (hex_rgba("f4fbff"), hex_rgba("d6e9f5"), hex_rgba("a9c6db"), [hex_rgba("8fd0ff")]),
    }[season]
    top, mid, low, deco = pal
    w, h = 32, 12
    img = Image.new("RGBA", (w, h), T)
    px = img.load()
    heights = [3 + (1 if rnd.random() < 0.35 else 0) + (1 if x % 7 == 3 else 0) for x in range(w)]
    for x in range(w):
        for y in range(h - heights[x] - 4, h):
            depth = y - (h - heights[x] - 4)
            px[x, y] = top if depth == 0 else mid if depth < 3 else low
    # 草叶/落叶/雪堆上的小装饰
    for x in range(1, w - 1, 5):
        if rnd.random() < 0.8:
            c = rnd.choice(deco)
            y = h - heights[x] - 5
            px[x, y] = c
            if season in ("spring", "summer"):
                px[x, y + 1] = mid
    return img


# ---------- 16x16 图标 ----------
def icon_coin() -> Image.Image:
    img = Image.new("RGBA", (16, 16), T)
    d = ImageDraw.Draw(img)
    d.ellipse((1, 1, 14, 14), fill=GOLD_LO)
    d.ellipse((1, 1, 13, 13), fill=GOLD)
    d.ellipse((3, 3, 11, 11), outline=GOLD_LO)
    d.rectangle((7, 5, 7, 9), fill=GOLD_LO)
    d.point([(4, 3), (3, 4), (5, 2)], fill=GOLD_HI)
    return add_outline(img)


def icon_sprout_coin(size: int = 32) -> Image.Image:
    """应用图标：长出嫩芽的金币。"""
    img = Image.new("RGBA", (32, 32), T)
    d = ImageDraw.Draw(img)
    d.ellipse((4, 9, 27, 30), fill=GOLD_LO)
    d.ellipse((4, 9, 26, 29), fill=GOLD)
    d.ellipse((8, 13, 22, 25), outline=GOLD_LO)
    d.rectangle((14, 15, 16, 23), fill=GOLD_LO)
    d.rectangle((12, 15, 18, 16), fill=GOLD_LO)
    d.rectangle((12, 22, 18, 23), fill=GOLD_LO)
    d.point([(8, 12), (7, 13), (9, 11), (10, 11), (7, 14)], fill=GOLD_HI)
    # 嫩芽
    d.rectangle((15, 4, 16, 10), fill=GREEN_LO)
    d.polygon([(15, 6), (9, 2), (7, 5), (11, 8)], fill=GREEN)
    d.polygon([(16, 5), (22, 1), (25, 4), (20, 7)], fill=GREEN)
    d.point([(9, 3), (10, 3), (22, 2), (23, 2)], fill=GREEN_HI)
    img = add_outline(img)
    return img.resize((size, size), Image.NEAREST) if size != 32 else img


def icon_star(filled: bool = True) -> Image.Image:
    rows = [
        "................",
        ".......aa.......",
        ".......aa.......",
        "......abba......",
        "......abba......",
        ".aaaaaabbaaaaaa.",
        "..abbbbbbbbbbba.",
        "...abbbbbbbbba..",
        "....abbbbbbba...",
        "....abbbbbbba...",
        "...abbbbaabbba..",
        "...abbaa..aabba.",
        "..abaa......aba.",
        "..aa..........a.",
        "................",
        "................",
    ]
    fill = GOLD if filled else (0, 0, 0, 0)
    return from_grid(rows, {"a": OUTLINE, "b": fill})


def icon_bell() -> Image.Image:
    rows = [
        "................",
        ".......oo.......",
        "......oyyo......",
        ".....oyhyyo.....",
        "....oyhyyyyo....",
        "....oyhyyyyo....",
        "....oyyyyyyo....",
        "...oyyyyyyyyo...",
        "...oyyyyyyyyo...",
        "..oyyyyyyyyyyo..",
        "..oddddddddddo..",
        "...oooooooooo...",
        ".......oo.......",
        "................",
        "................",
        "................",
    ]
    return from_grid(rows, {"o": OUTLINE, "y": GOLD, "h": GOLD_HI, "d": GOLD_LO})


def icon_gear() -> Image.Image:
    img = Image.new("RGBA", (16, 16), T)
    d = ImageDraw.Draw(img)
    grey, grey_lo = hex_rgba("c9b8a0"), hex_rgba("8f7a62")
    for box in ((6, 1, 9, 14), (1, 6, 14, 9), (3, 3, 12, 12)):
        d.rectangle(box, fill=grey)
    d.ellipse((3, 3, 12, 12), fill=grey)
    d.rectangle((3, 11, 12, 12), fill=grey_lo)
    d.ellipse((6, 6, 9, 9), fill=T)
    d.rectangle((6, 6, 9, 9), fill=T)
    return add_outline(img)


def icon_glass() -> Image.Image:
    img = Image.new("RGBA", (16, 16), T)
    d = ImageDraw.Draw(img)
    d.ellipse((2, 2, 10, 10), fill=hex_rgba("bfe6ff"))
    d.ellipse((2, 2, 10, 10), outline=WOOD_LO, width=2)
    d.line((9, 9, 13, 13), fill=WOOD_LO, width=3)
    d.point([(5, 5), (5, 6)], fill=WHITE)
    return add_outline(img)


def icon_x(color=WHITE) -> Image.Image:
    img = Image.new("RGBA", (10, 10), T)
    d = ImageDraw.Draw(img)
    d.line((1, 1, 8, 8), fill=color, width=2)
    d.line((1, 8, 8, 1), fill=color, width=2)
    return img


def icon_pin() -> Image.Image:
    rows = [
        "................",
        "......oooo......",
        ".....orrrro.....",
        ".....orhrro.....",
        ".....orrrro.....",
        ".....orrrro.....",
        "....orrrrrro....",
        "...oooooooooo...",
        ".......oo.......",
        ".......gg.......",
        ".......gg.......",
        ".......gg.......",
        "........g.......",
        "................",
        "................",
        "................",
    ]
    return from_grid(rows, {"o": OUTLINE, "r": RED, "h": hex_rgba("ff9a8a"), "g": hex_rgba("8f7a62")})


def icon_scroll() -> Image.Image:
    rows = [
        "................",
        "..oooooooooooo..",
        ".owwwwwwwwwwwwo.",
        "..oppppppppppo..",
        "..opllllllllpo..",
        "..oppppppppppo..",
        "..opllllllppppo.",
        "..oppppppppppo..",
        "..opllllllllpo..",
        "..oppppppppppo..",
        "..oplllllppppo..",
        "..oppppppppppo..",
        ".owwwwwwwwwwwwo.",
        "..oooooooooooo..",
        "................",
        "................",
    ]
    return from_grid(rows, {"o": OUTLINE, "w": WOOD, "p": PAPER, "l": PAPER_LO})


def chicken(frame: int) -> Image.Image:
    """小鸡，两帧走路动画。"""
    legs = [
        [".......y..y.....", ".......y..y.....", "......yy.yy....."],
        [".......y...y....", "......y....y....", ".....yy...yy...."],
    ][frame]
    rows = [
        "................",
        ".......rr.......",
        "......rrr.......",
        ".....owwwo......",
        "....owwwwwo.....",
        "....owkwwwo.....",
        "...yywwwwwo.....",
        "....owwwwwwoo...",
        "....owwwwwwwwo..",
        "....owwgwwwwwwo.",
        ".....owwggwwwwo.",
        ".....owwwwwwwo..",
        "......ooooooo...",
    ] + legs
    return from_grid(
        rows,
        {"o": OUTLINE, "w": WHITE, "r": RED, "y": ORANGE, "k": OUTLINE, "g": hex_rgba("e5dcc8")},
    )


def sprite_sheet(frames: list[Image.Image]) -> Image.Image:
    w, h = frames[0].size
    sheet = Image.new("RGBA", (w * len(frames), h), T)
    for i, f in enumerate(frames):
        sheet.paste(f, (i * w, 0))
    return sheet


def main() -> None:
    save(frame_panel(), "frame-panel.png")
    save(frame_inset(), "frame-inset.png")
    save(frame_button(False), "btn.png")
    save(frame_button(True), "btn-pressed.png")
    save(frame_button(False, hex_rgba("ffb09a"), RED, RED_LO), "btn-red.png")
    save(frame_button(True, hex_rgba("ffb09a"), RED, RED_LO), "btn-red-pressed.png")
    save(frame_button(False, hex_rgba("fff4d6"), hex_rgba("f1d39a"), hex_rgba("c99d58")), "btn-paper.png")
    save(frame_button(True, hex_rgba("fff4d6"), hex_rgba("f1d39a"), hex_rgba("c99d58")), "btn-paper-pressed.png")
    save(frame_plaque(), "plaque.png")
    save(wood_floor(), "wood-floor.png")
    for s in ("spring", "summer", "fall", "winter"):
        save(ground_strip(s), f"ground-{s}.png")
    save(icon_coin(), "icon-coin.png")
    save(icon_star(True), "icon-star.png")
    save(icon_star(False), "icon-star-empty.png")
    save(icon_bell(), "icon-bell.png")
    save(icon_gear(), "icon-gear.png")
    save(icon_glass(), "icon-glass.png")
    save(icon_x(), "icon-x.png")
    save(icon_pin(), "icon-pin.png")
    save(icon_scroll(), "icon-scroll.png")
    save(icon_sprout_coin(), "logo.png")
    save(sprite_sheet([chicken(0), chicken(1)]), "chicken.png")

    # 应用图标（Windows 打包需要 256x256）
    icon256 = icon_sprout_coin(256)
    (ROOT / "build").mkdir(exist_ok=True)
    icon256.save(ROOT / "build" / "icon.png")
    icon256.save(ROOT / "electron" / "icon.png")
    # 预览图：把所有素材放大 4 倍拼在一起，方便检查
    files = sorted(p for p in IMG.glob("*.png"))
    thumbs = [Image.open(p).convert("RGBA") for p in files]
    thumbs = [t.resize((t.width * 4, t.height * 4), Image.NEAREST) for t in thumbs]
    W = 900
    x = y = 8
    row_h = 0
    pos = []
    for t in thumbs:
        if x + t.width + 8 > W:
            x, y = 8, y + row_h + 8
            row_h = 0
        pos.append((x, y))
        x += t.width + 8
        row_h = max(row_h, t.height)
    sheet = Image.new("RGBA", (W, y + row_h + 8), (60, 40, 30, 255))
    for t, p in zip(thumbs, pos):
        sheet.alpha_composite(t, p)
    sheet.save(ROOT / "build" / "assets-preview.png")
    print(f"generated {len(files)} sprites -> {IMG}")


if __name__ == "__main__":
    main()

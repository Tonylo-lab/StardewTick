"""
生成四季主题素材：面板木框、凹槽纸面、木地板、飘落粒子、标题牌装饰。

和 gen_assets.py 一样，所有图片都由代码绘制（原创），不依赖任何游戏素材。
只生成带季节后缀的新文件，不会覆盖已有素材。
依赖：Pillow。运行：python scripts/gen_season_assets.py
"""
from __future__ import annotations

import random

from PIL import Image

from gen_assets import IMG, OUTLINE, T, WHITE, from_grid, hex_rgba, save, add_outline

SEASONS = ("spring", "summer", "fall", "winter")

# 每个季节的木头、纸张、点缀色
PALETTE = {
    "spring": {
        "wood_hi": "f0bc96", "wood": "d6966e", "wood_lo": "aa684e", "wood_dark": "70402c",
        "paper": "fdeedd", "paper_lo": "f0cdb9", "accent": ["ff9ec6", "ffffff"],
        "floor": ["7a4e3c", "84553f", "704634"], "floor_seam": "4a2c20", "floor_hi": "966450", "floor_dot": "ff9ec6",
    },
    "summer": {
        "wood_hi": "d2c264", "wood": "9c9a40", "wood_lo": "6c742c", "wood_dark": "3e4a1c",
        "paper": "faf2c6", "paper_lo": "e4d68e", "accent": ["5cb840", "ffd84a"],
        "floor": ["5a4a22", "625226", "524420"], "floor_seam": "2e2610", "floor_hi": "7a6a32", "floor_dot": "8ed05a",
    },
    "fall": {
        "wood_hi": "e68246", "wood": "be5428", "wood_lo": "8c341a", "wood_dark": "5c2010",
        "paper": "fce4b8", "paper_lo": "ecbc78", "accent": ["f2a33a", "e8562e"],
        "floor": ["6e3218", "783a1c", "662c14"], "floor_seam": "3c160a", "floor_hi": "8e4a26", "floor_dot": "f2a33a",
    },
    "winter": {
        "wood_hi": "b0c4d6", "wood": "8096ac", "wood_lo": "5a6c84", "wood_dark": "364258",
        "paper": "f0f4f6", "paper_lo": "c8d6e2", "accent": ["ffffff", "dff2ff"],
        "floor": ["464e60", "4e5668", "3e4658"], "floor_seam": "262c3a", "floor_hi": "5e687c", "floor_dot": "dff2ff",
    },
}


def c(h: str):
    return hex_rgba(h)


def frame_panel(season: str) -> Image.Image:
    """与 gen_assets.frame_panel 同样的结构（16x16，切片 6），换成季节配色并加点缀。"""
    p = PALETTE[season]
    s = 16
    img = Image.new("RGBA", (s, s), c(p["paper"]))
    px = img.load()
    accents = [c(a) for a in p["accent"]]
    for y in range(s):
        for x in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y)
            if d == 0:
                col = OUTLINE
            elif d in (1, 2, 3):
                if d == 1:
                    col = c(p["wood_hi"]) if (y == 1 or x == 1) and not (y == s - 2 or x == s - 2) else c(p["wood"])
                elif d == 3:
                    col = c(p["wood_lo"])
                else:
                    col = c(p["wood"])
                # 点缀：春天的花瓣、夏天的叶子、秋天的落叶、冬天的积雪
                if d == 2 and (x + y) % 5 == 0:
                    col = accents[(x * 3 + y) % len(accents)]
            elif d == 4:
                col = c(p["wood_dark"])
            elif d == 5:
                col = c(p["paper_lo"]) if (y == 5 or x == 5) else c(p["paper"])
            else:
                col = c(p["paper"])
            px[x, y] = col
    if season == "winter":
        # 顶边积雪：上沿两行大部分是白色
        for x in range(1, s - 1):
            for y in (1, 2):
                px[x, y] = WHITE if (x + y) % 4 else c("dff2ff")
            if x % 3 == 0:
                px[x, 3] = WHITE
    for x, y in ((0, 0), (s - 1, 0), (0, s - 1), (s - 1, s - 1)):
        px[x, y] = T
    for x, y in ((1, 1), (s - 2, 1), (1, s - 2), (s - 2, s - 2)):
        px[x, y] = OUTLINE
    return img


def frame_inset(season: str) -> Image.Image:
    p = PALETTE[season]
    s = 12
    img = Image.new("RGBA", (s, s), c(p["paper"]))
    px = img.load()
    for y in range(s):
        for x in range(s):
            d = min(x, y, s - 1 - x, s - 1 - y)
            if d == 0:
                col = c(p["wood_lo"])
            elif d == 1:
                col = c(p["paper_lo"]) if (x == 1 or y == 1) else c(p["paper"])
            else:
                col = c(p["paper"])
            px[x, y] = col
    for x, y in ((0, 0), (s - 1, 0), (0, s - 1), (s - 1, s - 1)):
        px[x, y] = T
    return img


def floor(season: str) -> Image.Image:
    """32x32 木地板平铺，季节色调 + 零星点缀（花瓣/草籽/落叶/雪粒）。"""
    p = PALETTE[season]
    rnd = random.Random(70 + SEASONS.index(season))
    base = [c(h) for h in p["floor"]]
    img = Image.new("RGBA", (32, 32))
    px = img.load()
    plank_h = 8
    for row in range(4):
        tone = base[row % 3]
        seam = (row * 13) % 32
        for y in range(row * plank_h, row * plank_h + plank_h):
            for x in range(32):
                col = tone
                if y == row * plank_h:
                    col = c(p["floor_seam"])
                elif y == row * plank_h + 1:
                    col = c(p["floor_hi"])
                elif x == seam:
                    col = c(p["floor_seam"])
                elif rnd.random() < 0.05:
                    col = c(p["floor_seam"])
                px[x, y] = col
    for _ in range(3):
        x, y = rnd.randrange(1, 31), rnd.randrange(2, 31)
        if y % plank_h > 1:
            px[x, y] = c(p["floor_dot"])
    return img


PARTICLES = {
    # 8x8 小粒子：花瓣 / 叶片 / 枫叶 / 雪花
    "spring": (
        [
            "........",
            "...pp...",
            "..pPPp..",
            ".pPPPPp.",
            ".pPPPp..",
            "..pPp...",
            "...p....",
            "........",
        ],
        {"p": c("e8749e"), "P": c("ffb8d6")},
    ),
    "summer": (
        [
            "........",
            ".....gg.",
            "...gGGg.",
            "..gGGGg.",
            ".gGGGg..",
            ".gGg....",
            "g.......",
            "........",
        ],
        {"g": c("3d8a2a"), "G": c("7cc950")},
    ),
    "fall": (
        [
            "...o....",
            ".o.O.o..",
            ".OOOOO..",
            "oOOROOo.",
            ".OOROO..",
            "..ORO...",
            "...b....",
            "...b....",
        ],
        {"o": c("b8331f"), "O": c("e8562e"), "R": c("f2a33a"), "b": c("7a4f22")},
    ),
    "winter": (
        [
            "...w....",
            ".w.W.w..",
            "..WWW...",
            "wWWwWWw.",
            "..WWW...",
            ".w.W.w..",
            "...w....",
            "........",
        ],
        {"w": c("cfe8ff"), "W": WHITE},
    ),
}

DECO = {
    # 16x16 标题牌两侧的季节装饰
    "spring": (
        [
            "................",
            "......pp........",
            ".....pPPp.......",
            "..pp.pPPp.pp....",
            ".pPPppPPppPPp...",
            ".pPPPPyyPPPPp...",
            "..ppPyYYyPpp....",
            "...pPyYYyPp.....",
            "..ppPPyyPPpp....",
            ".pPPPPppPPPPp...",
            ".pPPp.pp.pPPp...",
            "..pp..gg..pp....",
            "......gg.gg.....",
            "....gggggg......",
            "......gg........",
            "................",
        ],
        {"p": c("d05a88"), "P": c("ffb8d6"), "y": c("f5c030"), "Y": c("fff27a"), "g": c("4c9a34")},
    ),
    "summer": (
        [
            "................",
            ".....y..y.......",
            "..y..yy.yy..y...",
            "...yyYYYYYyy....",
            "..yYYooooYYy....",
            ".yyYoOOOOoYyy...",
            "..YYoOOOOoYY....",
            ".yyYoOOOOoYyy...",
            "..yYYooooYYy....",
            "...yyYYYYYyy....",
            "..y..yygyy..y...",
            ".....y.gg.......",
            "...gg..g........",
            "....ggggg.......",
            "......g.........",
            "................",
        ],
        {"y": c("e0a020"), "Y": c("ffd84a"), "o": c("8a5a20"), "O": c("5c3a14"), "g": c("4c9a34")},
    ),
    "fall": (
        [
            "................",
            ".......o........",
            "......oOo.......",
            "..o...oOo...o...",
            "..oo.oOROo.oo...",
            "..oOooORRooOo...",
            "...oOOORROOo....",
            ".ooOOOORROOOoo..",
            "..oOOOORROOOo...",
            "...ooOORROOoo...",
            ".....oOROo......",
            "......oRo.......",
            ".......b........",
            ".......b........",
            ".......b........",
            "................",
        ],
        {"o": c("9c2a18"), "O": c("e8562e"), "R": c("f2a33a"), "b": c("6a3e1a")},
    ),
    "winter": (
        [
            "................",
            ".......w........",
            ".....w.W.w......",
            "......WWW.......",
            "..w....W....w...",
            "...W.w.W.w.W....",
            "....WWWWWWW.....",
            ".wWWWWWbWWWWWw..",
            "....WWWWWWW.....",
            "...W.w.W.w.W....",
            "..w....W....w...",
            "......WWW.......",
            ".....w.W.w......",
            ".......w........",
            "................",
            "................",
        ],
        {"w": c("8fc6f0"), "W": WHITE, "b": c("8fc6f0")},
    ),
}


def main() -> None:
    for s in SEASONS:
        save(frame_panel(s), f"frame-panel-{s}.png")
        save(frame_inset(s), f"frame-inset-{s}.png")
        save(floor(s), f"floor-{s}.png")
        rows, pal = PARTICLES[s]
        save(from_grid(rows, pal), f"particle-{s}.png")
        rows, pal = DECO[s]
        save(add_outline(from_grid(rows, pal)), f"deco-{s}.png")
    print(f"generated seasonal sprites -> {IMG}")


if __name__ == "__main__":
    main()

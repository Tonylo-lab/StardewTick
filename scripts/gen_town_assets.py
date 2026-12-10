"""
生成「小镇」主题素材：NPC 头像、日历事件图标、出货箱作物品质图标、若干 UI 图标。

和 gen_assets.py 一样，所有图片都由代码绘制（原创），不依赖任何游戏素材。
每个精灵都是 16x16 RGBA、透明背景、无抗锯齿，并带 1px 深棕色外描边。
只会写入本脚本自己的文件名，不会覆盖其它素材。

依赖：Pillow。运行：python scripts/gen_town_assets.py
额外会在系统临时目录生成一张 8 倍放大预览图 town-preview.png（不在仓库内）。
"""
from __future__ import annotations

import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

from gen_assets import (
    GOLD,
    GOLD_HI,
    GOLD_LO,
    GREEN,
    GREEN_HI,
    GREEN_LO,
    IMG,
    OUTLINE,
    PAPER,
    PAPER_LO,
    RED,
    RED_LO,
    T,
    WHITE,
    WOOD,
    WOOD_DARK,
    WOOD_HI,
    WOOD_LO,
    add_outline,
    from_grid,
    hex_rgba,
    save,
)

c = hex_rgba

# ---------- 共用颜色 ----------
SKIN = c("f6c79a")
SKIN_LO = c("d99a6c")
CHEEK = c("f3968a")
EYE = c("3a2414")
MOUTH = c("b04a3a")
STONE = c("e9dcc0")
STONE_LO = c("bfae8c")
BLUE = c("4f86d0")
BLUE_LO = c("33599a")
BLUE_HI = c("8cc0f0")
ORANGE_ = c("f2a43a")

FACE = {"s": SKIN, "S": SKIN_LO, "k": EYE, "p": CHEEK, "m": MOUTH}


def sprite(rows: list[str], palette: dict[str, tuple], outline: bool = True) -> Image.Image:
    """16x16 网格 -> 图像（可选描边）。网格尺寸不对直接报错，防止手误。"""
    assert len(rows) == 16, f"need 16 rows, got {len(rows)}"
    for r in rows:
        assert len(r) == 16, f"row width {len(r)} != 16: {r!r}"
    img = from_grid(rows, palette)
    return add_outline(img) if outline else img


# =====================================================================
# A) NPC 头像（胸像，正面）
# =====================================================================
def npc_mayor() -> Image.Image:
    """镇长：高礼帽、灰色八字胡、紫红外套、红领结。"""
    rows = [
        "................",
        ".....hhhhhh.....",
        ".....hHhhhh.....",
        ".....hHhhhh.....",
        ".....rrrrrr.....",
        "...hhhhhhhhhh...",
        "...gssssssssg...",
        "...gskssssksg...",
        "...gsssSSsssg...",
        "...mmmmmmmmmm...",
        "....smssssms....",
        ".....ssssss.....",
        "..cccwwddwwccc..",
        ".ccccCwddwCcccc.",
        ".ccccCwyywCcccc.",
        "................",
    ]
    pal = {
        **FACE,
        "h": c("3b2f3a"), "H": c("6a5a6c"), "r": c("9c3a5a"),
        "g": c("b9b4ae"), "m": c("c9c4be"),
        "c": c("7d3a68"), "C": c("5a2448"), "w": WHITE, "d": c("c03a3a"), "y": GOLD,
    }
    return sprite(rows, pal)


def npc_fisher() -> Image.Image:
    """老渔夫：黄色雨帽、白胡子、蓝外套。"""
    rows = [
        "................",
        "......yyyy......",
        ".....yHyyyy.....",
        "....yHyyyyyy....",
        "....yyyyyyyy....",
        ".yyyyyyyyyyyyyy.",
        "..yYssssssssYy..",
        "..yyskssssksyy..",
        "..yyWsssSssWyy..",
        "...yWwwwwwwWy...",
        "....wwwwwwww....",
        ".....wwWwww.....",
        "..bbbbwwwwbbbb..",
        ".bbbBbbwwbbBbbb.",
        ".bbbBbbbbbbBbbb.",
        "................",
    ]
    pal = {
        **FACE,
        "y": c("f5c430"), "H": c("ffe98a"), "Y": c("c08a18"),
        "w": WHITE, "W": c("d8d4cc"),
        "b": BLUE, "B": BLUE_LO,
    }
    return sprite(rows, pal)


def npc_shopkeeper() -> Image.Image:
    """杂货店老板娘：棕色发髻、腮红、奶油色衬衫 + 绿色围裙。"""
    rows = [
        "................",
        "......nnnn......",
        "......nNnn......",
        ".....nnnnnn.....",
        "....nNnnnnnn....",
        "...nNnnnnnnnn...",
        "...nnsssssnnn...",
        "...nskssssksn...",
        "...npsssssspn...",
        "...nsssmmsssn...",
        "...nnssssssnn...",
        "...nn.ssss.nn...",
        "..ttttGGGGtttt..",
        ".tttttGggGttttt.",
        ".ttttGGGGGGtttt.",
        "................",
    ]
    pal = {
        **FACE,
        "n": c("8a4a22"), "N": c("b8703a"),
        "t": c("f6e2b0"), "G": GREEN, "g": GREEN_HI,
    }
    return sprite(rows, pal)


def npc_granny() -> Image.Image:
    """奶奶：白发髻、圆眼镜、淡紫披肩。"""
    rows = [
        "................",
        "......hhhh......",
        "......hHhh......",
        ".....hhhhhh.....",
        "....hHhhhhhh....",
        "...hHhhhhhhhh...",
        "...hhsssssshh...",
        "...hfkffffkfh...",
        "...hpssSSssph...",
        "...hsssmmsssh...",
        "....ssssssss....",
        ".....ssssss.....",
        "..llllLllLllll..",
        ".lllLllllllLlll.",
        ".lLllllpplllLll.",
        "................",
    ]
    pal = {
        **FACE,
        "h": c("e6e2dc"), "H": WHITE,
        "f": c("8a5a2a"),
        "l": c("c8a0e0"), "L": c("9c74c0"), "p": c("f3968a"),
    }
    return sprite(rows, pal)


def npc_smith() -> Image.Image:
    """铁匠：红色波点头巾、黑发浓眉、胡茬、深色皮围裙。"""
    rows = [
        "................",
        ".....rrrrrr.....",
        "....rRrrrrrr....",
        "...rRrwrrrwrr...",
        "...rrrrrrrrrrrr.",
        "...nnnnnnnnnnrr.",
        "...nkksssskkn...",
        "...nskssssksn...",
        "....sssSSsss....",
        "....bssssssb....",
        "....bbbmmbbb....",
        ".....bbbbbb.....",
        "..ggLLssssLLgg..",
        ".gggLLLLLLLLggg.",
        ".gggLLLlLLLLggg.",
        "................",
    ]
    pal = {
        **FACE,
        "r": c("d63a2c"), "R": c("ff7a64"), "w": c("fff0e0"),
        "n": c("2e2018"),
        "b": c("c48a64"),
        "g": c("d8ccb8"), "L": c("5a3a22"), "l": c("8a6040"),
    }
    return sprite(rows, pal)


def npc_postman() -> Image.Image:
    """邮差：带金色徽章的蓝帽子、橙发少年、蓝制服 + 邮包背带。"""
    rows = [
        "................",
        "................",
        ".....bbbbbb.....",
        "....bbbbybbb....",
        "....bbbyyybb....",
        "....bbbbbbbb....",
        "...hvvvvvvvvvv..",
        "...hssssssssh...",
        "...hskssssksh...",
        "....pssssssp....",
        "....sssmmsss....",
        ".....ssssss.....",
        "..BBBBwwwwBBBB..",
        ".BBBBdBwwBBdBBB.",
        ".BBBBBdBBBdBBBB.",
        "................",
    ]
    pal = {
        **FACE,
        "b": BLUE, "v": BLUE_LO, "y": GOLD,
        "h": c("e08a3a"),
        "B": c("3f6fb8"), "w": WHITE, "d": c("8a5a2a"),
    }
    return sprite(rows, pal)


def npc_chicken() -> Image.Image:
    """小鸡头像：红冠、橙喙、红肉垂。"""
    rows = [
        "................",
        "......r..r......",
        ".....rrrrrr.....",
        "......rrrr......",
        ".....wwwwww.....",
        "....wwwwwwww....",
        "...wwwkwwkwww...",
        "...wwwwyywwww...",
        "...wwwyyyywww...",
        "...wwwwyywwww...",
        "...wwwwrrwwww...",
        "...gwwwrrwwwg...",
        "..wwwwwwwwwwww..",
        ".wwwgwwwwwwgwww.",
        ".wwwwggggggwwww.",
        "................",
    ]
    pal = {"w": WHITE, "g": c("e5dcc8"), "k": EYE, "y": ORANGE_, "r": RED}
    return sprite(rows, pal)


# =====================================================================
# B) 日历事件图标
# =====================================================================
def cal_fomc() -> Image.Image:
    """美联储议息：带立柱的古典银行建筑（绿色屋顶 + 石材）。"""
    rows = [
        "................",
        ".......gg.......",
        ".....gggggg.....",
        "...gggGyyGggg...",
        ".gggggggggggggg.",
        ".ssssssssssssss.",
        "..SSSSSSSSSSSS..",
        "..sSisSiisSisS..",
        "..sSisSiisSisS..",
        "..sSisSiisSisS..",
        "..sSisSiisSisS..",
        "..sSisSiisSisS..",
        "..SSSSSSSSSSSS..",
        ".ssssssssssssss.",
        ".SSSSSSSSSSSSSS.",
        "................",
    ]
    pal = {
        "g": GREEN, "G": GREEN_LO, "y": GOLD,
        "s": STONE, "S": STONE_LO, "i": c("6a5a48"),
    }
    return sprite(rows, pal)


def paper_sheet() -> list[list[str]]:
    """一张带折角、表头色条和一行文字的纸，供数据类图标复用。"""
    rows = [
        "................",
        "..pppppppppp....",
        "..pbbbbbbbbpf...",
        "..pppppppppppf..",
        "..plllllpppppp..",
        "..pppppppppppp..",
        "..pppppppppppp..",
        "..pppppppppppp..",
        "..pppppppppppp..",
        "..pppppppppppp..",
        "..pppppppppppp..",
        "..pppppppppppp..",
        "..pppppppppppp..",
        "..pppppppppppp..",
        "..pppppppppppp..",
        "................",
    ]
    return [list(r) for r in rows]


def cal_usdata() -> Image.Image:
    """美国数据：纸上一组上升柱状图（蓝色）。"""
    g = paper_sheet()
    for x, top in ((4, 11), (7, 9), (10, 6)):
        for y in range(top, 13):
            g[y][x] = "B"
            g[y][x + 1] = "b"
    for x in range(3, 13):
        g[13][x] = "d"
    rows = ["".join(r) for r in g]
    pal = {"p": PAPER, "l": PAPER_LO, "f": PAPER_LO, "b": BLUE, "B": BLUE_HI, "d": BLUE_LO}
    return sprite(rows, pal)


def cal_cndata() -> Image.Image:
    """中国数据：纸上一条起伏上行的折线（红色）。"""
    g = paper_sheet()
    pts = [(3, 12), (4, 11), (5, 10), (6, 11), (7, 11), (8, 9), (9, 8), (10, 9), (11, 7), (12, 6)]
    for x, y in pts:
        g[y][x] = "r"
    for x, y in ((5, 10), (8, 9), (12, 6)):
        g[y][x] = "R"
    for x in range(3, 13):
        g[13][x] = "d"
    rows = ["".join(r) for r in g]
    pal = {"p": PAPER, "l": PAPER_LO, "f": PAPER_LO, "b": RED, "r": RED, "R": RED_LO, "d": c("c9a46a")}
    return sprite(rows, pal)


def cal_cnmeeting() -> Image.Image:
    """国内重要会议：红墙会堂，门楣上方一颗金星。"""
    rows = [
        "................",
        "......RRRR......",
        "....RRRRRRRR....",
        ".RRRRRRRRRRRRRR.",
        "..yyyyyyyyyyyy..",
        "..rrrrrYrrrrrr..",
        "..rrrYYYYYrrrr..",
        "..rrrrYYYrrrrr..",
        "..rrrrYrYrrrrr..",
        "..rCrrrrrrrrCr..",
        "..rCrrddddrrCr..",
        "..rCrrddddrrCr..",
        "..rCrrddddrrCr..",
        ".ssssssssssssss.",
        ".SSSSSSSSSSSSSS.",
        "................",
    ]
    pal = {
        "R": c("8a2a1e"), "r": RED, "C": RED_LO, "y": GOLD, "Y": GOLD_HI,
        "d": c("5a2418"), "s": STONE, "S": STONE_LO,
    }
    return sprite(rows, pal)


def cal_earnings() -> Image.Image:
    """财报季：一捆金色麦穗（收获）。"""
    rows = [
        "................",
        "...h...hh...h...",
        "..hyh.hyyh.hyh..",
        "..yhy.yhhy.yhy..",
        "..hyh.hyyh.hyh..",
        "..yhy.yhhy.yhy..",
        "...yt.tyyt.ty...",
        "....tt.tt.tt....",
        ".....tttttt.....",
        ".....bbbbbb.....",
        ".....tttttt.....",
        "....tt.tt.tt....",
        "...tt..tt..tt...",
        "..ttt..tt..ttt..",
        "................",
        "................",
    ]
    pal = {"h": GOLD_HI, "y": GOLD, "t": c("dca848"), "b": RED_LO}
    return sprite(rows, pal)


def cal_holiday() -> Image.Image:
    """休市：一盏红灯笼。"""
    rows = [
        "................",
        ".......dd.......",
        ".....yyyyyy.....",
        "....rrrrrrrr....",
        "...rhrrCCrrrr...",
        "..rhrrrCCrrrCr..",
        "..rhrrrCCrrrCr..",
        "..rrrrrCCrrrCr..",
        "..rrrrrCCrrrCr..",
        "...rrrrCCrrrr...",
        "....rrrrrrrr....",
        ".....yyyyyy.....",
        ".......yy.......",
        "......yYYy......",
        "......yYYy......",
        "................",
    ]
    pal = {"d": WOOD_DARK, "y": GOLD, "Y": GOLD_LO, "r": RED, "h": c("ff8a6a"), "C": RED_LO}
    return sprite(rows, pal)


def cal_expiry() -> Image.Image:
    """交割/到期日：木框沙漏。"""
    rows = [
        "................",
        "..wwwwwwwwwwww..",
        "..WWWWWWWWWWWW..",
        "..W.gggggggg.W..",
        "..W.gaaaaaag.W..",
        "..W..gaaaag..W..",
        "..W...gaag...W..",
        "..W....aa....W..",
        "..W....ga....W..",
        "..W...ggag...W..",
        "..W..ggaagg..W..",
        "..W.ggaaaagg.W..",
        "..W.gaaaaaag.W..",
        "..wwwwwwwwwwww..",
        "..WWWWWWWWWWWW..",
        "................",
    ]
    pal = {"w": WOOD_HI, "W": WOOD, "g": c("cfeaf6"), "a": GOLD}
    return sprite(rows, pal)


def cal_note() -> Image.Image:
    """自定义备注：图钉钉住的便签 + 一支铅笔。"""
    rows = [
        "................",
        "......rr........",
        "..ppppRrppppp...",
        "..ppppppppppp...",
        "..plllllllllp...",
        "..ppppppppppp...",
        "..plllllllllp...",
        "..ppppppppppp...",
        "..plllllllppp...",
        "..ppppppppppp...",
        "..plllpppppp....",
        "..pppppppp......",
        "..ppppppp.......",
        "..pppppp........",
        "................",
        "................",
    ]
    note = sprite(rows, {"p": PAPER, "l": PAPER_LO, "r": RED, "R": RED_LO})
    # 铅笔：左下是笔尖，右上是橡皮，2px 宽的斜线
    pencil = Image.new("RGBA", (16, 16), T)
    px = pencil.load()
    for i in range(7):
        x, y = 8 + i, 14 - i
        if i == 0:
            col, col2 = EYE, None
        elif i == 1:
            col, col2 = c("f6d6a0"), c("f6d6a0")
        elif i < 5:
            col, col2 = GOLD, GOLD_LO
        elif i == 5:
            col, col2 = c("c9c4be"), c("c9c4be")
        else:
            col, col2 = c("ff9eb0"), c("ff9eb0")
        px[x, y] = col
        if col2:
            px[x, y - 1] = col2
    note.alpha_composite(add_outline(pencil))
    return note


def cal_season() -> Image.Image:
    """换季日：土堆里冒出的双叶嫩芽。"""
    rows = [
        "................",
        "................",
        "..ggg......ggg..",
        ".ghhgg....gghhg.",
        ".gghggg..ggghgg.",
        "..gggggGGggggg..",
        "...ggg.GG.ggg...",
        ".......GG.......",
        ".......GG.......",
        ".......GG.......",
        "....dddddddd....",
        "..dddDddddDddd..",
        ".dddddddDdddddd.",
        ".DDDDDDDDDDDDDD.",
        "................",
        "................",
    ]
    pal = {"g": GREEN, "h": GREEN_HI, "G": GREEN_LO, "d": WOOD, "D": WOOD_LO}
    return sprite(rows, pal)


def cal_festival() -> Image.Image:
    """节日：两串彩色三角旗。"""
    # 先画各自描边的小旗，再把下垂的绳子盖在旗子顶端
    flags = Image.new("RGBA", (16, 16), T)
    d = ImageDraw.Draw(flags)
    hi = {RED: c("ff8a6a"), GOLD: GOLD_HI, BLUE: BLUE_HI, GREEN: GREEN_HI, c("f08ab8"): c("ffc4dc")}

    def flag(x: int, y: int, col) -> None:
        # 4 宽的三角旗：两行满宽 + 一行收尖
        d.rectangle((x, y, x + 3, y + 1), fill=col)
        d.rectangle((x + 1, y + 2, x + 2, y + 3), fill=col)
        d.point((x, y), fill=hi[col])

    flag(1, 3, RED)
    flag(6, 4, GOLD)
    flag(11, 3, BLUE)
    flag(3, 10, GREEN)
    flag(9, 10, c("f08ab8"))
    img = add_outline(flags)
    px = img.load()
    rope = WOOD_DARK
    for x in range(1, 15):
        px[x, 2 if x <= 4 or x >= 11 else 3] = rope  # 上面一串，中间下垂
        px[x, 9] = rope  # 下面一串
    for x in (0, 15):  # 两端的小钉子
        for y in range(1, 4):
            px[x, y] = OUTLINE
        for y in range(8, 11):
            px[x, y] = OUTLINE
    return img


# =====================================================================
# C) 作物品质图标（同一株芜菁的不同状态）
# =====================================================================
TURNIP = [
    "................",
    "...LL..LL..LL...",
    "..LhL..hL..LhL..",
    "..LhLL.hL.LLhL..",
    "...LhL.hL.LhL...",
    "....LLLLLLLL....",
    "......DDDD......",
    ".....tttttt.....",
    "....ttTttttt....",
    "...bbbbbbbbbb...",
    "...bBbbbbbbbb...",
    "...bBbbbbbbbb...",
    "....bbbbbbbB....",
    ".....bbbbbB.....",
    ".......bb.......",
    "................",
]


def crop(leaf, leaf_hi, stem, top, top_hi, body, body_hi) -> Image.Image:
    pal = {"L": leaf, "h": leaf_hi, "D": stem, "t": top, "T": top_hi, "b": body, "B": body_hi}
    return sprite(TURNIP, pal)


def crop_gold() -> Image.Image:
    """金星品质：金色芜菁 + 闪光。"""
    img = crop(GREEN, GREEN_HI, GREEN_LO, GOLD_LO, GOLD, GOLD, GOLD_HI)
    px = img.load()
    for x, y in ((5, 10), (5, 11), (6, 10)):
        px[x, y] = WHITE
    for x, y in ((13, 6), (12, 7), (13, 7), (14, 7), (13, 8)):
        px[x, y] = WHITE
    for x, y in ((1, 9), (2, 13)):
        px[x, y] = GOLD_HI
    return img


def crop_good() -> Image.Image:
    """好收成：新鲜绿叶、紫顶白身芜菁。"""
    return crop(GREEN, GREEN_HI, GREEN_LO, c("b660c0"), c("d690e0"), c("fbf3e6"), c("ffffff"))


def crop_flat() -> Image.Image:
    """平平：叶子和果实都略显灰暗。"""
    return crop(c("7f9a52"), c("a6b878"), c("5e7040"), c("a2849a"), c("b89cb0"), c("e6dcc6"), c("cfc3aa"))


def crop_wilted() -> Image.Image:
    """枯萎：棕色耷拉的叶子、干瘪的果实。"""
    rows = [
        "................",
        "................",
        "................",
        "................",
        "......DD........",
        ".......D........",
        "...LLLLDDLLLL...",
        "..LhhhL..LhhhL..",
        ".LLhL.tttt.LhLL.",
        ".LL..tTtttt..LL.",
        ".L..bbbbbbbb..L.",
        "....bBbWbbbb....",
        ".....bbbbbbb....",
        "......bbbbB.....",
        "........b.......",
        "................",
    ]
    pal = {
        "L": c("9a6a34"), "h": c("c0904c"), "D": c("6e4a24"),
        "t": c("8a6a6a"), "T": c("a08080"), "b": c("c8b08a"), "B": c("a88e68"),
        "W": c("a88e68"),  # 干瘪的皱纹
    }
    return sprite(rows, pal)


def crop_crow() -> Image.Image:
    """乌鸦叼走了：一只小黑乌鸦（侧身，朝左）。"""
    rows = [
        "................",
        "................",
        "....kkk.........",
        "...kkkkk........",
        "...kkwkk........",
        ".yyykkkkkk......",
        "...kkkkkkk......",
        "...kkKKKKkkk....",
        "...kkKKKKKkkkk..",
        "....kkKKKKkkkkk.",
        ".....kkkkkkk.kk.",
        "......kkkkk.....",
        ".......y.y......",
        "......yy.yy.....",
        "................",
        "................",
    ]
    pal = {"k": c("2c2a3a"), "K": c("4a4e6e"), "w": WHITE, "y": ORANGE_}
    return sprite(rows, pal)


# =====================================================================
# D) UI 图标
# =====================================================================
def icon_board() -> Image.Image:
    """告示板：木板 + 钉着的一张纸。"""
    rows = [
        "................",
        ".WWWWWWWWWWWWWW.",
        ".WwwwwwwwwwwwwW.",
        ".WwwwwwrwwwwwwW.",
        ".WwppppRpppwwwW.",
        ".WwpllllllpwwwW.",
        ".WwppppppppwwwW.",
        ".WwpllllpppwwwW.",
        ".WwppppppppwwwW.",
        ".WwwwwwwwwwwwwW.",
        ".WWWWWWWWWWWWWW.",
        "...dd......dd...",
        "...dd......dd...",
        "...dd......dd...",
        "...dd......dd...",
        "................",
    ]
    pal = {
        "W": WOOD_LO, "w": WOOD, "d": WOOD_LO,
        "p": PAPER, "l": PAPER_LO, "r": RED, "R": RED_LO,
    }
    return sprite(rows, pal)


def icon_bin() -> Image.Image:
    """出货箱：掀开盖子的木箱，里面露出一点作物。"""
    rows = [
        "................",
        "....hhhhhhhh....",
        "...hwwwwwwwwh...",
        "..hwwwwwwwwwwh..",
        "..LLLLLLLLLLLL..",
        ".DDDDDgDDDDDDDD.",
        ".DDDDggpDDDDDDD.",
        ".mwwwwwwwwwwwwm.",
        ".mWWWWWWWWWWWWm.",
        ".mwwwwwwwwwwwwm.",
        ".mWWWWWWWWWWWWm.",
        ".mwwwwwwwwwwwwm.",
        ".mWWWWWWWWWWWWm.",
        ".mmmmmmmmmmmmmm.",
        "................",
        "................",
    ]
    pal = {
        "h": WOOD_HI, "w": WOOD, "W": WOOD_LO, "L": WOOD_DARK, "D": c("3a1c0a"),
        "m": c("9a948c"), "g": GREEN_HI, "p": ORANGE_,
    }
    return sprite(rows, pal)


def icon_calendar() -> Image.Image:
    """日历：红色表头、两个挂环、日期格，其中一天被红色标记。"""
    rows = [
        "................",
        "....k......k....",
        "..rrkrrrrrrkrr..",
        "..rhhhhhhhhhhr..",
        "..RRRRRRRRRRRR..",
        "..pppppppppppp..",
        "..pdpdpdpdpdpp..",
        "..pppppppppppp..",
        "..pdpdpdpxxdpp..",
        "..pppppppxxppp..",
        "..pdpdpdpdpdpp..",
        "..pppppppppppp..",
        "..pdpdpdpppppp..",
        "..pppppppppppp..",
        "..llllllllllll..",
        "................",
    ]
    pal = {
        "k": c("6a5a48"), "r": RED, "h": c("ff8a6a"), "R": RED_LO,
        "p": PAPER, "d": c("c9a46a"), "l": PAPER_LO, "x": RED,
    }
    return sprite(rows, pal)


def icon_heart() -> Image.Image:
    """好感度红心。"""
    rows = [
        "................",
        "................",
        "...rrr....rrr...",
        "..rhhrr..rrrrr..",
        ".rhhrrrrrrrrrrr.",
        ".rhrrrrrrrrrrrr.",
        ".rrrrrrrrrrrrrr.",
        ".rrrrrrrrrrrrRr.",
        "..rrrrrrrrrrRr..",
        "...rrrrrrrrRr...",
        "....rrrrrrRr....",
        ".....rrrrRr.....",
        "......rrRr......",
        ".......rr.......",
        "................",
        "................",
    ]
    pal = {"r": RED, "h": c("ff9a8a"), "R": RED_LO}
    return sprite(rows, pal)


SPRITES = {
    "npc-mayor.png": npc_mayor,
    "npc-fisher.png": npc_fisher,
    "npc-shopkeeper.png": npc_shopkeeper,
    "npc-granny.png": npc_granny,
    "npc-smith.png": npc_smith,
    "npc-postman.png": npc_postman,
    "npc-chicken.png": npc_chicken,
    "cal-fomc.png": cal_fomc,
    "cal-usdata.png": cal_usdata,
    "cal-cnmeeting.png": cal_cnmeeting,
    "cal-cndata.png": cal_cndata,
    "cal-earnings.png": cal_earnings,
    "cal-holiday.png": cal_holiday,
    "cal-expiry.png": cal_expiry,
    "cal-note.png": cal_note,
    "cal-season.png": cal_season,
    "cal-festival.png": cal_festival,
    "crop-gold.png": crop_gold,
    "crop-good.png": crop_good,
    "crop-flat.png": crop_flat,
    "crop-wilted.png": crop_wilted,
    "crop-crow.png": crop_crow,
    "icon-board.png": icon_board,
    "icon-bin.png": icon_bin,
    "icon-calendar.png": icon_calendar,
    "icon-heart.png": icon_heart,
}


def preview(images: dict[str, Image.Image], path: Path, scale: int = 8, cols: int = 7) -> None:
    """把所有精灵 8 倍放大（NEAREST）排在米色底上，附文件名。"""
    pad, label_h = 12, 14
    cell = 16 * scale
    nrows = (len(images) + cols - 1) // cols
    sheet = Image.new(
        "RGBA", (cols * (cell + pad) + pad, nrows * (cell + pad + label_h) + pad), c("f1dfb4")
    )
    d = ImageDraw.Draw(sheet)
    for i, (name, img) in enumerate(images.items()):
        x = pad + (i % cols) * (cell + pad)
        y = pad + (i // cols) * (cell + pad + label_h)
        sheet.alpha_composite(img.resize((cell, cell), Image.NEAREST), (x, y))
        d.text((x, y + cell + 2), name.removesuffix(".png"), fill=OUTLINE)
    sheet.save(path)


def main() -> None:
    images: dict[str, Image.Image] = {}
    for name, fn in SPRITES.items():
        img = fn()
        assert img.size == (16, 16) and img.mode == "RGBA", name
        images[name] = img
        save(img, name)
    out = Path(tempfile.gettempdir()) / "town-preview.png"
    preview(images, out)
    print(f"generated {len(images)} town sprites -> {IMG}")
    print(f"preview -> {out}")


if __name__ == "__main__":
    main()

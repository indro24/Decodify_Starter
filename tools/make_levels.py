# Generates src/levels/world2/*.json. Usage: python3 tools/make_levels.py src/levels/world2
import json, sys
OUT = sys.argv[1]
H = 17
FLOOR = 15
LEG = {"#": "solid", "=": "oneway", "^": "spike", "S": "spring"}

class L:
    def __init__(s, W):
        s.W = W
        s.g = [['.'] * W for _ in range(H)]
        s.o = []
        for x in range(W):
            s.g[FLOOR][x] = '#'; s.g[FLOOR + 1][x] = '#'
    def set(s, x, y, c):
        if 0 <= x < s.W and 0 <= y < H: s.g[y][x] = c
    def gap(s, x0, x1):
        for x in range(x0, x1 + 1):
            for y in range(FLOOR, H): s.set(x, y, '.')
    def block(s, x0, x1, y0, y1, c='#'):
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1): s.set(x, y, c)
    def obj(s, t, x, y, **kw):
        d = {"type": t, "x": x, "y": y}; d.update(kw); s.o.append(d)
    def coins(s, xs, y):
        for x in xs: s.obj("coin", x, y)
    def dump(s, id, name, theme, hint):
        return {"id": id, "world": 2, "name": name, "theme": theme,
                "playerStart": {"x": 2, "y": 13}, "legend": LEG, "hint": hint,
                "map": [''.join(r) for r in s.g], "objects": s.o}

# ---------------- 2-1 Boot Sequence
a = L(96)
a.obj("npc.duck", 6, 14, lines=["SHIFT or X = Overclock Dash. Jump, then dash across wide gaps.",
                                "Green flags are git commits. Touch one and death sends you back there.",
                                "Pink blocks are corrupted memory. They flicker before they vanish."])
a.gap(12, 14); a.coins([12, 13, 14], 11)
a.block(18, 23, 13, 14); a.obj("enemy.walker", 21, 12); a.coins([19, 22], 11)
a.gap(27, 32); a.coins([27, 28, 29, 30, 31, 32], 12)
a.obj("checkpoint", 37, 14)
a.block(41, 50, 14, 14, '^')
for i, x in enumerate(range(42, 50)):
    a.obj("block.glitch", x, 13, period=2600, offset=-i * 220, on=0.7)
a.coins([44, 47], 11)
a.obj("enemy.drone", 57, 11, range=2); a.coins([55, 57, 59], 13)
a.obj("checkpoint", 61, 14)
a.set(63, 14, 'S'); a.block(66, 71, 9, 14); a.coins([67, 68, 69, 70], 8)
a.gap(74, 77); a.coins([75, 76], 11)
a.obj("enemy.walker", 84, 14)
a.obj("goal", 92, 14)
l21 = a.dump("2-1", "Boot Sequence", "kernel", "Welcome to the machine. Dash with SHIFT / X.")

# ---------------- 2-2 Firewall
b = L(100)
b.obj("npc.duck", 6, 14, lines=["A red firewall blocks the bus. Find the yellow decrypt key.",
                                "Bug drones die if you dash through them. Dash refills on a kill."])
b.block(10, 13, 12, 12, '='); b.block(14, 17, 9, 9, '='); b.obj("key", 16, 7, channel="a")
b.coins([11, 12, 15], 11)
b.obj("gate", 20, 0, h=15, channel="a")
b.obj("enemy.drone", 27, 12, range=2); b.obj("enemy.drone", 35, 11, range=2, speed=1.3)
b.coins([25, 27, 29, 33, 35, 37], 13)
b.obj("checkpoint", 42, 14)
b.block(48, 58, 14, 14, '^')
for i, x in enumerate(range(49, 58)):
    b.obj("block.glitch", x, 12, period=2400, offset=-i * 200, on=0.7)
b.obj("platform.moving", 61, 13, dx=0, dy=-7, speed=70)
b.block(64, 68, 5, 5); b.obj("key", 66, 4, channel="b"); b.coins([64, 65, 67], 4)
b.obj("checkpoint", 61, 14)
b.obj("gate", 70, 0, h=15, channel="b")
b.obj("enemy.walker", 76, 14); b.obj("enemy.drone", 82, 11, range=3)
b.gap(85, 88); b.coins([86, 87], 11)
b.obj("enemy.walker", 91, 14)
b.obj("goal", 96, 14)
l22 = b.dump("2-2", "Firewall", "firewall", "Two firewalls. Two keys. Zero mercy.")

# ---------------- 2-3 Kernel Core
c = L(112)
c.obj("npc.duck", 6, 14, lines=["The kernel core. Chain dashes through drones to cross the void.",
                                "If it crashes, read the logs. Or just ask me again."])
c.gap(14, 23)
c.block(17, 19, 12, 12, '=')
c.obj("enemy.drone", 21, 12, range=0.5, bob=6)
c.coins([15, 16, 20, 22], 11)
c.obj("checkpoint", 27, 14)
c.block(30, 45, 14, 14, '^')
steps = [(31, 12), (33, 11), (35, 10), (37, 9), (39, 10), (41, 11), (43, 12)]
for i, (x, y) in enumerate(steps):
    c.obj("block.glitch", x, y, period=3000, offset=-i * 300, on=0.75)
    c.obj("block.glitch", x + 1, y, period=3000, offset=-i * 300, on=0.75)
c.coins([37, 38], 7)
c.obj("checkpoint", 48, 14)
c.set(54, 14, 'S'); c.block(57, 63, 8, 8, '='); c.obj("key", 60, 7, channel="c"); c.coins([58, 62], 7)
c.obj("enemy.drone", 60, 4, range=2)
c.block(68, 68, 14, 14, '^'); c.block(72, 73, 14, 14, '^')
c.obj("enemy.walker", 66, 14); c.obj("enemy.drone", 70, 11, range=2, speed=1.4)
c.coins([68, 72, 73], 11)
c.obj("checkpoint", 76, 14)
c.obj("gate", 80, 0, h=15, channel="c")
c.gap(88, 96)
c.obj("platform.moving", 88, 13, dx=6, dy=0, speed=90)
c.coins([90, 92, 94], 10)
c.obj("enemy.drone", 101, 11, range=2, speed=1.5)
c.obj("goal", 107, 14)
l23 = c.dump("2-3", "Kernel Core", "core", "Final boss: the kernel itself. Chain dashes through drones!")

for lv, fn in [(l21, "2-1"), (l22, "2-2"), (l23, "2-3")]:
    json.dump(lv, open(f"{OUT}/{fn}.json", "w"), indent=2)
print("ok")

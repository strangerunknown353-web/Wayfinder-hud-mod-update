#!/usr/bin/env python3
"""Renders the 3 Wayfinder HUD 2.0 promo images (1920x1080) into promo/.

  1_banner.png         title card + feature overview
  2_hud_showcase.png   in-game style scene: HUD panel (REAL text produced by the add-on
                       code via tools/smoke/promo_hud.mjs), compass ribbon, guide trail + beam
  3_items_menus.png    the 4 items with uses/recipes + main menu and journal mock-ups

Usage: python3 tools/make_promo.py <hud.json>
"""
import json, math, os, random, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "promo")
W, H = 1920, 1080
F = "/usr/share/fonts/truetype/dejavu/"
def font(size, bold=False): return ImageFont.truetype(F + ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"), size)

NAVY = (12, 22, 38); TEAL = (64, 214, 170); ORANGE = (255, 176, 46); WHITE = (240, 248, 255)
MC = {"0": (0, 0, 0), "1": (0, 0, 170), "2": (0, 170, 0), "3": (0, 170, 170), "4": (170, 0, 0), "5": (170, 0, 170),
      "6": (255, 170, 0), "7": (170, 170, 170), "8": (85, 85, 85), "9": (85, 85, 255), "a": (85, 255, 85),
      "b": (85, 255, 255), "c": (255, 85, 85), "d": (255, 85, 255), "e": (255, 255, 85), "f": (255, 255, 255)}

def mc_segments(line):
    color, bold, segs, buf, i = MC["f"], False, [], "", 0
    while i < len(line):
        if line[i] == "§" and i + 1 < len(line):
            if buf: segs.append((buf, color, bold)); buf = ""
            c = line[i + 1]
            if c in MC: color, bold = MC[c], False
            elif c == "l": bold = True
            elif c == "r": color, bold = MC["f"], False
            i += 2; continue
        buf += line[i]; i += 1
    if buf: segs.append((buf, color, bold))
    return segs

def mc_width(draw, line, size):
    return sum(draw.textlength(t, font=font(size, b)) for t, _, b in mc_segments(line))

def draw_mc(draw, x, y, line, size):
    for text, color, bold in mc_segments(line):
        f = font(size, bold)
        shadow = tuple(c // 4 for c in color)
        draw.text((x + 2, y + 2), text, font=f, fill=shadow)
        draw.text((x, y), text, font=f, fill=color)
        x += draw.textlength(text, font=f)

def glow_dot(layer, x, y, r, color, alpha=255):
    d = ImageDraw.Draw(layer)
    for k in range(4, 0, -1):
        rr = r * (1 + k * 0.8)
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=color + (int(alpha * 0.12),))
    d.ellipse([x - r, y - r, x + r, y + r], fill=color + (alpha,))

def sparkle(d, x, y, s, color):
    d.polygon([(x, y - s), (x + s * 0.25, y - s * 0.25), (x + s, y), (x + s * 0.25, y + s * 0.25), (x, y + s), (x - s * 0.25, y + s * 0.25), (x - s, y), (x - s * 0.25, y - s * 0.25)], fill=color)

# ----------------------------------------------------------------------------- 1. banner
def banner():
    img = Image.new("RGB", (W, H)); d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=(int(20 - 8 * t), int(38 - 16 * t), int(66 - 28 * t)))
    rings = Image.new("RGBA", (W, H), (0, 0, 0, 0)); rd = ImageDraw.Draw(rings)
    for r in range(120, 1400, 110):
        rd.ellipse([430 - r, 540 - r, 430 + r, 540 + r], outline=TEAL + (22,), width=3)
    img = Image.alpha_composite(img.convert("RGBA"), rings)
    icon = Image.open(os.path.join(ROOT, "WayfinderHUD_BP", "pack_icon.png")).resize((480, 480), Image.LANCZOS)
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(shadow).rounded_rectangle([200, 320, 680, 800], 70, fill=(0, 0, 0, 140))
    img = Image.alpha_composite(img, shadow.filter(ImageFilter.GaussianBlur(30)))
    img.alpha_composite(icon, (190, 300))
    d = ImageDraw.Draw(img)
    d.text((790, 140), "WAYFINDER HUD", font=font(88, True), fill=WHITE)
    tw = d.textlength("WAYFINDER HUD", font=font(88, True))
    d.rounded_rectangle([790 + tw + 28, 156, 790 + tw + 206, 246], 20, fill=ORANGE)
    d.text((790 + tw + 46, 154), "2.0", font=font(78, True), fill=NAVY)
    d.text((794, 285), "Your private HUD & navigation system for Minecraft Bedrock", font=font(34), fill=(170, 220, 210))
    feats = [
        ("HUD panel anywhere", "4 positions, 6 colour themes, bars"),
        ("Compass ribbon", "your target drawn on the compass"),
        ("Particle guide trail", "plus a beam at your destination"),
        ("50 waypoints", "colours, icons, notes, favourites"),
        ("Routes & sharing", "multi-stop trips, public waypoints"),
        ("Back, retrace & spawn", "auto-linked Nether portals"),
        ("4 craftable items", "Compass, Marker, Recall Map, Journal"),
        ("Exploration", "biome discovery, 15 milestones, stats"),
        ("World info", "looking-at, danger radar, slime chunks"),
        ("19 custom sounds", "toasts, titles & particle effects"),
        ("Death history", "cause, day & item-despawn timer"),
        ("Admin panel", "server switches, limits, export/import"),
    ]
    for i, (t, s) in enumerate(feats):
        col, row = i % 2, i // 2
        x, y = 790 + col * 540, 400 + row * 100
        d.rounded_rectangle([x, y, x + 510, y + 84], 16, fill=(24, 44, 72, 255), outline=TEAL, width=2)
        d.ellipse([x + 20, y + 30, x + 44, y + 54], fill=TEAL)
        d.text((x + 62, y + 10), t, font=font(30, True), fill=WHITE)
        d.text((x + 62, y + 48), s, font=font(22), fill=(160, 190, 200))
    d.text((790, 1015), "Behavior + Resource Pack  ·  Bedrock 1.26.30+  ·  1.x data upgrades automatically", font=font(26), fill=(120, 150, 170))
    return img.convert("RGB")

# ----------------------------------------------------------------------------- 2. HUD showcase
def noise1d(n, seed, scale):
    rnd = random.Random(seed); pts = [rnd.random() for _ in range(n // scale + 3)]
    out = []
    for i in range(n):
        a, t = i // scale, (i % scale) / scale
        t = t * t * (3 - 2 * t); out.append(pts[a] * (1 - t) + pts[a + 1] * t)
    return out

def showcase(hud_text):
    B = 48
    img = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(img)
    for y in range(H):  # night sky
        t = y / H
        d.line([(0, y), (W, y)], fill=(int(8 + 22 * t), int(12 + 30 * t), int(34 + 50 * t)))
    rnd = random.Random(7)
    for _ in range(260):
        x, y = rnd.randrange(W), rnd.randrange(int(H * 0.55)); s = rnd.choice([2, 2, 3, 4])
        d.rectangle([x, y, x + s, y + s], fill=(220, 230, 255) if s < 4 else (255, 255, 230))
    d.rectangle([1500, 110, 1596, 206], fill=(236, 240, 220)); d.rectangle([1516, 126, 1548, 158], fill=(205, 210, 190)); d.rectangle([1560, 160, 1584, 184], fill=(215, 220, 200))
    cols = W // B + 1
    far = noise1d(cols, 3, 6)
    for c in range(cols):  # far hills
        top = int(520 + far[c] * 140) // B * B
        d.rectangle([c * B, top, c * B + B, H], fill=(28, 44, 60))
    near = noise1d(cols, 11, 5)
    heights = []
    for c in range(cols):
        top = int(700 + near[c] * 160) // B * B; heights.append(top)
        for y in range(top, H, B):
            if y == top: col = (54, 110, 58)
            elif y < top + B * 3: col = (92, 64, 44)
            else: col = (82, 82, 88)
            shade = 1 - 0.25 * ((c + y // B) % 2)
            d.rectangle([c * B, y, c * B + B - 1, y + B - 1], fill=tuple(int(v * 0.62 * shade) for v in col))
            if y == top:
                for k in range(0, B, 12): d.rectangle([c * B + k, y, c * B + k + 6, y + 8], fill=(60, 120, 64))
    for c in [3, 9, 27, 33, 37]:  # cherry trees
        base = heights[c]
        for k in range(1, 4): d.rectangle([c * B, base - k * B, c * B + B - 1, base - (k - 1) * B - 1], fill=(70, 40, 40))
        for dx in range(-2, 3):
            for dy in range(4, 7):
                if abs(dx) == 2 and dy == 6: continue
                pink = (200, 120, 170) if (dx + dy) % 2 else (225, 150, 195)
                d.rectangle([(c + dx) * B, base - dy * B, (c + dx) * B + B - 1, base - (dy - 1) * B - 1], fill=tuple(int(v * 0.72) for v in pink))
    # creeper (danger radar: 6m)
    cx = 5 * B; cbase = heights[5]
    for k, w in [(1, 1), (2, 1), (3, 1)]:
        d.rectangle([cx, cbase - k * B, cx + B - 1, cbase - (k - 1) * B - 1], fill=(60, 140, 60) if k != 3 else (70, 160, 70))
    d.rectangle([cx + 10, cbase - 3 * B + 12, cx + 20, cbase - 3 * B + 22], fill=(10, 20, 10)); d.rectangle([cx + 28, cbase - 3 * B + 12, cx + 38, cbase - 3 * B + 22], fill=(10, 20, 10))
    d.rectangle([cx + 19, cbase - 3 * B + 24, cx + 29, cbase - 3 * B + 40], fill=(10, 20, 10))
    # beam + trail
    fx = Image.new("RGBA", (W, H), (0, 0, 0, 0)); fd = ImageDraw.Draw(fx)
    tx, ty = 1230, heights[1230 // B] - 6
    for h in range(0, 420, 34):
        glow_dot(fx, tx + math.sin(h) * 4, ty - h, 7, (120, 255, 120), 230)
    sx, sy = W // 2, H - 60
    for i in range(14):
        t = (i + 0.5) / 14
        x = sx + (tx - sx) * t; y = sy + (ty - 40 - sy) * t - math.sin(t * math.pi) * 60
        r = 11 * (1 - t * 0.7)
        glow_dot(fx, x, y, r * 0.6, (255, 255, 235), 255)
        sparkle(fd, x, y, r * 1.8, (255, 255, 255, 200))
    img = Image.alpha_composite(img, fx.filter(ImageFilter.GaussianBlur(1.2)))
    img = Image.alpha_composite(img, fx)
    d = ImageDraw.Draw(img)
    d.line([W // 2 - 14, H // 2, W // 2 + 14, H // 2], fill=(235, 235, 235), width=4); d.line([W // 2, H // 2 - 14, W // 2, H // 2 + 14], fill=(235, 235, 235), width=4)
    # HUD panel (real add-on output)
    lines = hud_text.split("\n"); size = 27; lh = 40
    pw = max(mc_width(d, l, size) for l in lines) + 44; ph = len(lines) * lh + 30
    panel = Image.new("RGBA", (W, H), (0, 0, 0, 0)); pd = ImageDraw.Draw(panel)
    pd.rounded_rectangle([24, 24, 24 + pw, 24 + ph], 10, fill=(10, 18, 30, 175), outline=TEAL + (150,), width=3)
    img = Image.alpha_composite(img, panel); d = ImageDraw.Draw(img)
    for i, l in enumerate(lines): draw_mc(d, 46, 38 + i * lh, l, size)
    # hotbar with the 4 items
    slot = 84; hx = W // 2 - slot * 9 // 2; hy = H - slot - 18
    d.rectangle([hx - 6, hy - 6, hx + slot * 9 + 6, hy + slot + 6], fill=(40, 40, 40))
    tex = os.path.join(ROOT, "WayfinderHUD_RP", "textures", "items", "wayfinder")
    for i in range(9):
        d.rectangle([hx + i * slot + 3, hy + 3, hx + (i + 1) * slot - 3, hy + slot - 3], fill=(110, 110, 110), outline=(70, 70, 70), width=3)
    for i, n in enumerate(["compass", "waypoint_marker", "recall_map", "explorer_journal"]):
        it = Image.open(os.path.join(tex, n + ".png")).resize((64, 64), Image.NEAREST)
        img.alpha_composite(it, (hx + i * slot + 10, hy + 10))
    d = ImageDraw.Draw(img)
    d.rectangle([hx - 3, hy - 3, hx + slot + 3, hy + slot + 3], outline=(240, 240, 240), width=5)
    cap = "HUD panel · compass ribbon with target ★ · danger radar · particle guide trail & beam"
    cw = d.textlength(cap, font=font(26))
    capl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(capl).rounded_rectangle([W - cw - 60, 250, W - 24, 300], 25, fill=(10, 18, 30, 170))
    img = Image.alpha_composite(img, capl); d = ImageDraw.Draw(img)
    d.text((W - cw - 42, 259), cap, font=font(26), fill=(200, 215, 230))
    return img.convert("RGB")

# ----------------------------------------------------------------------------- 3. items & menus
def mc_button(d, x, y, w, h, text, sub=None, accent=None):
    d.rectangle([x, y, x + w, y + h], fill=(198, 198, 198), outline=(30, 30, 30), width=3)
    d.line([x + 3, y + 3, x + w - 3, y + 3], fill=(240, 240, 240), width=3); d.line([x + 3, y + h - 4, x + w - 3, y + h - 4], fill=(110, 110, 110), width=4)
    d.text((x + 22, y + (10 if sub else 20)), text, font=font(26, True), fill=accent or (40, 40, 40))
    if sub: d.text((x + 22, y + 44), sub, font=font(19), fill=(85, 85, 85))

def items_menus():
    img = Image.new("RGB", (W, H)); d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / H; d.line([(0, y), (W, y)], fill=(int(18 - 6 * t), int(30 - 10 * t), int(52 - 18 * t)))
    d.text((60, 40), "Craftable items", font=font(54, True), fill=WHITE)
    tex = os.path.join(ROOT, "WayfinderHUD_RP", "textures", "items", "wayfinder")
    items = [
        ("compass", "Wayfinder Compass", "Use: main menu  ·  Sneak: quick navigate", "Compass + 2 amethyst shards + redstone"),
        ("waypoint_marker", "Waypoint Marker ×4", "Use: drop a waypoint  ·  Sneak: full form", "Paper + red dye + stick"),
        ("recall_map", "Recall Map", "Use: navigate Home  ·  Sneak: navigate Back", "Empty map + ender pearl"),
        ("explorer_journal", "Explorer's Journal", "Use: stats & milestones  ·  Sneak: where am I?", "Book + feather + ink sac"),
    ]
    for i, (n, title, use, recipe) in enumerate(items):
        y = 140 + i * 225
        d.rounded_rectangle([60, y, 960, y + 200], 18, fill=(26, 44, 70), outline=TEAL, width=2)
        d.rectangle([84, y + 24, 236, y + 176], fill=(110, 110, 110), outline=(60, 60, 60), width=4)
        it = Image.open(os.path.join(tex, n + ".png")).resize((128, 128), Image.NEAREST)
        img.paste(it, (96, y + 36), it)
        d.text((270, y + 30), title, font=font(38, True), fill=WHITE)
        d.text((270, y + 90), use, font=font(25), fill=(170, 220, 210))
        d.text((270, y + 135), "Recipe: " + recipe, font=font(23), fill=(255, 200, 120))
    # main menu mock (labels match ui/mainMenu.js)
    mx, my, mw = 1040, 60, 820
    d.rectangle([mx, my, mx + mw, my + 640], fill=(140, 140, 140), outline=(20, 20, 20), width=4)
    d.text((mx + mw / 2 - d.textlength("Wayfinder HUD", font=font(34, True)) / 2, my + 16), "Wayfinder HUD", font=font(34, True), fill=(0, 120, 140))
    d.text((mx + 26, my + 66), "Active target: Ancient City: 265m ↗NE", font=font(22), fill=(30, 30, 30))
    btns = [("Navigate to...", "Pick an active target", (0, 110, 0)), ("Waypoints", "Create, edit, share", None), ("Public Waypoints", "Shared with everyone", None),
            ("Plan a Route", "Multi-stop trip", None), ("Death History", "Last 10 deaths", None), ("Explorer's Journal", "Stats, milestones, biomes", (150, 100, 0))]
    for i, (t, s, c) in enumerate(btns):
        mc_button(d, mx + 26, my + 110 + i * 86, mw - 52, 76, t, s, c)
    # journal milestones card
    jx, jy = 1040, 730
    d.rounded_rectangle([jx, jy, jx + mw, jy + 300], 18, fill=(48, 34, 22), outline=(240, 190, 60), width=3)
    d.text((jx + 26, jy + 18), "Explorer's Journal · Milestones", font=font(30, True), fill=(255, 220, 140))
    ms = [("✔", "First Steps", "Travel 1 km", (85, 255, 85)), ("✔", "Into the Fire", "Visit the Nether", (85, 255, 85)), ("✔", "Sightseer", "Discover 10 biomes", (85, 255, 85)),
          ("✖", "Globetrotter", "Travel 100 km (37%)", (150, 150, 150)), ("✖", "Far Lands Bound", "Go 10,000 blocks from 0,0 (61%)", (150, 150, 150))]
    for i, (mark, t, s, c) in enumerate(ms):
        y = jy + 70 + i * 44
        d.text((jx + 30, y), mark, font=font(26, True), fill=c); d.text((jx + 70, y), t, font=font(26, True), fill=WHITE if mark == "✔" else (170, 170, 170)); d.text((jx + 70 + d.textlength(t, font=font(26, True)) + 16, y + 3), "- " + s, font=font(22), fill=(190, 170, 140))
    return img

if __name__ == "__main__":
    hud = json.load(open(sys.argv[1]))["hud"]
    os.makedirs(OUT, exist_ok=True)
    banner().save(os.path.join(OUT, "1_banner.png"))
    showcase(hud).save(os.path.join(OUT, "2_hud_showcase.png"))
    items_menus().save(os.path.join(OUT, "3_items_menus.png"))
    print("promo images written to", os.path.normpath(OUT))

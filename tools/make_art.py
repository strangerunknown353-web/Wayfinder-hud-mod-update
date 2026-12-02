#!/usr/bin/env python3
"""Draws Wayfinder HUD 2.0 pack art: BP/RP pack icons and the HUD panel textures.
Drawn at 4x and downsampled for smooth edges. Deterministic; re-run any time."""
import math, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..")
NAVY = (12, 22, 38, 255)
NAVY2 = (20, 38, 64, 255)
TEAL = (64, 214, 170, 255)
TEAL_DIM = (64, 214, 170, 110)
ORANGE = (255, 176, 46, 255)
WHITE = (240, 248, 255, 255)

def font(size):
    for path in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"]:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()

def icon(size=256, badge="2.0", badge_color=ORANGE):
    S = size * 4
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # background: rounded square with vertical gradient
    grad = Image.new("RGBA", (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        t = y / S
        c = tuple(int(NAVY2[i] * (1 - t) + NAVY[i] * t) for i in range(3)) + (255,)
        gd.line([(0, y), (S, y)], fill=c)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=S // 7, fill=255)
    img.paste(grad, (0, 0), mask)
    cx = cy = S / 2
    R = S * 0.36
    # radar rings + crosshair
    for k, w in [(1.0, 10), (0.66, 7), (0.33, 6)]:
        d.ellipse([cx - R * k, cy - R * k, cx + R * k, cy + R * k], outline=TEAL if k == 1 else TEAL_DIM, width=w)
    d.line([cx - R, cy, cx + R, cy], fill=TEAL_DIM, width=6)
    d.line([cx, cy - R, cx, cy + R], fill=TEAL_DIM, width=6)
    # radar sweep wedge
    sweep = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sweep)
    for i in range(40):
        a0 = -50 + i
        sd.pieslice([cx - R, cy - R, cx + R, cy + R], a0, a0 + 1.5, fill=(64, 214, 170, int(4 + i * 2.2)))
    img = Image.alpha_composite(img, sweep)
    d = ImageDraw.Draw(img)
    # compass star (8 points)
    def star_point(angle_deg, length, width, color):
        a = math.radians(angle_deg - 90)
        tip = (cx + math.cos(a) * length, cy + math.sin(a) * length)
        l = (cx + math.cos(a - math.pi / 2) * width, cy + math.sin(a - math.pi / 2) * width)
        r = (cx + math.cos(a + math.pi / 2) * width, cy + math.sin(a + math.pi / 2) * width)
        d.polygon([tip, l, r], fill=color)
    for ang in [45, 135, 225, 315]:
        star_point(ang, R * 0.45, R * 0.07, (150, 230, 210, 255))
    for ang in [90, 180, 270]:
        star_point(ang, R * 0.72, R * 0.11, WHITE)
    star_point(0, R * 0.80, R * 0.12, ORANGE)
    d.ellipse([cx - R * 0.09, cy - R * 0.09, cx + R * 0.09, cy + R * 0.09], fill=NAVY, outline=WHITE, width=10)
    # north marker triangle on the ring (from the 1.x icon)
    tri = R * 0.16
    d.polygon([(cx, cy - R - tri * 1.6), (cx - tri, cy - R + tri * 0.2), (cx + tri, cy - R + tri * 0.2)], fill=ORANGE)
    # waypoint blip
    bx, by = cx + R * 0.48, cy + R * 0.34
    d.ellipse([bx - 22, by - 22, bx + 22, by + 22], fill=TEAL)
    # badge
    if badge:
        f = font(int(S * 0.13))
        tw = d.textlength(badge, font=f)
        pad = S * 0.025
        x1, y1 = S - tw - pad * 3.2, S - S * 0.2
        d.rounded_rectangle([x1, y1, S - pad * 1.2, S - pad * 1.2], radius=S * 0.04, fill=badge_color)
        d.text((x1 + pad, y1 - pad * 0.2), badge, font=f, fill=NAVY)
    return img.resize((size, size), Image.LANCZOS)

def panel_bg():
    # 16x16 nine-slice: translucent navy with a 1px teal-tinted border
    img = Image.new("RGBA", (16, 16), (10, 18, 30, 150))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 15, 15], outline=(64, 214, 170, 120))
    for p in [(0, 0), (15, 0), (0, 15), (15, 15)]:
        img.putpixel(p, (0, 0, 0, 0))
    return img

def panel_accent():
    # 16x16 nine-slice for the header strip
    img = Image.new("RGBA", (16, 16), (64, 214, 170, 60))
    ImageDraw.Draw(img).line([(0, 15), (15, 15)], fill=(64, 214, 170, 200))
    return img

if __name__ == "__main__":
    icon(256, "2.0").save(os.path.join(ROOT, "WayfinderHUD_BP", "pack_icon.png"))
    icon(256, "RP", (64, 214, 170, 255)).save(os.path.join(ROOT, "WayfinderHUD_RP", "pack_icon.png"))
    tex = os.path.join(ROOT, "WayfinderHUD_RP", "textures", "ui", "wayfinder")
    os.makedirs(tex, exist_ok=True)
    panel_bg().save(os.path.join(tex, "panel_bg.png"))
    print("art written")

# ---------------------------------------------------------------------------
# 2.0 Step 4: 16x16 item textures (pixel art, drawn per pixel)
# ---------------------------------------------------------------------------
def px_image(fn):
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y in range(16):
        for x in range(16):
            c = fn(x, y)
            if c:
                img.putpixel((x, y), c)
    return img

def item_compass():
    def fn(x, y):
        r = math.hypot(x - 7.5, y - 7.5)
        if r > 7.4: return None
        if r > 6.6: return (20, 40, 50, 255)
        if r > 5.6: return (64, 214, 170, 255) if (x + y) % 5 else (120, 240, 205, 255)
        # needle
        if x in (7, 8) and 3 <= y <= 7: return (255, 176, 46, 255) if y > 3 or x == 7 else (255, 210, 120, 255)
        if x in (7, 8) and 8 <= y <= 12: return (235, 240, 250, 255)
        if (x, y) in ((6, 7), (9, 7), (6, 8), (9, 8)): return (150, 160, 175, 255)
        return (14, 28, 48, 255) if r > 3 else (20, 38, 64, 255)
    return px_image(fn)

def item_marker():
    def fn(x, y):
        if x in (4, 5) and 2 <= y <= 15: return (110, 74, 40, 255) if x == 4 else (140, 98, 56, 255)
        if 6 <= x <= 12 and 2 <= y <= 8 and (x - 6) <= (8 - abs(y - 5)) * 1.4 - 2:
            return (220, 50, 50, 255) if y != 2 and x != 12 else (170, 30, 30, 255)
        if y == 15 and 3 <= x <= 6: return (80, 80, 80, 255)
        return None
    return px_image(fn)

def item_recall_map():
    path = {(3, 12), (4, 11), (5, 11), (6, 10), (7, 9), (8, 9), (9, 8), (10, 7), (10, 6)}
    house = {(11, 3), (10, 4), (11, 4), (12, 4), (10, 5), (12, 5)}
    def fn(x, y):
        if not (1 <= x <= 14 and 1 <= y <= 14): return None
        if x in (1, 14) or y in (1, 14): return (150, 110, 60, 255)
        if (x, y) in house: return (220, 60, 50, 255)
        if (x, y) == (11, 5): return (90, 50, 30, 255)
        if (x, y) in path: return (40, 150, 130, 255)
        if (x, y) in ((3, 11), (2, 12), (3, 13)): return (255, 176, 46, 255)  # "you are here" arrowhead
        return (232, 214, 168, 255) if (x + y) % 7 else (215, 195, 150, 255)
    return px_image(fn)

def item_journal():
    def fn(x, y):
        if not (3 <= x <= 13 and 1 <= y <= 14): return None
        if x == 13 and 2 <= y <= 13: return (240, 235, 220, 255)  # page edges
        if x in (3, 4): return (90, 52, 28, 255)  # spine
        r = math.hypot(x - 8.5, y - 7.5)
        if 2.0 <= r <= 2.9: return (240, 190, 60, 255)  # gold emblem ring
        if (x, y) in ((8, 6), (9, 6), (8, 7)): return (255, 176, 46, 255)
        if y in (1, 14): return (100, 60, 32, 255)
        return (139, 85, 45, 255) if (x * 3 + y) % 9 else (125, 76, 40, 255)
    return px_image(fn)

if __name__ == "__main__":
    out = os.path.join(ROOT, "WayfinderHUD_RP", "textures", "items", "wayfinder")
    os.makedirs(out, exist_ok=True)
    for name, fn in [("compass", item_compass), ("waypoint_marker", item_marker), ("recall_map", item_recall_map), ("explorer_journal", item_journal)]:
        fn().save(os.path.join(out, f"{name}.png"))
    print("item textures written")

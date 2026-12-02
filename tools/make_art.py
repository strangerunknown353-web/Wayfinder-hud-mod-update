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

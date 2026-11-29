"""Génère l'icône de Parolier (plume + note de musique) en PNG.

Usage : python3 tools/make_icon.py
Produit app/res/mipmap-*/ic_launcher*.png et l'icône adaptative (Android 8+).
"""
import math
import os

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "app", "res")

BG_TOP = (52, 38, 74)
BG_BOTTOM = (21, 19, 26)
AMBER = (242, 179, 92)
AMBER_LIGHT = (255, 214, 150)
CREAM = (250, 240, 225)


def bezier(p0, p1, p2, p3, n=60):
    pts = []
    for i in range(n + 1):
        t = i / n
        a = (1 - t) ** 3
        b = 3 * (1 - t) ** 2 * t
        c = 3 * (1 - t) * t ** 2
        d = t ** 3
        pts.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
                    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return pts


def draw_glyph(size, scale=1.0):
    """Dessine la plume et la note sur un calque transparent de `size` px."""
    S = size * 4  # suréchantillonnage pour un rendu lisse
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = S / 2, S / 2
    k = S / 100.0 * scale

    def P(x, y):
        return (cx + (x - 50) * k, cy + (y - 50) * k)

    # Plume : deux courbes qui se rejoignent à la pointe (en bas à gauche).
    left = bezier(P(28, 80), P(26, 50), P(48, 24), P(78, 14))
    right = bezier(P(78, 14), P(74, 42), P(56, 66), P(28, 80))
    d.polygon(left + right[1:], fill=CREAM)
    # Rachis (tige centrale)
    spine = bezier(P(25, 85), P(40, 62), P(56, 40), P(76, 17), 40)
    d.line(spine, fill=AMBER, width=int(2.4 * k), joint="curve")
    # Barbes : petites encoches
    for t, ln in ((0.35, 9), (0.5, 8), (0.65, 7)):
        i = int(t * (len(spine) - 1))
        x, y = spine[i]
        d.line([(x, y), (x + ln * k * 0.55, y + ln * k * 0.35)], fill=AMBER, width=int(1.6 * k))
    # Pointe
    d.polygon([P(22, 90), P(29, 78), P(31, 83)], fill=AMBER)

    # Note de musique (croche) en haut à gauche
    hx, hy = P(30, 40)
    r = 7.5 * k
    d.ellipse([hx - r * 1.25, hy - r, hx + r * 1.25, hy + r], fill=AMBER)
    sx = hx + r * 1.05
    d.line([(sx, hy), (sx, hy - 26 * k)], fill=AMBER, width=int(3.2 * k))
    flag = bezier((sx, hy - 26 * k), (sx + 10 * k, hy - 22 * k), (sx + 12 * k, hy - 14 * k), (sx + 6 * k, hy - 8 * k), 30)
    d.line(flag, fill=AMBER, width=int(3.2 * k), joint="curve")

    return img.resize((size, size), Image.LANCZOS)


def background(size, rounded=True):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    grad = Image.new("RGBA", (size, size))
    gd = ImageDraw.Draw(grad)
    for y in range(size):
        t = y / max(1, size - 1)
        col = tuple(int(BG_TOP[i] * (1 - t) + BG_BOTTOM[i] * t) for i in range(3)) + (255,)
        gd.line([(0, y), (size, y)], fill=col)
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    if rounded:
        md.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
    else:
        md.rectangle([0, 0, size, size], fill=255)
    img.paste(grad, (0, 0), mask)
    return img


def save(img, folder, name):
    path = os.path.join(RES, folder)
    os.makedirs(path, exist_ok=True)
    img.save(os.path.join(path, name), optimize=True)


def main():
    # Icône classique (Android 6 et 7)
    for folder, px in (("mipmap-mdpi", 48), ("mipmap-hdpi", 72), ("mipmap-xhdpi", 96),
                       ("mipmap-xxhdpi", 144), ("mipmap-xxxhdpi", 192)):
        bg = background(px)
        glyph = draw_glyph(px, 0.82)
        bg.alpha_composite(glyph)
        save(bg, folder, "ic_launcher.png")
        # Icône adaptative : premier plan (108dp, zone sûre 66dp) et fond
        fpx = int(px * 108 / 48)
        save(draw_glyph(fpx, 0.82 * 66 / 108 * 1.3), folder, "ic_launcher_fg.png")
        save(background(fpx, rounded=False), folder, "ic_launcher_bg.png")

    anydpi = os.path.join(RES, "mipmap-anydpi-v26")
    os.makedirs(anydpi, exist_ok=True)
    with open(os.path.join(anydpi, "ic_launcher.xml"), "w") as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n'
                '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                '    <background android:drawable="@mipmap/ic_launcher_bg" />\n'
                '    <foreground android:drawable="@mipmap/ic_launcher_fg" />\n'
                '</adaptive-icon>\n')

    # Aperçu pour la doc
    preview = background(512)
    preview.alpha_composite(draw_glyph(512, 0.82))
    os.makedirs(os.path.join(ROOT, "docs"), exist_ok=True)
    preview.save(os.path.join(ROOT, "docs", "icon.png"), optimize=True)


if __name__ == "__main__":
    main()

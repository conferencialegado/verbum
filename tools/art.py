"""Pinta capas originais para os devocionais do Verbum (paisagens estilizadas)."""
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from scipy.ndimage import gaussian_filter
import sys, os

W, H = 1600, 900
rng = np.random.default_rng(7)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def lerp(a, b, t):
    return a + (b - a) * t


def grad(stops):
    """Céu: lista de (pos 0..1, (r,g,b))."""
    t = yy / H
    img = np.zeros((H, W, 3), np.float32)
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        m = (t >= p0) & (t <= p1)
        k = ((t - p0) / max(p1 - p0, 1e-6))[m]
        for ch in range(3):
            img[..., ch][m] = lerp(c0[ch], c1[ch], k)
    return img


def glow(img, cx, cy, r, color, strength=1.0):
    d = np.sqrt((xx - cx) ** 2 + ((yy - cy) * 1.15) ** 2)
    g = np.exp(-(d / r) ** 2) * strength
    for ch in range(3):
        img[..., ch] = img[..., ch] + (color[ch] - img[..., ch]) * np.clip(g, 0, 1)
    return img


def disc(img, cx, cy, r, color):
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    a = np.clip((r - d) / 2.5, 0, 1)
    for ch in range(3):
        img[..., ch] = img[..., ch] * (1 - a) + color[ch] * a
    return img


def ridge(base, amp, rough, seed, smooth=40):
    r = np.random.default_rng(seed)
    n = gaussian_filter(r.normal(size=W + 600), smooth * 2.2)
    n = n / (n.std() + 1e-9) * amp * 1.6
    n2 = gaussian_filter(r.normal(size=W + 600), max(3, smooth / 4))
    n2 = n2 / (n2.std() + 1e-9) * rough * 1.3
    return base + n[300:300 + W] + n2[300:300 + W]


def layer(img, line, color, haze=None, hazeamt=0.0):
    mask = yy >= line[None, :]
    a = mask.astype(np.float32)
    a = gaussian_filter(a, 0.8)
    col = np.array(color, np.float32)
    if haze is not None:
        # leve gradiente vertical dentro da montanha
        depth = np.clip((yy - line[None, :]) / 260, 0, 1)
        for ch in range(3):
            c = lerp(haze[ch], col[ch], depth * (1 - hazeamt) + hazeamt)
            img[..., ch] = img[..., ch] * (1 - a) + c * a
    else:
        for ch in range(3):
            img[..., ch] = img[..., ch] * (1 - a) + col[ch] * a
    return img


def rays(img, cx, cy, color, n=14, strength=0.18, seed=1):
    r = np.random.default_rng(seed)
    ang = np.arctan2(yy - cy, xx - cx)
    acc = np.zeros((H, W), np.float32)
    for _ in range(n):
        a0 = r.uniform(-np.pi, np.pi)
        w = r.uniform(0.02, 0.07)
        acc += np.exp(-((np.angle(np.exp(1j * (ang - a0)))) / w) ** 2) * r.uniform(0.4, 1)
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    acc *= np.exp(-d / 900) * strength
    for ch in range(3):
        img[..., ch] = img[..., ch] + (color[ch] - img[..., ch]) * np.clip(acc, 0, 0.6)
    return img


def stars(img, count=900, seed=3, maxy=0.7):
    r = np.random.default_rng(seed)
    for _ in range(count):
        x, y = r.integers(0, W), r.integers(0, int(H * maxy))
        b = r.uniform(0.3, 1) ** 2
        s = 1 if r.random() < 0.9 else 2
        img[y:y + s, x:x + s] = img[y:y + s, x:x + s] * (1 - b) + 255 * b
    return img


def water(img, top, tint, seed=5):
    """Reflexo: espelha o céu acima da linha d'água com ondulação."""
    top = int(top)
    h = H - top
    src = img[max(0, top - h):top][::-1].copy()
    if src.shape[0] < h:
        src = np.concatenate([src, np.repeat(src[-1:], h - src.shape[0], 0)], 0)
    r = np.random.default_rng(seed)
    wav = gaussian_filter(r.normal(size=(h, W)), (1.2, 25)) * 60
    out = np.zeros_like(src)
    cols = np.arange(W)
    for i in range(h):
        sh = np.clip((cols + wav[i] * (0.3 + i / h)).astype(int), 0, W - 1)
        out[i] = src[i, sh]
    out = out * 0.72 + np.array(tint, np.float32) * 0.28
    img[top:] = out
    # brilho de linhas horizontais
    lines = (gaussian_filter(r.normal(size=(h, W)), (0.6, 60)) > 0.025).astype(np.float32) * 0.08
    img[top:] = img[top:] + lines[..., None] * 255
    return img


def cross(img, cx, base, h, color=(12, 10, 18)):
    pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(pil)
    w = h * 0.075
    d.rectangle([cx - w / 2, base - h, cx + w / 2, base + 4], fill=color)
    d.rectangle([cx - h * 0.3, base - h * 0.76, cx + h * 0.3, base - h * 0.76 + w], fill=color)
    return np.asarray(pil).astype(np.float32)


def tree(img, x, base, s, color, seed):
    pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(pil)
    r = np.random.default_rng(seed)
    d.polygon([(x - s * 0.06, base), (x + s * 0.06, base), (x + s * 0.03, base - s * 0.55), (x - s * 0.03, base - s * 0.55)], fill=color)
    # galhos
    for k in range(5):
        ang = -np.pi / 2 + r.uniform(-0.9, 0.9)
        L = s * r.uniform(0.22, 0.36)
        x0, y0 = x, base - s * r.uniform(0.4, 0.55)
        d.line([(x0, y0), (x0 + np.cos(ang) * L, y0 + np.sin(ang) * L)], fill=color, width=max(2, int(s * 0.025)))
    for _ in range(420):
        a, rad = r.uniform(0, 2 * np.pi), np.sqrt(r.uniform(0, 1))
        ox, oy = np.cos(a) * rad * s * 0.42, np.sin(a) * rad * s * 0.24
        rr = s * r.uniform(0.018, 0.045)
        oy -= s * 0.74
        d.ellipse([x + ox - rr, base + oy - rr * 0.8, x + ox + rr, base + oy + rr * 0.8], fill=color)
    return np.asarray(pil).astype(np.float32)


def wheat(img, top, color, seed):
    pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(pil)
    r = np.random.default_rng(seed)
    for _ in range(1400):
        x = r.uniform(0, W)
        y0 = r.uniform(top, H + 40)
        hgt = r.uniform(30, 90) * (0.4 + (y0 - top) / (H - top))
        lean = r.normal(0, 8)
        c = tuple(int(np.clip(v * r.uniform(0.7, 1.15), 0, 255)) for v in color)
        d.line([(x, y0), (x + lean, y0 - hgt)], fill=c, width=2)
        d.ellipse([x + lean - 3, y0 - hgt - 10, x + lean + 3, y0 - hgt + 4], fill=c)
    return np.asarray(pil).astype(np.float32)


def finish(img, name, vignette=0.45):
    d = np.sqrt(((xx - W / 2) / W) ** 2 + ((yy - H / 2) / H) ** 2)
    v = 1 - np.clip(d * 1.25, 0, 1) ** 2 * vignette
    img = img * v[..., None]
    img = img + rng.normal(0, 3.2, img.shape)  # grão
    pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.SMOOTH)
    pil.save(name, 'JPEG', quality=80, optimize=True, progressive=True)
    print(name, os.path.getsize(name) // 1024, 'KB')


OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

# 1. Amanhecer nos montes
img = grad([(0, (34, 42, 86)), (0.45, (196, 110, 92)), (0.62, (250, 190, 120)), (1, (250, 210, 150))])
img = glow(img, 1050, 520, 420, (255, 226, 170), 0.9)
img = disc(img, 1050, 545, 46, (255, 244, 214))
img = rays(img, 1050, 545, (255, 230, 180), seed=2, strength=0.22)
img = layer(img, ridge(470, 22, 6, 11), (150, 96, 110), (190, 130, 120), 0.2)
img = layer(img, ridge(560, 26, 8, 12), (96, 62, 88), (140, 90, 100), 0.1)
img = layer(img, ridge(660, 30, 10, 13), (52, 36, 62))
img = layer(img, ridge(770, 24, 12, 14), (24, 18, 34))
finish(img, f'{OUT}/amanhecer.jpg')

# 2. Cruz no monte ao pôr do sol
img = grad([(0, (40, 18, 70)), (0.4, (150, 50, 80)), (0.62, (240, 120, 60)), (1, (255, 180, 90))])
img = glow(img, 800, 600, 520, (255, 200, 120), 0.85)
img = rays(img, 800, 600, (255, 215, 150), n=18, seed=4, strength=0.3)
img = layer(img, ridge(640, 18, 5, 21), (120, 50, 70), (180, 80, 80), 0.3)
hill = 700 - 120 * np.exp(-((np.arange(W) - 800) / 380.0) ** 2)
img = layer(img, hill, (22, 12, 28))
img = cross(img, 800, 585, 230, (22, 12, 28))
finish(img, f'{OUT}/cruz.jpg')

# 3. Noite estrelada no deserto
img = grad([(0, (6, 8, 26)), (0.5, (20, 30, 70)), (0.78, (60, 60, 110)), (1, (90, 70, 110))])
img = stars(img, 1400, 9)
img = glow(img, 420, 190, 160, (210, 220, 255), 0.35)
img = disc(img, 420, 190, 34, (240, 240, 230))
img = layer(img, ridge(660, 16, 4, 31, 70), (34, 30, 58), (60, 52, 90), 0.2)
img = layer(img, ridge(760, 20, 5, 32, 70), (14, 12, 26))
finish(img, f'{OUT}/estrelas.jpg')

# 4. Lago ao amanhecer (águas tranquilas)
img = grad([(0, (60, 90, 140)), (0.4, (170, 170, 190)), (0.55, (250, 205, 160)), (1, (250, 205, 160))])
img = glow(img, 560, 470, 360, (255, 236, 200), 0.85)
img = disc(img, 560, 470, 36, (255, 250, 230))
img = layer(img, ridge(430, 30, 6, 41), (110, 120, 150), (150, 150, 170), 0.3)
img = layer(img, ridge(470, 16, 6, 42, 25), (62, 70, 96))
img = water(img, 500, (40, 60, 90), 43)
finish(img, f'{OUT}/lago.jpg')

# 5. Campo de trigo (colheita)
img = grad([(0, (70, 120, 170)), (0.45, (240, 200, 140)), (0.6, (255, 220, 160)), (1, (200, 150, 70))])
img = glow(img, 1200, 430, 380, (255, 240, 200), 0.9)
img = disc(img, 1200, 440, 40, (255, 250, 230))
img = layer(img, ridge(500, 10, 3, 51, 60), (170, 130, 90), (200, 160, 110), 0.4)
img = layer(img, np.full(W, 540.0), (196, 140, 60))
img = wheat(img, 520, (214, 160, 70), 52)
img = tree(img, 300, 545, 240, (90, 70, 50), 53)
finish(img, f'{OUT}/trigo.jpg')

# 6. Oliveira solitária (oração)
img = grad([(0, (30, 44, 70)), (0.5, (110, 120, 140)), (0.72, (220, 180, 150)), (1, (180, 150, 130))])
img = glow(img, 1150, 600, 420, (250, 210, 170), 0.7)
img = layer(img, ridge(660, 14, 4, 61, 60), (88, 84, 100), (130, 120, 130), 0.3)
img = layer(img, ridge(740, 12, 4, 62, 60), (30, 28, 36))
img = tree(img, 560, 745, 420, (30, 28, 36), 63)
finish(img, f'{OUT}/oliveira.jpg')

# 7. Mar e luz (esperança)
img = grad([(0, (14, 40, 80)), (0.4, (40, 100, 150)), (0.56, (180, 210, 220)), (1, (180, 210, 220))])
img = glow(img, 800, 470, 480, (240, 248, 255), 0.8)
img = rays(img, 800, 380, (240, 248, 255), n=12, seed=71, strength=0.25)
img = water(img, 520, (10, 50, 90), 72)
finish(img, f'{OUT}/mar.jpg')

# 8. Caminho entre colinas
img = grad([(0, (90, 140, 190)), (0.5, (210, 220, 220)), (1, (230, 220, 200))])
img = glow(img, 800, 380, 400, (255, 250, 235), 0.7)
img = layer(img, ridge(440, 20, 5, 81), (120, 150, 140), (170, 190, 180), 0.3)
img = layer(img, ridge(540, 26, 6, 82), (70, 110, 90), (110, 140, 120), 0.2)
img = layer(img, ridge(640, 20, 6, 83), (40, 74, 60))
pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
dr = ImageDraw.Draw(pil)
pts_l, pts_r = [], []
for i in range(60):
    t = i / 59
    y = 640 + t * 260
    cx = 800 + np.sin(t * 2.6) * 140 * (1 - t * 0.3)
    w = 8 + t ** 1.6 * 420
    pts_l.append((cx - w, y)); pts_r.append((cx + w, y))
dr.polygon(pts_l + pts_r[::-1], fill=(222, 204, 168))
img = np.asarray(pil).astype(np.float32)
img = layer(img, ridge(860, 14, 6, 84, 20), (30, 50, 40))
finish(img, f'{OUT}/caminho.jpg')

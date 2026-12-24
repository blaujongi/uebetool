"""Rendert die Teststücke mit Verovio und erzeugt daraus fotoähnliche Seiten (Perspektive, Schatten, Rauschen).
Aufruf: python make-test-photos.py <ordner mit .musicxml>"""
import sys, glob, io, os
import verovio, cairosvg, cv2, numpy as np
rng = np.random.default_rng(1)
for f in sorted(glob.glob(sys.argv[1] + '/*.musicxml')):
    if '_photo' in f or '_clean' in f: continue
    tk = verovio.toolkit()
    tk.setOptions({'pageWidth': 2100, 'pageHeight': 2970, 'scale': 60, 'adjustPageHeight': False, 'breaks': 'auto', 'footer': 'none', 'spacingSystem': 12})
    tk.loadFile(f); svg = tk.renderToSVG(1)
    png = cairosvg.svg2png(bytestring=svg.encode(), output_width=1650, background_color='white')
    im = cv2.imdecode(np.frombuffer(png, np.uint8), 1)
    cv2.imwrite(f.replace('.musicxml', '_clean.png'), im)
    h, w = im.shape[:2]
    bg = np.full((h + 260, w + 260, 3), (70, 95, 120), np.uint8); bg[130:130 + h, 130:130 + w] = im
    H, W = bg.shape[:2]
    src = np.float32([[0, 0], [W, 0], [W, H], [0, H]]); dst = np.float32([[45, 25], [W - 20, 70], [W - 60, H - 30], [15, H - 75]])
    ph = cv2.warpPerspective(bg, cv2.getPerspectiveTransform(src, dst), (W, H), borderValue=(60, 80, 100))
    shade = np.linspace(1.0, 0.62, W, dtype=np.float32)[None, :, None] * np.linspace(1, .85, H, dtype=np.float32)[:, None, None]
    ph = np.clip(ph * shade * np.array([.88, .96, 1.0]) + rng.normal(0, 5, ph.shape), 0, 255).astype(np.uint8)
    ph = cv2.GaussianBlur(ph, (0, 0), 0.9)
    cv2.imwrite(f.replace('.musicxml', '_photo.jpg'), ph, [cv2.IMWRITE_JPEG_QUALITY, 82])

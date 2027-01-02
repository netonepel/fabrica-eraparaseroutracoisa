import sys, wave, math, random, subprocess, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
BASE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE); sys.path.insert(0, os.path.join(BASE, "roteiros"))
import importlib
_R = importlib.import_module(os.environ.get('ROTEIRO', 'roteiro'))
FALAS, HANDLE = _R.FALAS, _R.HANDLE
AUD = os.environ.get('AUD', 'aud')
CTA1, CTA2 = getattr(_R, 'CTA', ('QUAL OUTRO PRODUTO', 'NASCEU PRA OUTRA COISA?'))

W, H, FPS = 1080, 1920, 30
GAP = 0.05
SEG0 = 1e9
IMPACTO = os.environ.get('IMPACTO', '1') == '1'  # 1o segundo: soco de câmera + batida grave em vez do flash branco
BG = (17, 20, 38); AMA = (255, 205, 40); VERM = (235, 52, 52); BRANCO = (255, 255, 255)
CORES = [(255, 90, 95), (255, 190, 40), (70, 200, 120), (60, 150, 255), (190, 110, 255)]
POP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fontes", "Poppins-Bold.ttf")
MONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fontes", "Montserrat-Italic[wght].ttf")

def fonte(path, size, var=None):
    f = ImageFont.truetype(path, size)
    if var:
        try: f.set_variation_by_name(var)
        except Exception: pass
    return f

def ctext(d, cx, y, txt, f, fill, stroke=0, sc=(0, 0, 0)):
    w = d.textlength(txt, font=f)
    d.text((cx - w / 2, y), txt, font=f, fill=fill, stroke_width=stroke, stroke_fill=sc)

def base(cor=BG, grad=None):
    im = Image.new("RGB", (W, H), cor)
    if grad:
        a = np.linspace(0, 1, H)[:, None, None]
        arr = (np.array(cor)[None, None] * (1 - a) + np.array(grad)[None, None] * a).astype(np.uint8)
        im = Image.fromarray(np.repeat(arr, W, axis=1))
    return im

def blob(d, cx, cy, r, cor, seed):
    rnd = random.Random(seed)
    pts = []
    for k in range(24):
        ang = k / 24 * 2 * math.pi
        rr = r * (0.82 + 0.3 * rnd.random())
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    d.polygon(pts, fill=cor)
    d.ellipse((cx - r * .45, cy - r * .55, cx - r * .15, cy - r * .3), fill=tuple(min(255, c + 60) for c in cor))

def cartela(im, txt, y=760, size=190):
    d = ImageDraw.Draw(im)
    f = fonte(MONT, size, "Black Italic")
    tw = d.textlength(txt, font=f); bb = d.textbbox((0, 0), txt, font=f)
    th = bb[3] - bb[1]
    pad = 50
    x0 = (W - tw) / 2 - pad
    d.rectangle((x0, y, x0 + tw + 2 * pad, y + th + 2 * pad - 10), fill=BRANCO)
    d.text((x0 + pad, y + pad - bb[1] - 5), txt, font=f, fill=(15, 15, 15))

def sub(im, txt, y, size=64, cor=BRANCO):
    d = ImageDraw.Draw(im); ctext(d, W / 2, y, txt, fonte(POP, size), cor, 6)

def fit(d, cx, y, txt, size, cor, var="Black Italic", maxw=980, stroke=6):
    f = fonte(MONT, size, var)
    while d.textlength(txt, font=f) > maxw and size > 30:
        size -= 4; f = fonte(MONT, size, var)
    ctext(d, cx, y, txt, f, cor, stroke)
    return size

# ---------- cenas (imagem estática; animação via t em [0,1]) ----------
def c_hook(t):
    im = base((40, 20, 70), (17, 20, 38)); d = ImageDraw.Draw(im)
    for i in range(9):
        blob(d, 140 + (i % 3) * 400, 1000 + (i // 3) * 260 + 30 * math.sin(t * 6 + i), 120, CORES[i % 5], i)
    f = fonte(MONT, 96, "Black Italic")
    lines = ["ESSE BRINQUEDO", "NASCEU PRA", "LIMPAR PAREDE"]
    for k, l in enumerate(lines):
        ctext(d, W / 2, 330 + k * 125, l, f, AMA if k == 2 else BRANCO, 8)
    return im

def c_ano(ano, cidade):
    def f(t):
        im = base((10, 12, 30), (40, 30, 60)); d = ImageDraw.Draw(im)
        rnd = random.Random(3)
        for i in range(14):
            x = i * 80; h = rnd.randint(250, 700)
            d.rectangle((x, 1650 - h, x + 70, 1650), fill=(28, 30, 55))
            for j in range(0, h - 40, 60):
                for k in (12, 42):
                    if rnd.random() > .5: d.rectangle((x + k, 1650 - h + 30 + j, x + k + 16, 1650 - h + 52 + j), fill=(255, 210, 120))
        d.rectangle((0, 1650, W, H), fill=(12, 12, 25))
        cartela(im, ano, 620, 230)
        if cidade: sub(im, cidade, 1000, 56, AMA)
        return im
    return f

def c_fabrica(t):
    im = base((60, 55, 70), (25, 25, 35)); d = ImageDraw.Draw(im)
    d.rectangle((140, 900, 940, 1500), fill=(110, 70, 55))
    for x in (220, 380): d.rectangle((x, 600, x + 90, 900), fill=(90, 60, 50))
    for k in range(6):
        r = 40 + k * 22 + 20 * t
        for x in (265, 425):
            d.ellipse((x - r, 560 - k * 90 - 60 * t - r, x + r, 560 - k * 90 - 60 * t + r), fill=(120, 120, 130))
    for i in range(3):
        for j in range(2): d.rectangle((210 + i * 250, 1000 + j * 200, 330 + i * 250, 1110 + j * 200), fill=(60, 40, 35))
    d.rectangle((300, 820, 780, 900), fill=(240, 230, 210))
    ctext(d, 540, 828, "KUTOL", fonte(MONT, 58, "Black Italic"), (60, 40, 35))
    s = Image.new("RGBA", (980, 230), (0, 0, 0, 0)); sd = ImageDraw.Draw(s)
    sd.rectangle((10, 10, 970, 220), outline=VERM, width=14)
    ctext(sd, 490, 45, "QUASE FALINDO", fonte(MONT, 100, "Black Italic"), VERM)
    s = s.rotate(12, expand=True)
    if t > .35: im.paste(s, (20, 1020), s)
    return im

def c_caixas(t):
    im = base((30, 40, 60), (15, 20, 35)); d = ImageDraw.Draw(im)
    n = int(6 + 30 * min(1, t * 1.5))
    for k in range(n):
        col, row = k % 6, k // 6
        x = 80 + col * 160; y = 1650 - (row + 1) * 140
        d.rectangle((x, y, x + 150, y + 130), fill=(190, 150, 95), outline=(120, 90, 50), width=5)
        d.line((x + 75, y, x + 75, y + 40), fill=(120, 90, 50), width=5)
    cartela(im, "15.000 CAIXAS", 500, 112)
    return im

def c_interro(t):
    im = base((20, 20, 30)); d = ImageDraw.Draw(im)
    s = 1 + .08 * math.sin(t * 12)
    f = fonte(MONT, int(900 * s), "Black Italic")
    ctext(d, W / 2 + 40, 420 - 200 * (s - 1), "?", f, AMA, 10)
    sub(im, "NUNCA TINHAM FEITO ISSO", 1330, 70, VERM)
    return im

def c_ingred(t):
    im = base((245, 235, 215)); d = ImageDraw.Draw(im)
    d.pieslice((190, 900, 890, 1500), 0, 180, fill=(70, 120, 190))
    d.ellipse((190, 1120, 890, 1260), fill=(230, 215, 185))
    itens = [("FARINHA", (250, 248, 240)), ("ÁGUA", (120, 190, 255)), ("SAL", (255, 255, 255))]
    for k, (nome, cor) in enumerate(itens):
        cx = 220 + k * 320; vis = t * 3 > k
        if not vis: continue
        y = 520
        d.rounded_rectangle((cx - 110, y, cx + 110, y + 260), 30, fill=cor, outline=(40, 40, 40), width=6)
        ctext(d, cx, y + 290, nome, fonte(POP, 54), (40, 40, 40))
        if k < 2: ctext(d, cx + 160, y + 80, "+", fonte(POP, 110), (40, 40, 40))
    return im

def c_parede(t):
    im = base((200, 170, 120)); d = ImageDraw.Draw(im)
    for x in range(0, W, 120):
        for y in range(0, H, 120): d.ellipse((x + 40, y + 40, x + 80, y + 80), fill=(180, 140, 90))
    suj = Image.new("L", (W, H), 0); sd = ImageDraw.Draw(suj)
    rnd = random.Random(5)
    for _ in range(400):
        x, y, r = rnd.randint(0, W), rnd.randint(0, H), rnd.randint(30, 120)
        sd.ellipse((x - r, y - r, x + r, y + r), fill=rnd.randint(120, 200))
    suj = suj.filter(ImageFilter.GaussianBlur(25))
    yb = int(300 + 1200 * t)
    sd2 = ImageDraw.Draw(suj); sd2.rectangle((340, 0, 740, yb), fill=0)
    im = Image.composite(Image.new("RGB", (W, H), (45, 40, 38)), im, suj)
    d = ImageDraw.Draw(im)
    blob(d, 540, yb, 170, (205, 200, 195), 9)
    return im

def c_trofeu(t):
    im = base((20, 30, 60), (10, 10, 25)); d = ImageDraw.Draw(im)
    for k in range(16):
        a = k / 16 * 2 * math.pi + t
        d.polygon([(540, 900), (540 + 900 * math.cos(a), 900 + 900 * math.sin(a)), (540 + 900 * math.cos(a + .15), 900 + 900 * math.sin(a + .15))], fill=(35, 50, 95))
    d.pieslice((330, 600, 750, 1100), 0, 180, fill=AMA); d.rectangle((330, 600, 750, 850), fill=AMA)
    d.rectangle((500, 1100, 580, 1250), fill=AMA); d.rectangle((400, 1250, 680, 1320), fill=(200, 150, 30))
    for x0 in (230, 750): d.arc((x0, 650, x0 + 100, 850), 90 if x0 == 750 else 270, 270 if x0 == 750 else 90, fill=AMA, width=24)
    ctext(d, 540, 700, "Nº1", fonte(MONT, 150, "Black Italic"), (120, 80, 0))
    sub(im, "MAIOR DO MUNDO", 1350, 80, AMA)
    return im

def c_fornalha(t):
    im = base((30, 25, 30)); d = ImageDraw.Draw(im)
    for k, (lab, cx) in enumerate((("CARVÃO", 280), ("GÁS", 800))):
        d.rounded_rectangle((cx - 190, 700, cx + 190, 1250), 30, fill=(70, 70, 80))
        d.rectangle((cx - 120, 900, cx + 120, 1100), fill=(20, 20, 20))
        if k == 0:
            for j in range(5): d.ellipse((cx - 100 + j * 40, 1030, cx - 40 + j * 40, 1090), fill=(40, 40, 40))
        else:
            for j in range(5):
                h = 60 + 30 * math.sin(t * 20 + j)
                d.polygon([(cx - 100 + j * 45, 1090), (cx - 80 + j * 45, 1090 - h), (cx - 60 + j * 45, 1090)], fill=(80, 160, 255))
        ctext(d, cx, 1300, lab, fonte(POP, 64), BRANCO, 5)
    d.rectangle((490, 960, 560, 990), fill=AMA); d.polygon([(560, 935), (610, 975), (560, 1015)], fill=AMA)
    if t > .5:
        d.line((90, 620, 470, 1400), fill=VERM, width=24); d.line((470, 620, 90, 1400), fill=VERM, width=24)
    return im

def c_grafico(t):
    im = base((15, 5, 8)); d = ImageDraw.Draw(im)
    for x in range(0, W, 90): d.line((x, 0, x, H), fill=(60, 15, 20), width=2)
    for y in range(0, H, 90): d.line((0, y, W, y), fill=(60, 15, 20), width=2)
    pts = [(80, 600), (250, 680), (380, 640), (520, 900), (650, 860), (800, 1250), (1000, 1550)]
    n = max(2, int(len(pts) * min(1, t * 1.4)) + 1)
    p = pts[:min(n, len(pts))]
    d.line(p, fill=VERM, width=22, joint="curve")
    ex, ey = p[-1]
    d.polygon([(ex + 30, ey + 30), (ex - 50, ey + 20), (ex + 20, ey - 50)], fill=VERM)
    cartela(im, "-", 300, 1) if False else None
    sub(im, "VENDAS", 400, 90, VERM)
    return im

def c_afund(t):
    im = base((12, 25, 50), (2, 5, 15)); d = ImageDraw.Draw(im)
    y = 700 + 500 * t
    d.rectangle((340, y, 740, y + 300), fill=(110, 70, 55))
    d.rectangle((400, y - 180, 470, y), fill=(90, 60, 50))
    agua = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ad = ImageDraw.Draw(agua)
    ad.rectangle((0, 1100, W, H), fill=(20, 60, 120, 200))
    for x in range(0, W, 120): ad.arc((x, 1070 + 10 * math.sin(t * 10 + x), x + 120, 1130), 180, 360, fill=(80, 140, 220, 255), width=8)
    im.paste(agua, (0, 0), agua)
    sub(im, "1949: O FILHO ASSUME", 420, 74, AMA)
    return im

def c_lousa(t):
    im = base((120, 85, 55)); d = ImageDraw.Draw(im)
    d.rectangle((90, 350, 990, 1000), fill=(40, 70, 55), outline=(150, 110, 70), width=30)
    f = fonte(POP, 66)
    msg = ["Kay Zufall", "professora de", "jardim de infância"]
    nch = int(sum(len(m) for m in msg) * min(1, t * 2))
    for k, m in enumerate(msg):
        tt = m[:max(0, nch)]; nch -= len(m)
        ctext(d, 540, 470 + k * 120, tt, f, (235, 235, 225))
    d.rectangle((150, 1070, 930, 1420), fill=(240, 240, 235))
    ctext(d, 540, 1100, "JORNAL", fonte(MONT, 80, "Black Italic"), (30, 30, 30))
    for k in range(5): d.rectangle((200, 1220 + k * 40, 880 - (k % 2) * 200, 1238 + k * 40), fill=(160, 160, 160))
    return im

def c_arvore(t):
    im = base((15, 40, 30), (5, 15, 10)); d = ImageDraw.Draw(im)
    for k in range(4):
        w = 180 + k * 110; y = 450 + k * 230
        d.polygon([(540, y), (540 - w, y + 330), (540 + w, y + 330)], fill=(30, 120, 60))
    d.rectangle((490, 1380, 590, 1500), fill=(110, 70, 40))
    rnd = random.Random(2)
    for i in range(int(18 * min(1, t * 1.6))):
        k = rnd.randint(0, 3); y = 600 + k * 230 + rnd.randint(0, 150); w = (180 + k * 110) * (y - 450 - k * 230) / 330
        x = 540 + rnd.uniform(-w * .8, w * .8)
        blob(d, x, y, 36, CORES[i % 5], i)
    blob(d, 540, 450, 60, AMA, 1)
    return im

def c_formas(t):
    im = base((255, 245, 225)); d = ImageDraw.Draw(im)
    for i in range(12):
        x = 160 + (i % 3) * 380; y = 450 + (i // 3) * 330 + 20 * math.sin(t * 8 + i)
        c = CORES[i % 5]; k = i % 3
        if k == 0: blob(d, x, y, 120, c, i)
        elif k == 1:
            pts = [(x + 130 * math.cos(a * math.pi / 5 - math.pi / 2) * (1 if a % 2 == 0 else .45), y + 130 * math.sin(a * math.pi / 5 - math.pi / 2) * (1 if a % 2 == 0 else .45)) for a in range(10)]
            d.polygon(pts, fill=c)
        else:
            d.ellipse((x - 110, y - 90, x, y + 10), fill=c); d.ellipse((x - 10, y - 90, x + 100, y + 10), fill=c)
            d.polygon([(x - 108, y - 25), (x + 98, y - 25), (x - 5, y + 110)], fill=c)
    return im

def c_nome(t):
    im = base((60, 30, 120), (20, 10, 50)); d = ImageDraw.Draw(im)
    for i in range(6): blob(d, 120 + i * 170, 1500 + 40 * math.sin(t * 6 + i), 110, CORES[i % 5], i + 20)
    sub(im, "O NOME:", 560, 80, AMA)
    s = .85 + .15 * min(1, t * 4)
    cartela(im, "PLAY-DOH", 720, int(150 * s))
    return im

def c_bi(t):
    im = base((10, 40, 25), (5, 15, 10)); d = ImageDraw.Draw(im)
    rnd = random.Random(8)
    for i in range(int(40 * min(1, t * 1.3))):
        x, y = rnd.randint(40, 940), rnd.randint(1000, 1400)
        c = CORES[i % 5]
        d.rounded_rectangle((x, y, x + 110, y + 130), 14, fill=c); d.rectangle((x - 6, y - 12, x + 116, y + 14), fill=(250, 250, 250))
    cartela(im, "+3 BILHÕES", 520, 150)
    sub(im, "DE POTES VENDIDOS", 790, 70, BRANCO)
    return im

def c_duas(t):
    im = base((25, 20, 45)); d = ImageDraw.Draw(im)
    f = fonte(MONT, 92, "Black Italic")
    for k, l in enumerate(["QUASE AFUNDOU", "A EMPRESA."]): ctext(d, 540, 420 + k * 115, l, f, BRANCO, 6)
    if t > .45:
        for k, l in enumerate(["SALVOU ELA", "DUAS VEZES."]): ctext(d, 540, 900 + k * 115, l, f, AMA, 6)
    return im

def c_cta(t):
    im = base((40, 12, 80), (14, 8, 30)); d = ImageDraw.Draw(im)
    sz = int(360 * (0.7 + 0.3 * min(1, t * 4))); L = logo(sz)
    im.paste(L, (540 - sz // 2, 160 + (360 - sz) // 2), L)
    fit(d, 540, 590, CTA1, 78, BRANCO)
    fit(d, 540, 695, CTA2, 70, AMA)
    d.rounded_rectangle((110, 1000, 970, 1120), 60, fill=BRANCO, outline=(255, 60, 90), width=8)
    d.ellipse((160, 1030, 210, 1080), outline=(30, 30, 30), width=8); d.line((203, 1073, 228, 1098), fill=(30, 30, 30), width=8)
    nch = int(len(HANDLE) * min(1, t * 2.2))
    d.text((260, 1025), HANDLE[:nch], font=fonte(POP, 56), fill=(30, 30, 30))
    sub(im, "SEGUE O CANAL", 1250, 70, BRANCO)
    return im

CENAS = {"hook": c_hook, "ano1933": c_ano("1933", "CINCINNATI, EUA"), "fabrica": c_fabrica, "caixas": c_caixas,
         "interrogacao": c_interro, "ingredientes": c_ingred, "parede": c_parede, "trofeu": c_trofeu,
         "fornalha": c_fornalha, "grafico": c_grafico, "afundando": c_afund, "lousa": c_lousa, "arvore": c_arvore,
         "formas": c_formas, "nome": c_nome, "ano1956": c_ano("1956", "CHEGA ÀS LOJAS"), "bilhoes": c_bi,
         "duasvezes": c_duas, "cta": c_cta}

from cenas2 import registrar
registrar(globals())

def cena_de(spec):
    if spec in CENAS: return CENAS[spec]
    tipo, *args = spec.split('|')
    return GEN[tipo](*args)

# ---------- legenda ----------
FCAP = fonte(POP, 70)
def legenda(im, palavras, ativa, pop):
    d = ImageDraw.Draw(im)
    linhas = []; cur = []
    for i, w in enumerate(palavras):
        tst = " ".join(x for _, x in cur + [(i, w)])
        if d.textlength(tst, font=FCAP) > 920 and cur: linhas.append(cur); cur = [(i, w)]
        else: cur.append((i, w))
    linhas.append(cur)
    y = 1540 - 45 * (len(linhas) - 1)
    fa = fonte(POP, int(70 * pop)); esp = d.textlength(" ", font=FCAP) * 1.2
    for ln in linhas:
        ws = [(i, w, fa if i == ativa else FCAP) for i, w in ln]
        tot = sum(d.textlength(w, font=f) for _, w, f in ws) + esp * (len(ws) - 1); x = W / 2 - tot / 2
        for i, w, f in ws:
            dy = -(f.size - 70) / 2
            d.text((x, y + dy), w, font=f, fill=AMA if i == ativa else BRANCO, stroke_width=8, stroke_fill=(0, 0, 0))
            x += d.textlength(w, font=f) + esp
        y += 92

def chunks(txt, n=3):
    w = txt.split(); return [w[i:i + n] for i in range(0, len(w), n)]

_LOGO = {}
def logo(sz):
    if sz not in _LOGO:
        L = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "logo.png")).convert("RGBA").resize((sz, sz), Image.LANCZOS)
        m = Image.new("L", (sz, sz), 0); ImageDraw.Draw(m).ellipse((0, 0, sz - 1, sz - 1), fill=255)
        a = Image.composite(L.getchannel("A"), m, m); L.putalpha(a); _LOGO[sz] = L
    return _LOGO[sz]

def botao_seguir(im, tl):
    """Pílula '+ SEGUIR pra mais' que entra, pulsa e sai (tl de 0 a 1 dentro da janela)."""
    d = ImageDraw.Draw(im)
    entra = min(1, tl * 5); sai = min(1, (1 - tl) * 5); a = min(entra, sai)
    if a <= 0: return
    pul = 1 + .05 * math.sin(tl * 40)
    w, h = int(560 * pul), int(118 * pul); x = W // 2 - w // 2; y = int(140 - (1 - a) * 200)
    d.rounded_rectangle((x, y, x + w, y + h), h // 2, fill=(254, 44, 85))
    L = logo(84); im.paste(L, (x + 18, y + (h - 84) // 2), L)
    d.text((x + 120, y + 22), "+ SEGUIR PRA MAIS", font=fonte(POP, int(52 * pul)), fill=(255, 255, 255), stroke_width=3, stroke_fill=(150, 0, 30))

def selo(im):
    d = ImageDraw.Draw(im); f = fonte(POP, 34)
    x = W - d.textlength(HANDLE, font=f) - 40
    d.text((x, 1832), HANDLE, font=f, fill=(255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0))
    L = logo(64); im.paste(L, (int(x - 74), 1822), L)

def dividir(audio_unico):
    """Corta um áudio gravado de uma vez em uma frase por fala, usando as pausas maiores."""
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", audio_unico, "-ac", "1", "-ar", "22050", "/tmp/u.wav"], check=True)
    w = wave.open("/tmp/u.wav"); sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32)
    hop = int(sr * .02); e = np.array([np.sqrt(np.mean(a[i:i + hop] ** 2)) for i in range(0, len(a) - hop, hop)])
    lim = max(200, np.percentile(e, 30) * 1.5); voz = e > lim
    # pausas: sequências de silêncio; escolhe as N-1 mais longas como cortes
    pausas = []; i = 0
    while i < len(voz):
        if not voz[i]:
            j = i
            while j < len(voz) and not voz[j]: j += 1
            if i > 0 and j < len(voz): pausas.append((j - i, i, j))
            i = j
        else: i += 1
    n = len(FALAS); m = len(pausas)
    if m < n - 1: raise SystemExit(f"achei só {m+1} trechos, o roteiro tem {n} frases: deixe pausas de ~1s entre as frases")
    # posição esperada de cada corte, proporcional ao tamanho do texto de cada fala
    tam = np.array([len(f[1]) for f in FALAS], float); esp = np.cumsum(tam)[:-1] / tam.sum() * len(voz)
    pos = np.array([(p[1] + p[2]) / 2 for p in pausas]); ln = np.array([p[0] for p in pausas], float)
    lam = 0.15  # peso da distância (em quadros de 20ms) contra o tamanho da pausa
    NEG = -1e18; dp = np.full((n - 1, m), NEG); bk = np.zeros((n - 1, m), int)
    for j in range(m): dp[0, j] = ln[j] * 3 - lam * abs(pos[j] - esp[0])
    for k in range(1, n - 1):
        best = NEG; bi = -1
        for j in range(m):
            if j - 1 >= 0 and dp[k - 1, j - 1] > best: best = dp[k - 1, j - 1]; bi = j - 1
            if best > NEG: dp[k, j] = best + ln[j] * 3 - lam * abs(pos[j] - esp[k]); bk[k, j] = bi
    j = int(np.argmax(dp[n - 2])); sel = [j]
    for k in range(n - 2, 0, -1): j = bk[k, j]; sel.append(j)
    cortes = [pausas[j] for j in sorted(sel)]
    os.makedirs(AUD, exist_ok=True)
    bounds = [0] + [((c[1] + c[2]) // 2) * hop for c in cortes] + [len(a)]
    for k in range(n):
        seg = a[bounds[k]:bounds[k + 1]]
        ev = np.where(np.abs(seg) > lim)[0]
        if len(ev): seg = seg[max(0, ev[0] - int(.03 * sr)):ev[-1] + int(.08 * sr)]
        with wave.open(f"{AUD}/{k:02d}.wav", "wb") as o: o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr); o.writeframes(seg.astype(np.int16).tobytes())

def trilha(n, sr, bpm=104):
    """Batida própria (sem direito autoral): bumbo, chimbal, baixo e acorde em Lá menor - Fá - Dó - Sol."""
    rnd = np.random.default_rng(7); out = np.zeros(n, np.float32)
    beat = 60 / bpm; tt = lambda d: np.arange(int(d * sr)) / sr
    def add(sig, t0):
        s = int(t0 * sr)
        if s >= n: return
        e = min(n, s + len(sig)); out[s:e] += sig[:e - s]
    kick_t = tt(.35); kick = np.sin(2 * np.pi * (50 + 90 * np.exp(-kick_t * 25)) * kick_t) * np.exp(-kick_t * 9) * 2600
    hat_t = tt(.05); hat = rnd.standard_normal(len(hat_t)) * np.exp(-hat_t * 90) * 500
    hat = hat - np.convolve(hat, np.ones(4) / 4, "same")
    clap_t = tt(.18); clap = rnd.standard_normal(len(clap_t)) * np.exp(-clap_t * 22) * 900
    acordes = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    total = n / sr; b = 0
    while b * beat < total:
        t0 = b * beat; bar = (b // 4) % 4
        add(kick, t0)
        if b % 2 == 1: add(clap, t0)
        add(hat, t0 + beat / 2); add(hat * .6, t0)
        bt = tt(beat * .9); f0 = hz(acordes[bar][0] - 12)
        add(np.sin(2 * np.pi * f0 * bt) * np.exp(-bt * 3) * 1500, t0)
        if b % 4 == 0:
            pt = tt(beat * 4)
            pad = sum(np.sin(2 * np.pi * hz(m) * pt) + .3 * np.sin(2 * np.pi * 2 * hz(m) * pt) for m in acordes[bar])
            add(pad * np.minimum(1, pt * 4) * np.exp(-pt * .4) * 260, t0)
        b += 1
    fade = np.ones(n, np.float32); fl = int(sr * 1.5); fade[-fl:] = np.linspace(1, 0, fl)
    return out * fade * 0.55

def main(out):
    durs = []
    for i in range(len(FALAS)):
        w = wave.open(f"{AUD}/{i:02d}.wav"); durs.append(w.getnframes() / w.getframerate())
    # áudio concatenado
    sr = wave.open(f"{AUD}/00.wav").getframerate()
    pcm = []
    for i in range(len(FALAS)):
        w = wave.open(f"{AUD}/{i:02d}.wav"); a = np.frombuffer(w.readframes(w.getnframes()), np.int16)
        pcm += [a, np.zeros(int(GAP * sr), np.int16)]
    voz = np.concatenate(pcm)
    tot = len(voz) / sr
    # whoosh nas trocas de cena
    fx = np.zeros_like(voz, dtype=np.float32); t0 = 0
    rnd = np.random.default_rng(1)
    for j_, d_ in enumerate(durs):
        s = int(t0 * sr)
        if j_ == 0 and IMPACTO:
            # gancho: batida grave de impacto no 1o quadro (em vez do whoosh)
            n = int(.6 * sr); ti = np.arange(n) / sr
            boom = np.sin(2 * np.pi * np.cumsum(38 + 110 * np.exp(-ti * 14)) / sr) * np.exp(-ti * 6) * 7500
            hit = np.convolve(rnd.standard_normal(n), np.ones(6) / 6, "same") * np.exp(-ti * 45) * 4000
            nz = boom + hit
        else:
            n = int(.35 * sr)
            env = np.sin(np.linspace(0, np.pi, n)) ** 2
            nz = np.convolve(rnd.standard_normal(n), np.ones(30) / 30, "same") * env * 2500
        fx[s:s + n] += nz[:len(fx[s:s + n])]; t0 += d_ + GAP
    mus = trilha(len(voz), sr) if os.environ.get("MUSICA", "1") == "1" else np.zeros(len(voz), np.float32)
    # ducking: abaixa a trilha quando tem voz
    env = np.abs(voz.astype(np.float32)); k = int(sr * .15)
    env = np.convolve(env, np.ones(k) / k, "same"); duck = 1 - .55 * np.clip(env / 1500, 0, 1)
    vz = voz.astype(np.float32); vz *= 0.72 * 32767 / max(1, np.abs(vz).max())
    mix = vz + fx * .7 + mus * duck * 1.9
    # ambiência sintetizada (cena3d/audio_synthesis.py), se existir
    amb_p = os.environ.get("AMB") or f"{AUD}/amb.wav"
    if os.path.exists(amb_p):
        wa = wave.open(amb_p); amb = np.frombuffer(wa.readframes(wa.getnframes()), np.int16).astype(np.float32)
        amb = np.pad(amb, (0, max(0, len(mix) - len(amb))))[:len(mix)]
        mix = mix + amb * float(os.environ.get("AMB_GAIN", ".6"))
    pk = np.abs(mix).max(); mix = mix * (31000 / pk) if pk > 31000 else mix
    mix = mix.astype(np.int16)
    with wave.open(f"{AUD}/mix.wav", "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(mix.tobytes())

    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-i", f"{AUD}/mix.wav", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "160k", "-shortest", out], stdin=subprocess.PIPE)
    global SEG0
    SEG0 = (sum(durs) + GAP * len(durs)) * 0.45
    t0 = 0
    for i, (leg, _, cena) in enumerate(FALAS):
        dur = durs[i] + GAP; nfr = int(round(dur * FPS))
        partes = chunks(leg)
        pal = leg.split(); pesos = np.cumsum([len(x) + 1 for x in pal]) / sum(len(x) + 1 for x in pal)
        fn = cena_de(cena)
        for k in range(nfr):
            tl = k / nfr; ts = k / FPS
            im = fn(tl)
            beat = int(ts / 1.2); fase = (ts % 1.2) / 1.2
            z = 1 + .05 * tl + (.07 if beat % 2 else 0) + .04 * max(0, 1 - fase * 6)
            gancho = IMPACTO and i == 0
            if gancho and k < 3: z += .16 * (1 - k / 3) ** 2  # soco de câmera; some antes de 0,1 s (capa)
            cw, ch = int(W / z), int(H / z)
            amp = 26 if gancho else 14; kmax = 3 if gancho else 6  # gancho: quadro 3 (capa, 0,1 s) sem tremor
            ox = int(amp * math.sin(k * 2.1)) if k < kmax else 0
            oy = int(amp * math.cos(k * 1.7)) if k < kmax else 0
            x0 = max(0, min(W - cw, (W - cw) // 2 + ox)); y0 = max(0, min(H - ch, (H - ch) // 2 + oy))
            im = im.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, H), Image.BILINEAR)
            if k < 4 and not gancho:
                im = Image.blend(im, Image.new("RGB", (W, H), (255, 255, 255)), .35 * (1 - k / 4))
            frac = min(.999, ts / max(.01, durs[i]))
            wi = int(np.searchsorted(pesos, frac, side="right")); wi = min(wi, len(pal) - 1)
            bloco = wi // 3; ini = bloco * 3
            # quanto tempo a palavra está ativa -> pop
            w0 = (pesos[wi - 1] if wi else 0) * durs[i]
            pop = 1 + .18 * max(0, 1 - (ts - w0) / .12)
            if not (i == 0 and ts < 0.4): legenda(im, pal[ini:ini + 3], wi - ini, pop)
            selo(im)
            if SEG0 <= t0 + ts < SEG0 + 2.6: botao_seguir(im, (t0 + ts - SEG0) / 2.6)
            p.stdin.write(im.tobytes())
        t0 += dur
    p.stdin.close(); p.wait()
    print("ok", round(tot, 1), "s")

if __name__ == "__main__":
    # uso: python3 render.py saida.mp4 [audio_gravado.mp3]
    if len(sys.argv) > 2: dividir(sys.argv[2])
    main(sys.argv[1] if len(sys.argv) > 1 else "modelo_playdoh.mp4")

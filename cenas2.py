"""Cenas genéricas reaproveitáveis. Especificação no roteiro: "tipo|arg1|arg2...".
Tipos: titulo, ano, cartela, riscado, lista, grafico, obj, duas, interro."""
import math, random
from PIL import Image, ImageDraw

def registrar(g):
    base, blob, cartela, sub, ctext, fonte, fit = g["base"], g["blob"], g["cartela"], g["sub"], g["ctext"], g["fonte"], g["fit"]
    MONT, POP, AMA, VERM, BRANCO, CORES, W, H = g["MONT"], g["POP"], g["AMA"], g["VERM"], g["BRANCO"], g["CORES"], g["W"], g["H"]
    PRETO = (25, 25, 30)
    FUNDOS = {"azul": ((20, 30, 70), (8, 10, 30)), "roxo": ((60, 30, 120), (20, 10, 50)), "verde": ((10, 60, 40), (4, 20, 12)),
              "vermelho": ((90, 15, 25), (25, 5, 8)), "escuro": ((25, 25, 35), (10, 10, 15)), "creme": ((250, 240, 220), (235, 220, 195)),
              "laranja": ((200, 90, 20), (90, 30, 10)), "teal": ((10, 80, 90), (4, 25, 30))}

    def fundo(nome="escuro"):
        a, b = FUNDOS.get(nome, FUNDOS["escuro"]); return base(a, b)

    # ---------------- objetos ----------------
    def obj(im, nome, cx, cy, s, t):
        d = ImageDraw.Draw(im)
        S = lambda v: v * s
        if nome == "bolha":
            pop = int(t * 30)
            for i in range(-3, 4):
                for j in range(-3, 4):
                    x = cx + S(i * 120) + (S(60) if j % 2 else 0); y = cy + S(j * 105)
                    r = S(52); k = (i + 3) * 7 + (j + 3)
                    estourou = k < pop and (k * 37) % 7 < 3
                    if estourou:
                        d.ellipse((x - r, y - r * .3, x + r, y + r * .3), fill=(150, 190, 220))
                    else:
                        d.ellipse((x - r, y - r, x + r, y + r), fill=(170, 215, 245), outline=(230, 245, 255), width=int(S(6)))
                        d.ellipse((x - r * .5, y - r * .6, x - r * .1, y - r * .25), fill=(255, 255, 255))
        elif nome == "cortina":
            for k, cor in enumerate([(120, 200, 230), (230, 150, 190)]):
                x0 = cx - S(330) + k * S(260) + (1 - min(1, t * 2)) * (k * 2 - 1) * S(-120)
                d.rectangle((x0, cy - S(380), x0 + S(400), cy + S(380)), fill=cor)
                for v in range(8): d.line((x0 + S(25 + v * 50), cy - S(380), x0 + S(25 + v * 50), cy + S(380)), fill=tuple(c - 30 for c in cor), width=int(S(8)))
            d.rectangle((cx - S(400), cy - S(420), cx + S(400), cy - S(390)), fill=(160, 160, 170))
            for k in range(4):  # calor
                yy = cy + S(440); xx = cx - S(240) + k * S(160)
                d.line([(xx + S(20) * math.sin(t * 15 + q), yy - q * S(25)) for q in range(6)], fill=(255, 130, 40), width=int(S(12)))
        elif nome == "estufa":
            d.polygon([(cx - S(380), cy), (cx, cy - S(300)), (cx + S(380), cy)], fill=(190, 230, 240), outline=(240, 250, 255))
            d.rectangle((cx - S(380), cy, cx + S(380), cy + S(380)), fill=(180, 225, 235), outline=(240, 250, 255), width=int(S(8)))
            for v in range(1, 4): d.line((cx - S(380) + v * S(190), cy, cx - S(380) + v * S(190), cy + S(380)), fill=(240, 250, 255), width=int(S(8)))
            for p in range(5):
                x = cx - S(300) + p * S(150)
                d.rectangle((x - S(8), cy + S(240), x + S(8), cy + S(340)), fill=(60, 140, 60))
                d.ellipse((x - S(50), cy + S(170), x + S(50), cy + S(260)), fill=(70, 170, 80))
        elif nome in ("computador", "computador_bolha"):
            d.rectangle((cx - S(330), cy - S(260), cx + S(330), cy + S(300)), fill=(90, 110, 140))
            d.rectangle((cx - S(280), cy - S(210), cx + S(280), cy - S(20)), fill=(40, 50, 70))
            for k in range(6): d.rectangle((cx - S(250) + k * S(90), cy + S(40), cx - S(190) + k * S(90), cy + S(100)), fill=(220, 160, 40) if k % 2 else (200, 70, 60))
            for k in range(2): d.ellipse((cx - S(240) + k * S(320), cy + S(140), cx - S(80) + k * S(320), cy + S(260)), fill=(50, 60, 80))
            if nome == "computador_bolha":
                cov = Image.new("RGBA", im.size, (0, 0, 0, 0)); cd = ImageDraw.Draw(cov)
                hh = S(700) * min(1, t * 1.6)
                cd.rectangle((cx - S(380), cy + S(350) - hh, cx + S(380), cy + S(350)), fill=(200, 230, 255, 120))
                for i in range(-3, 4):
                    for j in range(0, 8):
                        y = cy + S(320) - j * S(90)
                        if y < cy + S(350) - hh: continue
                        x = cx + i * S(100) + (S(50) if j % 2 else 0)
                        cd.ellipse((x - S(38), y - S(38), x + S(38), y + S(38)), outline=(255, 255, 255, 200), width=int(S(5)))
                im.paste(cov, (0, 0), cov)
        elif nome == "frasco":
            d.polygon([(cx - S(60), cy - S(330)), (cx + S(60), cy - S(330)), (cx + S(60), cy - S(120)), (cx + S(260), cy + S(300)),
                       (cx - S(260), cy + S(300)), (cx - S(60), cy - S(120))], fill=(225, 240, 245), outline=(255, 255, 255))
            nv = cy + S(60) - S(40) * math.sin(t * 6)
            d.polygon([(cx - S(150) - (nv - cy) * .1, nv), (cx + S(150) + (nv - cy) * .1, nv), (cx + S(250), cy + S(290)), (cx - S(250), cy + S(290))], fill=(90, 210, 150))
            for k in range(5):
                yy = cy + S(250) - ((t * 400 + k * 90) % 330) * s
                d.ellipse((cx - S(120) + k * S(55), yy, cx - S(95) + k * S(55), yy + S(25)), fill=(200, 255, 220))
        elif nome == "garrafa":
            d.rectangle((cx - S(50), cy - S(380), cx + S(50), cy - S(250)), fill=(120, 70, 40))
            d.rounded_rectangle((cx - S(170), cy - S(250), cx + S(170), cy + S(330)), int(S(60)), fill=(160, 90, 40))
            d.rectangle((cx - S(170), cy - S(60), cx + S(170), cy + S(140)), fill=(245, 235, 210))
            ctext(d, cx, cy - S(20), "TÔNICO", fonte(MONT, int(S(64)), "Black Italic"), (120, 40, 30))
        elif nome == "pilula":
            ang = math.sin(t * 4) * 15
            p = Image.new("RGBA", (int(S(700)), int(S(360))), (0, 0, 0, 0)); pd = ImageDraw.Draw(p)
            w, h = p.size
            pd.rounded_rectangle((0, h * .2, w, h * .8), int(h * .3), fill=(60, 110, 230))
            pd.rounded_rectangle((w * .1, h * .28, w * .55, h * .4), int(h * .06), fill=(130, 170, 255))
            p = p.rotate(ang + 20, expand=True, resample=Image.BICUBIC)
            im.paste(p, (int(cx - p.size[0] / 2), int(cy - p.size[1] / 2)), p)
        elif nome == "coracao":
            k = 1 + .08 * max(0, math.sin(t * 18))
            r = S(150) * k
            d.ellipse((cx - 2 * r, cy - r, cx, cy + r * .9), fill=(230, 50, 70)); d.ellipse((cx, cy - r, cx + 2 * r, cy + r * .9), fill=(230, 50, 70))
            d.polygon([(cx - 1.95 * r, cy + r * .1), (cx + 1.95 * r, cy + r * .1), (cx, cy + 2.3 * r)], fill=(230, 50, 70))
            pts = [(cx - S(450) + q * S(30), cy + (S(-120) if q in (14, 16) else S(80) if q == 15 else 0)) for q in range(31)]
            d.line(pts, fill=(255, 255, 255), width=int(S(12)))
        elif nome == "farmacia":
            d.rectangle((cx - S(400), cy - S(200), cx + S(400), cy + S(400)), fill=(235, 225, 205))
            d.rectangle((cx - S(400), cy - S(300), cx + S(400), cy - S(200)), fill=(40, 110, 70))
            ctext(d, cx, cy - S(292), "FARMÁCIA", fonte(MONT, int(S(70)), "Black Italic"), BRANCO)
            for k in range(3):
                for j in range(3):
                    x = cx - S(320) + k * S(240); y = cy - S(150) + j * S(170)
                    d.rectangle((x - S(10), y + S(130), x + S(200), y + S(145)), fill=(120, 80, 50))
                    for q in range(3): d.rounded_rectangle((x + q * S(65), y + S(40), x + q * S(65) + S(50), y + S(130)), int(S(10)), fill=CORES[(k + j + q) % 5])
        elif nome == "copo":
            d.polygon([(cx - S(200), cy - S(300)), (cx + S(200), cy - S(300)), (cx + S(150), cy + S(330)), (cx - S(150), cy + S(330))], fill=(230, 240, 245))
            nv = cy - S(220)
            d.polygon([(cx - S(192), nv), (cx + S(192), nv), (cx + S(152), cy + S(320)), (cx - S(152), cy + S(320))], fill=(90, 40, 25))
            for k in range(9):
                yy = cy + S(300) - ((t * 500 + k * 70) % 500) * s
                d.ellipse((cx - S(110) + (k * 47 % 220) * s, yy, cx - S(95) + (k * 47 % 220) * s, yy + S(15)), fill=(200, 150, 120))
        elif nome == "livro":
            d.polygon([(cx, cy - S(200)), (cx - S(420), cy - S(260)), (cx - S(420), cy + S(260)), (cx, cy + S(320))], fill=(250, 245, 230))
            d.polygon([(cx, cy - S(200)), (cx + S(420), cy - S(260)), (cx + S(420), cy + S(260)), (cx, cy + S(320))], fill=(240, 235, 218))
            for k in range(9):
                d.line((cx - S(370), cy - S(180) + k * S(50), cx - S(50), cy - S(140) + k * S(50)), fill=(150, 150, 150), width=int(S(6)))
                d.line((cx + S(50), cy - S(140) + k * S(50), cx + S(370), cy - S(180) + k * S(50)), fill=(150, 150, 150), width=int(S(6)))
            yq = cy - S(300) + S(900) * min(1, t * 1.3) ** 2
            p = Image.new("RGBA", (int(S(120)), int(S(320))), (240, 90, 90, 255)).rotate(25 * t * 3, expand=True)
            im.paste(p, (int(cx + S(120)), int(yq)), p)
        elif nome == "notas":
            for k in range(7):
                ang = (k * 23 % 30) - 15
                cor = [(255, 230, 80), (255, 140, 170), (120, 220, 255), (170, 240, 120)][k % 4] if k else (255, 230, 80)
                p = Image.new("RGBA", (int(S(300)), int(S(300))), cor + (255,)); pd = ImageDraw.Draw(p)
                for q in range(4): pd.line((S(30), S(80) + q * S(50), S(260), S(80) + q * S(50)), fill=(0, 0, 0, 60), width=int(S(6)))
                p = p.rotate(ang, expand=True, resample=Image.BICUBIC)
                if t * 8 > k:
                    x = cx - S(420) + (k % 3) * S(300); y = cy - S(350) + (k // 3) * S(300)
                    im.paste(p, (int(x), int(y)), p)
        elif nome == "lampada":
            glow = .5 + .5 * math.sin(t * 10)
            for r in range(5, 0, -1):
                rr = S(170 + r * 40 * glow); c = int(40 + 30 * (5 - r))
                d.ellipse((cx - rr, cy - S(80) - rr, cx + rr, cy - S(80) + rr), fill=(c + 40, c + 30, 10))
            d.ellipse((cx - S(170), cy - S(250), cx + S(170), cy + S(90)), fill=AMA)
            d.rectangle((cx - S(80), cy + S(60), cx + S(80), cy + S(200)), fill=(170, 170, 180))
            for k in range(3): d.line((cx - S(80), cy + S(90) + k * S(35), cx + S(80), cy + S(90) + k * S(35)), fill=(110, 110, 120), width=int(S(10)))
        elif nome == "bafo":
            d.ellipse((cx - S(320), cy - S(300), cx + S(40), cy + S(300)), fill=(240, 200, 170))
            d.ellipse((cx - S(200), cy - S(140), cx - S(140), cy - S(80)), fill=PRETO)
            d.chord((cx - S(60), cy + S(20), cx + S(40), cy + S(140)), 90, 270, fill=(120, 30, 40))
            for k in range(6):
                x = cx + S(80) + ((t * 300 + k * 60) % 360) * s
                d.ellipse((x, cy + S(20) - k % 3 * S(60) - S(60), x + S(140), cy + S(120) - k % 3 * S(60)), fill=(140, 200, 80))
        elif nome == "mascara":
            d.ellipse((cx - S(260), cy - S(330), cx + S(260), cy + S(260)), fill=(95, 105, 80))
            for k in (-1, 1):
                ex = cx + k * S(115)
                d.ellipse((ex - S(85), cy - S(170), ex + S(85), cy - S(10)), fill=(40, 45, 40))
                d.ellipse((ex - S(65), cy - S(150), ex + S(65), cy - S(30)), fill=(150, 190, 200))
                d.ellipse((ex - S(45), cy - S(140), ex - S(15), cy - S(110)), fill=(230, 245, 250))
            d.rectangle((cx - S(40), cy + S(60), cx + S(40), cy + S(170)), fill=(70, 75, 60))
            d.ellipse((cx - S(130), cy + S(150), cx + S(130), cy + S(370)), fill=(120, 120, 110))
            d.ellipse((cx - S(95), cy + S(185), cx + S(95), cy + S(335)), fill=(245, 240, 230))
            for q in range(4): d.line((cx - S(80), cy + S(215) + q * S(30), cx + S(80), cy + S(215) + q * S(30)), fill=(210, 200, 185), width=int(S(6)))
            for k in range(5):
                gx = cx - S(420) + ((t * 260 + k * 170) % 840) * s; gy = cy + S(420) - k * S(40)
                d.ellipse((gx, gy, gx + S(160), gy + S(90)), fill=(150, 200, 70))
        elif nome == "madeira":
            for r_ in range(3):
                for c_ in range(4 - r_):
                    x = cx - S(330) + c_ * S(220) + r_ * S(110); y = cy + S(250) - r_ * S(190)
                    d.ellipse((x - S(105), y - S(95), x + S(105), y + S(95)), fill=(150, 100, 55))
                    d.ellipse((x - S(80), y - S(72), x + S(80), y + S(72)), fill=(215, 170, 110))
                    for rr in (55, 32): d.ellipse((x - S(rr), y - S(rr * .9), x + S(rr), y + S(rr * .9)), outline=(170, 120, 70), width=int(S(5)))
            ctext(d, cx, cy - S(380), "ALGODÃO DE MADEIRA", fonte(POP, int(S(60))), BRANCO, 5)
        elif nome == "galpao":
            d.polygon([(cx - S(460), cy - S(220)), (cx, cy - S(420)), (cx + S(460), cy - S(220))], fill=(130, 60, 50))
            d.rectangle((cx - S(440), cy - S(220), cx + S(440), cy + S(400)), fill=(70, 70, 85))
            n = int(6 + 30 * min(1, t * 1.4))
            for k in range(n):
                col, row = k % 6, k // 6
                x = cx - S(400) + col * S(135); y = cy + S(390) - (row + 1) * S(105)
                d.rectangle((x, y, x + S(125), y + S(98)), fill=(245, 240, 230), outline=(180, 175, 165), width=int(S(4)))
        elif nome == "espelho":
            d.ellipse((cx - S(300), cy - S(400), cx + S(300), cy + S(330)), fill=(230, 180, 60))
            d.ellipse((cx - S(260), cy - S(360), cx + S(260), cy + S(290)), fill=(200, 225, 240))
            d.ellipse((cx - S(150), cy - S(220), cx + S(150), cy + S(160)), fill=(245, 205, 175))
            for k in (-1, 1): d.ellipse((cx + k * S(60) - S(20), cy - S(70), cx + k * S(60) + S(20), cy - S(30)), fill=PRETO)
            d.chord((cx - S(50), cy + S(30), cx + S(50), cy + S(100)), 0, 180, fill=(220, 60, 90))
            lim = int(5 * min(1, t * 1.5))
            for k in range(5 - lim):  # manchas de creme somem
                d.ellipse((cx - S(130) + k * S(55), cy - S(170) + (k % 2) * S(230), cx - S(70) + k * S(55), cy - S(120) + (k % 2) * S(230)), fill=(255, 255, 255))
            p = Image.new("RGBA", (int(S(200)), int(S(200))), (255, 255, 255, 235)).rotate(15, expand=True)
            px = cx + S(120) - S(250) * math.sin(t * 6); im.paste(p, (int(px), int(cy - S(150))), p)
        elif nome == "caixa_lenco":
            d.rectangle((cx - S(330), cy, cx + S(330), cy + S(340)), fill=(80, 160, 230))
            for k in range(4): d.ellipse((cx - S(300) + k * S(160), cy + S(60), cx - S(200) + k * S(160), cy + S(160)), fill=(120, 190, 245))
            d.rounded_rectangle((cx - S(180), cy - S(20), cx + S(180), cy + S(40)), int(S(25)), fill=(40, 90, 150))
            up = S(80) + S(60) * abs(math.sin(t * 7))
            d.polygon([(cx - S(130), cy + S(10)), (cx - S(60), cy - up - S(200)), (cx + S(40), cy - up - S(150)), (cx + S(140), cy - up - S(230)), (cx + S(120), cy + S(10))], fill=(255, 255, 255))
            if t > .3: ctext(d, cx, cy - S(480), "ATCHIM!", fonte(MONT, int(S(120)), "Black Italic"), AMA, 6)
        elif nome == "missil":
            fy = cy + S(30) * math.sin(t * 8)
            d.polygon([(cx, fy - S(430)), (cx - S(85), fy - S(250)), (cx + S(85), fy - S(250))], fill=(220, 60, 60))
            d.rectangle((cx - S(85), fy - S(250), cx + S(85), fy + S(250)), fill=(225, 225, 230))
            d.rectangle((cx - S(85), fy - S(60), cx + S(85), fy - S(20)), fill=(220, 60, 60))
            for k in (-1, 1): d.polygon([(cx + k * S(85), fy + S(120)), (cx + k * S(200), fy + S(300)), (cx + k * S(85), fy + S(250))], fill=(220, 60, 60))
            for k in range(6):
                r_ = S(40 + k * 18); yy = fy + S(290) + k * S(55)
                d.ellipse((cx - r_ + S(15) * math.sin(t * 30 + k), yy, cx + r_ + S(15) * math.sin(t * 30 + k), yy + S(70)), fill=(255, 180 - k * 20, 40))
        elif nome == "ferrugem":
            ang = t * 40
            g = Image.new("RGBA", (int(S(560)), int(S(560))), (0, 0, 0, 0)); gd = ImageDraw.Draw(g); gc = S(280)
            for k in range(10):
                a = k / 10 * 2 * math.pi
                gd.polygon([(gc + S(190) * math.cos(a - .18), gc + S(190) * math.sin(a - .18)), (gc + S(270) * math.cos(a - .1), gc + S(270) * math.sin(a - .1)),
                            (gc + S(270) * math.cos(a + .1), gc + S(270) * math.sin(a + .1)), (gc + S(190) * math.cos(a + .18), gc + S(190) * math.sin(a + .18))], fill=(160, 80, 40))
            gd.ellipse((gc - S(200), gc - S(200), gc + S(200), gc + S(200)), fill=(170, 90, 45))
            gd.ellipse((gc - S(70), gc - S(70), gc + S(70), gc + S(70)), fill=(40, 30, 30))
            rnd = random.Random(4)
            for _ in range(25):
                x, y, r_ = rnd.uniform(S(110), S(450)), rnd.uniform(S(110), S(450)), rnd.uniform(S(12), S(35))
                gd.ellipse((x - r_, y - r_, x + r_, y + r_), fill=(120, 55, 25))
            g = g.rotate(ang, resample=Image.BICUBIC)
            im.paste(g, (int(cx - gc), int(cy - gc)), g)
            for k in range(4):  # gotas
                yy = cy - S(380) + ((t * 500 + k * 120) % 300) * s
                x = cx - S(200) + k * S(130)
                d.polygon([(x, yy - S(40)), (x - S(22), yy + S(10)), (x + S(22), yy + S(10))], fill=(90, 170, 255)); d.ellipse((x - S(22), yy - S(10), x + S(22), yy + S(32)), fill=(90, 170, 255))
        elif nome == "lata_spray":
            d.rounded_rectangle((cx - S(150), cy - S(250), cx + S(150), cy + S(380)), int(S(40)), fill=(40, 90, 190))
            d.rectangle((cx - S(150), cy - S(80), cx + S(150), cy + S(160)), fill=(250, 210, 40))
            ctext(d, cx, cy - S(30), "SPRAY", fonte(MONT, int(S(78)), "Black Italic"), (40, 90, 190))
            d.rectangle((cx - S(40), cy - S(330), cx + S(40), cy - S(250)), fill=(200, 40, 40))
            d.rectangle((cx + S(40), cy - S(315), cx + S(90), cy - S(290)), fill=(200, 40, 40))
            for k in range(14):
                q = (t * 4 + k * .13) % 1
                x = cx + S(100) + q * S(380); y = cy - S(300) + (k % 5 - 2) * q * S(60)
                r_ = S(8 + 18 * q)
                d.ellipse((x - r_, y - r_, x + r_, y + r_), fill=(200, 230, 255))
        elif nome == "navio":
            ondas = lambda yy, f, a: [(x, yy + a * math.sin(x / S(90) + t * f)) for x in range(int(cx - S(540)), int(cx + S(541)), 20)]
            tilt = math.sin(t * 6) * 8
            n_ = Image.new("RGBA", (int(S(800)), int(S(560))), (0, 0, 0, 0)); nd = ImageDraw.Draw(n_)
            nd.polygon([(S(40), S(330)), (S(760), S(330)), (S(640), S(520)), (S(160), S(520))], fill=(90, 100, 110))
            nd.rectangle((S(260), S(200), S(560), S(330)), fill=(120, 130, 140)); nd.rectangle((S(330), S(90), S(470), S(200)), fill=(140, 150, 160))
            nd.rectangle((S(390), S(10), S(410), S(90)), fill=(80, 80, 90))
            for k in range(4): nd.ellipse((S(290) + k * S(70), S(240), S(320) + k * S(70), S(270)), fill=(240, 230, 150))
            n_ = n_.rotate(tilt, resample=Image.BICUBIC)
            im.paste(n_, (int(cx - S(400)), int(cy - S(380))), n_)
            d.polygon(ondas(cy + S(120), 6, S(40)) + [(cx + S(540), cy + S(500)), (cx - S(540), cy + S(500))], fill=(30, 80, 150))
            d.line(ondas(cy + S(120), 6, S(40)), fill=(200, 230, 255), width=int(S(10)))
        elif nome in ("mola", "mola_escada"):
            if nome == "mola_escada":
                for k in range(5):
                    d.rectangle((cx - S(450) + k * S(180), cy - S(300) + k * S(130), cx + S(450), cy - S(300) + k * S(130) + S(130)), fill=(150 - k * 8, 110 - k * 6, 80 - k * 5))
                    d.line((cx - S(450) + k * S(180), cy - S(300) + k * S(130), cx + S(450), cy - S(300) + k * S(130)), fill=(200, 160, 120), width=int(S(6)))
                p = (t * 4) % 1; k = int(t * 4) % 4
                x0 = cx - S(380) + k * S(180); y0 = cy - S(300) + k * S(130)
                x = x0 + S(180) * p; y = y0 - S(160) * math.sin(math.pi * p) + S(130) * p
                rr = S(70)
                for q in range(12):
                    a = math.pi * p
                    xx = x0 + (x - x0) * q / 11; yy = y0 + (y - y0) * q / 11 - S(120) * math.sin(math.pi * q / 11) * (1 - abs(p - .5))
                    d.ellipse((xx - rr, yy - rr * .35 - S(20), xx + rr, yy + rr * .35 - S(20)), outline=(200, 205, 215), width=int(S(9)))
            else:
                yb = cy - S(300) + S(500) * min(1, t * 2) ** 2
                for q in range(16):
                    yy = yb - q * S(22)
                    d.ellipse((cx - S(90), yy - S(30), cx + S(90), yy + S(30)), outline=(200, 205, 215), width=int(S(10)))
        elif nome == "radar":
            d.rectangle((cx - S(30), cy, cx + S(30), cy + S(380)), fill=(110, 120, 110))
            d.polygon([(cx - S(200), cy + S(380)), (cx + S(200), cy + S(380)), (cx + S(120), cy + S(300)), (cx - S(120), cy + S(300))], fill=(90, 100, 90))
            a = math.sin(t * 3) * 25
            p = Image.new("RGBA", (int(S(620)), int(S(400))), (0, 0, 0, 0)); pd = ImageDraw.Draw(p)
            pd.chord((0, -S(300), S(620), S(380)), 20, 160, fill=(150, 165, 150)); pd.line((S(310), S(80), S(310), S(300)), fill=(80, 90, 80), width=int(S(14)))
            pd.ellipse((S(285), S(60), S(335), S(110)), fill=(220, 60, 60))
            p = p.rotate(a, resample=Image.BICUBIC); im.paste(p, (int(cx - S(310)), int(cy - S(320))), p)
            for k in range(4):
                r_ = S(120) + ((t * 600 + k * 150) % 600) * s
                d.arc((cx - r_, cy - S(330) - r_, cx + r_, cy - S(330) + r_), 200, 340, fill=(120, 255, 160), width=int(S(8)))
        elif nome == "chocolate":
            mel = min(1, t * 1.6)
            d.rounded_rectangle((cx - S(260), cy - S(330), cx + S(260), cy + S(150) - S(150) * mel), int(S(20)), fill=(110, 60, 30))
            for i in range(2):
                for j in range(3):
                    if cy - S(300) + j * S(150) < cy + S(130) - S(150) * mel:
                        d.rounded_rectangle((cx - S(230) + i * S(240), cy - S(300) + j * S(150), cx - S(10) + i * S(240), cy - S(170) + j * S(150)), int(S(14)), fill=(130, 75, 40))
            yb = cy + S(150) - S(150) * mel
            d.ellipse((cx - S(300) - S(60) * mel, yb - S(40), cx + S(300) + S(60) * mel, yb + S(80) + S(120) * mel), fill=(100, 55, 25))
            for k in range(5):
                x = cx - S(220) + k * S(110); L = S(80 + (k * 53 % 140)) * mel
                d.rounded_rectangle((x - S(22), yb, x + S(22), yb + S(80) + L), int(S(20)), fill=(100, 55, 25))
            for k in range(3):
                xx = cx - S(150) + k * S(150)
                d.line([(xx + S(20) * math.sin(t * 12 + q + k), cy - S(380) - q * S(30)) for q in range(6)], fill=(255, 140, 60), width=int(S(10)))
        elif nome == "pipoca":
            d.polygon([(cx - S(230), cy + S(400)), (cx + S(230), cy + S(400)), (cx + S(280), cy - S(40)), (cx - S(280), cy - S(40))], fill=(230, 50, 50))
            for k in range(4): d.rectangle((cx - S(250) + k * S(130), cy - S(40), cx - S(190) + k * S(130), cy + S(400)), fill=(250, 250, 250))
            rnd = random.Random(11); n = int(60 * min(1, t * 1.5))
            for i in range(n):
                x0 = cx + rnd.uniform(-S(260), S(260)); y0 = cy - S(60) - rnd.uniform(0, S(150))
                ph = (t * 2.5 + rnd.random()) % 1
                x = x0 + rnd.uniform(-1, 1) * S(150) * ph; y = y0 - S(500) * ph + S(500) * ph * ph
                for q in range(4):
                    a = q * 1.57 + i
                    d.ellipse((x + S(20) * math.cos(a) - S(28), y + S(20) * math.sin(a) - S(28), x + S(20) * math.cos(a) + S(28), y + S(20) * math.sin(a) + S(28)), fill=(255, 245, 215))
        elif nome == "ovo":
            if t < .45:
                sh = S(12) * math.sin(t * 90) * (t / .45)
                d.ellipse((cx - S(170) + sh, cy - S(240), cx + S(170) + sh, cy + S(220)), fill=(250, 240, 225))
            else:
                q = min(1, (t - .45) * 3)
                for k in range(14):
                    a = k / 14 * 2 * math.pi
                    x = cx + math.cos(a) * S(420) * q; y = cy + math.sin(a) * S(380) * q
                    d.polygon([(x, y - S(40)), (x + S(50), y + S(20)), (x - S(30), y + S(40))], fill=(250, 240, 225))
                d.ellipse((cx - S(260) * q - S(60), cy - S(160) * q - S(60), cx + S(260) * q + S(60), cy + S(160) * q + S(60)), fill=(255, 255, 255))
                d.ellipse((cx - S(110), cy - S(100), cx + S(110), cy + S(100)), fill=(255, 190, 30))
                ctext(d, cx, cy - S(480), "BUM!", fonte(MONT, int(S(160)), "Black Italic"), AMA, 8)
        elif nome == "microondas_gigante":
            d.rectangle((cx - S(190), cy - S(420), cx + S(190), cy + S(400)), fill=(170, 175, 180))
            d.rectangle((cx - S(150), cy - S(330), cx + S(150), cy - S(80)), fill=(40, 45, 50))
            for k in range(3): d.ellipse((cx - S(120) + k * S(100), cy, cx - S(70) + k * S(100), cy + S(50)), fill=(220, 60, 60) if k == 1 else (60, 60, 60))
            for k in range(6): d.line((cx - S(150), cy + S(120) + k * S(40), cx + S(150), cy + S(120) + k * S(40)), fill=(140, 145, 150), width=int(S(8)))
            # pessoa pra escala
            px = cx + S(330)
            d.ellipse((px - S(50), cy - S(60), px + S(50), cy + S(40)), fill=(240, 200, 170))
            d.rounded_rectangle((px - S(70), cy + S(40), px + S(70), cy + S(280)), int(S(30)), fill=(70, 120, 200))
            d.rectangle((px - S(55), cy + S(270), px - S(15), cy + S(400)), fill=(50, 50, 70)); d.rectangle((px + S(15), cy + S(270), px + S(55), cy + S(400)), fill=(50, 50, 70))
            d.line((cx - S(260), cy - S(420), cx - S(260), cy + S(400)), fill=AMA, width=int(S(8)))
            ctext(d, cx - S(330), cy - S(30), "1,8m", fonte(POP, int(S(54))), AMA, 4)
        elif nome == "seringa":
            p = Image.new("RGBA", (int(S(900)), int(S(300))), (0, 0, 0, 0)); pd = ImageDraw.Draw(p)
            pd.rectangle((S(150), S(90), S(650), S(210)), fill=(235, 240, 250), outline=(180, 190, 210), width=int(S(6)))
            nv = S(170) + S(360) * (0.5 + 0.5 * math.sin(t * 5))
            pd.rectangle((S(160), S(100), nv, S(200)), fill=(160, 110, 240))
            for k in range(6): pd.line((S(230) + k * S(70), S(90), S(230) + k * S(70), S(130)), fill=(120, 130, 150), width=int(S(5)))
            pd.rectangle((S(650), S(130), S(700), S(170)), fill=(200, 205, 215)); pd.polygon([(S(700), S(145)), (S(880), S(150)), (S(700), S(155))], fill=(190, 195, 205))
            pd.rectangle((S(40), S(130), S(150), S(170)), fill=(200, 205, 215)); pd.rectangle((S(20), S(60), S(50), S(240)), fill=(200, 205, 215))
            pd.ellipse((S(870), S(140), S(890), S(175)), fill=(170, 120, 250))
            p = p.rotate(30, expand=True, resample=Image.BICUBIC)
            im.paste(p, (int(cx - p.size[0] / 2), int(cy - p.size[1] / 2)), p)
            ctext(d, cx + S(250), cy + S(230), "☠", fonte(POP, int(S(10))), (0, 0, 0, 0)) if False else None
            d.ellipse((cx + S(170), cy + S(170), cx + S(330), cy + S(330)), fill=(30, 30, 30))
            ctext(d, cx + S(250), cy + S(178), "!", fonte(MONT, int(S(120)), "Black Italic"), AMA)
        elif nome in ("olho", "olho_torto"):
            for k in (-1, 1):
                ex = cx + k * S(210)
                d.ellipse((ex - S(180), cy - S(110), ex + S(180), cy + S(110)), fill=(250, 250, 250), outline=(40, 30, 30), width=int(S(10)))
                if nome == "olho_torto" and k == 1:
                    off = S(95) * max(0, 1 - t * 1.5)
                else:
                    off = 0
                px = ex + S(20) * math.sin(t * 3) + off
                d.ellipse((px - S(80), cy - S(80), px + S(80), cy + S(80)), fill=(70, 130, 90))
                d.ellipse((px - S(40), cy - S(40), px + S(40), cy + S(40)), fill=(20, 20, 20))
                d.ellipse((px - S(30), cy - S(45), px - S(8), cy - S(23)), fill=(255, 255, 255))
                d.arc((ex - S(200), cy - S(230), ex + S(200), cy - S(80)), 200, 340, fill=(60, 40, 30), width=int(S(18)))
        elif nome == "rosto_rugas":
            d.ellipse((cx - S(280), cy - S(380), cx + S(280), cy + S(380)), fill=(245, 205, 175))
            d.chord((cx - S(290), cy - S(420), cx + S(290), cy - S(80)), 180, 360, fill=(90, 60, 40))
            for k in (-1, 1):
                ex = cx + k * S(120)
                d.ellipse((ex - S(45), cy - S(40), ex + S(45), cy + S(20)), fill=(255, 255, 255)); d.ellipse((ex - S(20), cy - S(30), ex + S(20), cy + S(10)), fill=(40, 30, 30))
            d.arc((cx - S(90), cy + S(120), cx + S(90), cy + S(220)), 20, 160, fill=(200, 70, 90), width=int(S(14)))
            alfa = max(0, 1 - t * 1.6)
            if alfa > 0:
                cor = tuple(int(245 - (245 - c_) * alfa) for c_ in (190, 140, 110))
                for k in range(3): d.arc((cx - S(170), cy - S(270) + k * S(40), cx + S(170), cy - S(150) + k * S(40)), 200, 340, fill=cor, width=int(S(10)))
                for k in (-1, 1):
                    for q in range(3): d.line((cx + k * S(190), cy - S(30) + q * S(30), cx + k * S(250), cy - S(50) + q * S(40)), fill=cor, width=int(S(8)))
            if t > .6:
                for k in range(4):
                    a_ = t * 8 + k * 1.6
                    x = cx + math.cos(a_) * S(330); y = cy - S(100) + math.sin(a_) * S(330)
                    d.polygon([(x, y - S(40)), (x + S(12), y - S(12)), (x + S(40), y), (x + S(12), y + S(12)), (x, y + S(40)), (x - S(12), y + S(12)), (x - S(40), y), (x - S(12), y - S(12))], fill=AMA)
        elif nome == "careca":
            d.ellipse((cx - S(260), cy - S(330), cx + S(260), cy + S(330)), fill=(245, 205, 175))
            for k in (-1, 1):
                d.ellipse((cx + k * S(260) - S(40), cy - S(40), cx + k * S(260) + S(40), cy + S(60)), fill=(235, 190, 160))
                ex = cx + k * S(100)
                d.ellipse((ex - S(35), cy - S(20), ex + S(35), cy + S(30)), fill=(255, 255, 255)); d.ellipse((ex - S(15), cy - S(12), ex + S(15), cy + S(22)), fill=(40, 30, 30))
            d.arc((cx - S(80), cy + S(120), cx + S(80), cy + S(200)), 20, 160, fill=(200, 80, 90), width=int(S(12)))
            n = int(60 * min(1, t * 1.4))
            rnd = random.Random(21)
            for i in range(n):
                a_ = rnd.uniform(math.pi * 1.08, math.pi * 1.92); r_ = S(300)
                x = cx + math.cos(a_) * r_ * rnd.uniform(.55, 1); y = cy - S(30) + math.sin(a_) * r_ * rnd.uniform(.8, 1.05)
                L = S(60) * min(1, t * 2)
                d.line((x, y, x + rnd.uniform(-S(20), S(20)), y - L), fill=(70, 45, 30), width=int(S(10)))
        elif nome in ("comprimido", "comprimido_pressao"):
            for k in range(3):
                x = cx - S(260) + k * S(260); y = cy + S(20) * math.sin(t * 6 + k)
                d.ellipse((x - S(100), y - S(100), x + S(100), y + S(100)), fill=(250, 250, 250), outline=(200, 200, 210), width=int(S(6)))
                d.line((x - S(70), y, x + S(70), y), fill=(200, 200, 210), width=int(S(8)))
            if nome == "comprimido_pressao": ctext(d, cx, cy + S(180), "PRESSÃO ALTA", fonte(MONT, int(S(70)), "Black Italic"), VERM, 5)
        elif nome == "mira":
            r_ = S(300)
            d.ellipse((cx - r_, cy - r_, cx + r_, cy + r_), outline=(230, 60, 60), width=int(S(16)))
            d.ellipse((cx - r_ * .45, cy - r_ * .45, cx + r_ * .45, cy + r_ * .45), outline=(230, 60, 60), width=int(S(10)))
            for a_ in range(4):
                ang = a_ * math.pi / 2
                d.line((cx + math.cos(ang) * r_ * .2, cy + math.sin(ang) * r_ * .2, cx + math.cos(ang) * r_ * 1.15, cy + math.sin(ang) * r_ * 1.15), fill=(230, 60, 60), width=int(S(12)))
            d.ellipse((cx - S(14), cy - S(14), cx + S(14), cy + S(14)), fill=(230, 60, 60))
        elif nome == "cola":
            p = Image.new("RGBA", (int(S(760)), int(S(260))), (0, 0, 0, 0)); pd = ImageDraw.Draw(p)
            pd.rounded_rectangle((S(40), S(40), S(520), S(220)), int(S(30)), fill=(240, 240, 245))
            pd.rectangle((S(150), S(40), S(400), S(220)), fill=(230, 60, 60))
            ctext(pd, S(275), S(85), "COLA", fonte(MONT, int(S(70)), "Black Italic"), (255, 255, 255))
            pd.polygon([(S(520), S(80)), (S(680), S(115)), (S(680), S(145)), (S(520), S(180))], fill=(200, 200, 210))
            p = p.rotate(-20, expand=True, resample=Image.BICUBIC)
            im.paste(p, (int(cx - p.size[0] / 2), int(cy - S(200) - p.size[1] / 2)), p)
            for k in range(4):
                yy = cy - S(60) + ((t * 400 + k * 90) % 360) * s
                d.ellipse((cx + S(250) - S(18), yy - S(18), cx + S(250) + S(18), yy + S(25)), fill=(220, 235, 255))
            d.rectangle((cx - S(330), cy + S(300), cx + S(330), cy + S(360)), fill=(120, 90, 60))
        elif nome == "dedos_colados":
            for k in (-1, 1):
                x = cx + k * S(70)
                d.rounded_rectangle((x - S(70), cy - S(320), x + S(70), cy + S(200)), int(S(70)), fill=(245, 205, 175), outline=(200, 150, 120), width=int(S(6)))
                d.rounded_rectangle((x - S(45), cy - S(300), x + S(45), cy - S(200)), int(S(30)), fill=(255, 235, 225))
            d.rectangle((cx - S(30), cy - S(180), cx + S(30), cy + S(150)), fill=(220, 235, 255))
            if t > .3: ctext(d, cx, cy + S(280), "GRUDOU!", fonte(MONT, int(S(120)), "Black Italic"), AMA, 6)
        elif nome == "placa":
            d.ellipse((cx - S(380), cy - S(380), cx + S(380), cy + S(380)), fill=(225, 235, 240), outline=(255, 255, 255), width=int(S(14)))
            d.ellipse((cx - S(340), cy - S(340), cx + S(340), cy + S(340)), fill=(240, 220, 150))
            rnd = random.Random(31); mofo = min(1, t * 1.8); anel = S(80) + S(150) * mofo
            for _ in range(90):
                a_ = rnd.uniform(0, 2 * math.pi); r_ = rnd.uniform(0, S(320))
                x = cx + math.cos(a_) * r_; y = cy + math.sin(a_) * r_
                if math.hypot(x - (cx - S(60)), y - (cy - S(40))) < anel: continue
                d.ellipse((x - S(16), y - S(16), x + S(16), y + S(16)), fill=(230, 190, 60))
            if mofo > .05:
                rr = S(90) * mofo
                d.ellipse((cx - S(60) - rr, cy - S(40) - rr, cx - S(60) + rr, cy - S(40) + rr), fill=(90, 160, 90))
                d.ellipse((cx - S(60) - rr * .6, cy - S(40) - rr * .6, cx - S(60) + rr * .6, cy - S(40) + rr * .6), fill=(140, 200, 110))
        elif nome == "arvore_salgueiro":
            d.rectangle((cx - S(50), cy - S(40), cx + S(50), cy + S(420)), fill=(120, 80, 50))
            for k in range(5): d.line((cx - S(40) + k * S(20), cy, cx - S(40) + k * S(20), cy + S(400)), fill=(95, 60, 35), width=int(S(5)))
            d.ellipse((cx - S(330), cy - S(420), cx + S(330), cy + S(80)), fill=(80, 150, 80))
            for k in range(14):
                x = cx - S(300) + k * S(46); sw = S(15) * math.sin(t * 5 + k)
                d.line([(x, cy - S(60)), (x + sw, cy + S(120)), (x + sw * 1.5, cy + S(260))], fill=(100, 175, 90), width=int(S(12)))
            px = cx + S(180); py = cy + S(150)
            d.rectangle((px - S(10), py, px + S(150), py + S(60)), fill=(160, 110, 70))
        elif nome == "cereal":
            d.chord((cx - S(380), cy - S(220), cx + S(380), cy + S(380)), 0, 180, fill=(70, 130, 220))
            d.ellipse((cx - S(380), cy - S(30), cx + S(380), cy + S(130)), fill=(250, 250, 245))
            rnd = random.Random(41)
            for i in range(int(40 * min(1, t * 1.5))):
                x = cx + rnd.uniform(-S(330), S(330)); y = cy - S(20) + rnd.uniform(-S(60), S(80)) - (S(400) * max(0, .3 - t) if i % 3 == 0 else 0)
                w = S(70); a_ = rnd.uniform(0, 3)
                d.polygon([(x + w * math.cos(a_ + q * 2.1) * (0.6 + 0.4 * (q % 2)), y + w * .6 * math.sin(a_ + q * 2.1)) for q in range(6)], fill=(235, 170, 60), outline=(200, 130, 40))
        elif nome in ("cilindro", "cilindro_aberto"):
            d.rounded_rectangle((cx - S(170), cy - S(360), cx + S(170), cy + S(380)), int(S(80)), fill=(150, 160, 175))
            d.rectangle((cx - S(50), cy - S(450), cx + S(50), cy - S(360)), fill=(110, 115, 125)); d.rectangle((cx - S(120), cy - S(470), cx + S(120), cy - S(430)), fill=(200, 60, 60))
            ctext(d, cx, cy - S(60), "GÁS", fonte(MONT, int(S(90)), "Black Italic"), (60, 60, 70))
            if nome == "cilindro_aberto":
                d.rectangle((cx - S(170), cy + S(40), cx + S(170), cy + S(70)), fill=(30, 30, 35))
                for k in range(20):
                    x = cx - S(150) + (k * 37 % 300) * s; y = cy + S(80) + ((t * 300 + k * 40) % 300) * s
                    d.ellipse((x - S(14), y - S(14), x + S(14), y + S(14)), fill=(250, 250, 250))
            else:
                for k in range(3):
                    r_ = S(40) + ((t * 200 + k * 50) % 150) * s
                    d.arc((cx - r_, cy - S(410) - r_, cx + r_, cy - S(410) + r_), 200, 340, fill=(200, 210, 220), width=int(S(6)))
        elif nome == "frigideira":
            d.rectangle((cx + S(280), cy - S(30), cx + S(560), cy + S(30)), fill=(40, 40, 45))
            d.ellipse((cx - S(330), cy - S(220), cx + S(330), cy + S(220)), fill=(45, 45, 52))
            d.ellipse((cx - S(290), cy - S(185), cx + S(290), cy + S(185)), fill=(70, 70, 80))
            ex = cx - S(120) + S(220) * math.sin(t * 4)
            d.ellipse((ex - S(130), cy - S(100), ex + S(130), cy + S(100)), fill=(255, 255, 255))
            d.ellipse((ex - S(50), cy - S(50), ex + S(50), cy + S(50)), fill=(255, 190, 30))
            for k in range(3): d.line((ex - S(200) - k * S(30), cy - S(60) + k * S(60), ex - S(150) - k * S(30), cy - S(60) + k * S(60)), fill=(200, 200, 210), width=int(S(8)))
        elif nome in ("carrapicho", "carrapicho_zoom"):
            if nome == "carrapicho":
                rnd = random.Random(51)
                for i in range(9):
                    x = cx + rnd.uniform(-S(330), S(330)); y = cy + rnd.uniform(-S(300), S(300))
                    r_ = S(55)
                    d.ellipse((x - r_, y - r_, x + r_, y + r_), fill=(130, 100, 50))
                    for q in range(14):
                        a_ = q / 14 * 2 * math.pi + t
                        d.line((x + math.cos(a_) * r_ * .8, y + math.sin(a_) * r_ * .8, x + math.cos(a_) * r_ * 1.45, y + math.sin(a_) * r_ * 1.45), fill=(160, 125, 60), width=int(S(6)))
            else:
                d.ellipse((cx - S(400), cy - S(400), cx + S(400), cy + S(400)), fill=(235, 240, 230), outline=(40, 40, 40), width=int(S(30)))
                for q in range(5):
                    x = cx - S(240) + q * S(120); base = cy + S(250)
                    d.line((x, base, x, cy - S(150)), fill=(140, 105, 50), width=int(S(14)))
                    d.arc((x - S(50), cy - S(220), x + S(50), cy - S(120)), 180, 360, fill=(140, 105, 50), width=int(S(14)))
                    d.line((x + S(50), cy - S(170), x + S(50), cy - S(130)), fill=(140, 105, 50), width=int(S(14)))
                yl = cy - S(190) + S(30) * math.sin(t * 6)
                for q in range(4):
                    x = cx - S(180) + q * S(120)
                    d.arc((x - S(60), yl - S(260), x + S(60), yl + S(10)), 0, 180, fill=(80, 140, 220), width=int(S(12)))
        elif nome == "saquinho_cha":
            d.rounded_rectangle((cx - S(280), cy - S(80), cx + S(280), cy + S(360)), int(S(60)), fill=(250, 250, 250))
            d.arc((cx + S(220), cy + S(20), cx + S(420), cy + S(240)), 270, 90, fill=(250, 250, 250), width=int(S(36)))
            lv = cy - S(40)
            d.rectangle((cx - S(255), lv, cx + S(255), cy + S(330)), fill=(190, 120, 60))
            yb = cy - S(380) + S(380) * min(1, t * 1.6)
            d.line((cx + S(120), yb - S(300), cx + S(120), yb), fill=(200, 200, 200), width=int(S(5)))
            d.rectangle((cx + S(80), yb - S(360), cx + S(160), yb - S(300)), fill=(230, 60, 60))
            d.rounded_rectangle((cx - S(40), yb, cx + S(160), yb + S(220)), int(S(20)), fill=(245, 235, 210), outline=(210, 195, 160), width=int(S(5)))
            for k in range(3):
                x = cx - S(150) + k * S(120)
                d.line([(x + S(20) * math.sin(t * 10 + q + k), cy - S(140) - q * S(40)) for q in range(5)], fill=(230, 230, 230), width=int(S(10)))
        elif nome == "fita_crepe":
            # tira desenrolando + rolo
            L = S(220) + S(300) * min(1, t * 1.5)
            d.polygon([(cx + S(60), cy + S(160)), (cx + S(60) + L, cy + S(160) + L * .25), (cx + S(60) + L, cy + S(260) + L * .25), (cx + S(60), cy + S(260))], fill=(235, 215, 160))
            d.ellipse((cx - S(300), cy - S(260), cx + S(220), cy + S(260)), fill=(235, 215, 160), outline=(200, 175, 120), width=int(S(10)))
            d.ellipse((cx - S(160), cy - S(120), cx + S(80), cy + S(120)), fill=(150, 110, 70))
            d.ellipse((cx - S(130), cy - S(90), cx + S(50), cy + S(90)), fill=(40, 40, 50))
        elif nome == "carro" or nome == "carro_duas":
            y0 = cy - S(60) + S(8) * math.sin(t * 12)
            c1 = (230, 60, 60); c2 = (250, 250, 250) if nome == "carro_duas" else c1
            d.rounded_rectangle((cx - S(460), y0, cx + S(460), y0 + S(220)), int(S(60)), fill=c1)
            d.polygon([(cx - S(260), y0 + S(5)), (cx - S(160), y0 - S(170)), (cx + S(200), y0 - S(170)), (cx + S(300), y0 + S(5))], fill=c2)
            d.polygon([(cx - S(200), y0 - S(10)), (cx - S(130), y0 - S(135)), (cx + S(10), y0 - S(135)), (cx + S(10), y0 - S(10))], fill=(150, 200, 230))
            d.polygon([(cx + S(50), y0 - S(10)), (cx + S(50), y0 - S(135)), (cx + S(180), y0 - S(135)), (cx + S(240), y0 - S(10))], fill=(150, 200, 230))
            if nome == "carro_duas":
                d.line((cx - S(460), y0 + S(5), cx + S(460), y0 + S(5)), fill=(235, 215, 160), width=int(S(26)))
            for x in (cx - S(270), cx + S(270)):
                d.ellipse((x - S(100), y0 + S(130), x + S(100), y0 + S(330)), fill=(30, 30, 35)); d.ellipse((x - S(45), y0 + S(185), x + S(45), y0 + S(275)), fill=(170, 170, 180))
        elif nome == "poco_petroleo":
            a = math.sin(t * 8) * .25
            d.polygon([(cx - S(80), cy + S(350)), (cx, cy - S(150)), (cx + S(80), cy + S(350))], fill=(60, 60, 70))
            bx = math.cos(a) * S(300); by = math.sin(a) * S(300)
            d.line((cx - bx, cy - S(150) - by, cx + bx, cy - S(150) + by), fill=(40, 40, 45), width=int(S(50)))
            hx, hy = cx + bx, cy - S(150) + by
            d.pieslice((hx - S(40), hy - S(110), hx + S(120), hy + S(110)), 270, 90, fill=(240, 200, 40))
            d.line((hx + S(60), hy + S(100), hx + S(60), cy + S(350)), fill=(120, 120, 130), width=int(S(10)))
            d.rectangle((cx - S(420), cy + S(350), cx + S(420), cy + S(400)), fill=(90, 70, 50))
            for k in range(4):
                gx = hx + S(60) + S(30) * math.sin(t * 6 + k); gy = cy + S(380) - k * S(10)
                d.ellipse((gx - S(30), gy - S(20), gx + S(30), gy + S(20)), fill=(20, 20, 20))
        elif nome == "pote":
            d.rounded_rectangle((cx - S(260), cy - S(170), cx + S(260), cy + S(330)), int(S(70)), fill=(225, 235, 240), outline=(190, 200, 210), width=int(S(8)))
            d.rounded_rectangle((cx - S(280), cy - S(260), cx + S(280), cy - S(150)), int(S(30)), fill=(60, 110, 200))
            d.rounded_rectangle((cx - S(230), cy - S(120), cx + S(230), cy + S(290)), int(S(50)), fill=(250, 240, 190))
            d.ellipse((cx - S(150), cy - S(60) + S(10) * math.sin(t * 9), cx - S(40), cy), fill=(255, 255, 240))
        elif nome == "tomate":
            r = S(260) * (1 + .04 * math.sin(t * 14))
            d.ellipse((cx - r * 1.1, cy - r, cx + r * 1.1, cy + r), fill=(225, 45, 40))
            d.ellipse((cx - r * .6, cy - r * .7, cx - r * .25, cy - r * .35), fill=(255, 120, 110))
            for k in range(5):
                ang = k * 2 * math.pi / 5 - math.pi / 2
                d.polygon([(cx, cy - r), (cx + math.cos(ang - .3) * S(60), cy - r + math.sin(ang - .3) * S(40)), (cx + math.cos(ang) * S(150), cy - r + math.sin(ang) * S(70)), (cx + math.cos(ang + .3) * S(60), cy - r + math.sin(ang + .3) * S(40))], fill=(60, 150, 60))
            d.line((cx, cy - r, cx + S(20), cy - r - S(90)), fill=(60, 150, 60), width=int(S(22)))
        elif nome == "mao_raiox":
            # chapa escura com ossos da mão e um anel
            d.rounded_rectangle((cx - S(330), cy - S(400), cx + S(330), cy + S(400)), int(S(30)), fill=(15, 25, 45), outline=(90, 140, 200), width=int(S(8)))
            gl = int(200 + 55 * math.sin(t * 9))
            osso = (gl, min(255, gl + 20), 255)
            d.rounded_rectangle((cx - S(120), cy + S(60), cx + S(120), cy + S(380)), int(S(40)), outline=osso, width=int(S(14)))
            for k, (dx, ln, ang) in enumerate([(-150, 230, -.35), (-70, 300, -.1), (10, 320, 0), (90, 290, .1), (165, 220, .35)]):
                x0 = cx + S(dx * .55); y0 = cy + S(80)
                for q in range(3):
                    l = S(ln) / 3.2
                    x1 = x0 + math.sin(ang) * l; y1 = y0 - math.cos(ang) * l
                    d.line((x0, y0, x1, y1), fill=osso, width=int(S(26 - q * 4)))
                    d.ellipse((x1 - S(16), y1 - S(16), x1 + S(16), y1 + S(16)), fill=osso)
                    x0, y0 = x1 + math.sin(ang) * S(10), y1 - math.cos(ang) * S(10)
                if k == 3:
                    ry = cy + S(80) - S(ln) / 3.2 * 1.1
                    rx = cx + S(dx * .55) + math.sin(ang) * S(ln) / 3.2 * 1.1
                    d.ellipse((rx - S(36), ry - S(16), rx + S(36), ry + S(16)), outline=(255, 210, 60), width=int(S(12)))
            d.line((cx - S(330), cy - S(400) + (t * 2 % 1) * S(800), cx + S(330), cy - S(400) + (t * 2 % 1) * S(800)), fill=(120, 200, 255), width=int(S(6)))
        elif nome in ("fita_silver", "fita_verde"):
            cor = (185, 190, 198) if nome == "fita_silver" else (95, 120, 70)
            esc = tuple(max(0, c - 50) for c in cor)
            L = S(220) + S(300) * min(1, t * 1.5)
            d.polygon([(cx + S(60), cy + S(160)), (cx + S(60) + L, cy + S(160) + L * .25), (cx + S(60) + L, cy + S(260) + L * .25), (cx + S(60), cy + S(260))], fill=cor)
            for k in range(6):
                xx = cx + S(80) + k * L / 6
                d.line((xx, cy + S(165) + (xx - cx - S(60)) * .25, xx, cy + S(255) + (xx - cx - S(60)) * .25), fill=esc, width=int(S(3)))
            d.ellipse((cx - S(300), cy - S(260), cx + S(220), cy + S(260)), fill=cor, outline=esc, width=int(S(10)))
            d.ellipse((cx - S(160), cy - S(120), cx + S(80), cy + S(120)), fill=(150, 110, 70))
            d.ellipse((cx - S(130), cy - S(90), cx + S(50), cy + S(90)), fill=(40, 40, 50))
        elif nome == "caixa_municao":
            y0 = cy - S(200) + S(6) * math.sin(t * 10)
            d.rectangle((cx - S(380), y0, cx + S(380), y0 + S(420)), fill=(85, 105, 60), outline=(50, 65, 35), width=int(S(10)))
            d.rectangle((cx - S(400), y0 - S(60), cx + S(400), y0 + S(20)), fill=(70, 90, 50))
            d.rounded_rectangle((cx - S(90), y0 - S(110), cx + S(90), y0 - S(60)), int(S(20)), outline=(40, 40, 40), width=int(S(16)))
            # fita de papel rasgando
            rasgo = min(1, t * 1.5)
            d.rectangle((cx - S(400), y0 - S(10), cx - S(400) + S(800) * (1 - rasgo * .5), y0 + S(50)), fill=(220, 200, 150))
            d.polygon([(cx - S(400) + S(800) * (1 - rasgo * .5), y0 - S(10)), (cx - S(370) + S(800) * (1 - rasgo * .5), y0 + S(20)), (cx - S(400) + S(800) * (1 - rasgo * .5), y0 + S(50))], fill=(200, 180, 130))
            ctext(d, cx, y0 + S(240), "MUNIÇÃO", fonte(MONT, int(S(90)), "Black"), (230, 225, 180))
        elif nome == "sol":
            r = S(190) * (1 + .05 * math.sin(t * 10))
            for k in range(12):
                a = k * math.pi / 6 + t * .8
                d.line((cx + math.cos(a) * r * 1.25, cy + math.sin(a) * r * 1.25, cx + math.cos(a) * r * 1.9, cy + math.sin(a) * r * 1.9), fill=(255, 200, 40), width=int(S(30)))
            d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 215, 50), outline=(255, 160, 30), width=int(S(12)))
        elif nome == "montanha":
            d.polygon([(cx - S(450), cy + S(350)), (cx - S(60), cy - S(330)), (cx + S(450), cy + S(350))], fill=(110, 120, 140))
            d.polygon([(cx - S(170), cy - S(140)), (cx - S(60), cy - S(330)), (cx + S(60), cy - S(130)), (cx - S(30), cy - S(170)), (cx - S(100), cy - S(110))], fill=(245, 250, 255))
            d.polygon([(cx + S(80), cy + S(350)), (cx + S(300), cy - S(60)), (cx + S(520), cy + S(350))], fill=(90, 100, 120))
            sx = cx + S(260); sy = cy - S(300)
            d.ellipse((sx - S(90), sy - S(90), sx + S(90), sy + S(90)), fill=(255, 210, 50))
            for k in range(8):
                a = k * math.pi / 4 + t
                d.line((sx + math.cos(a) * S(115), sy + math.sin(a) * S(115), sx + math.cos(a) * S(170), sy + math.sin(a) * S(170)), fill=(255, 200, 40), width=int(S(16)))
        elif nome in ("cotonete", "palito_algodao"):
            ang = math.sin(t * 5) * .15
            L = S(380)
            dx, dy = math.cos(ang + .5) * L, math.sin(ang + .5) * L
            haste = (240, 240, 245) if nome == "cotonete" else (200, 160, 100)
            d.line((cx - dx, cy - dy, cx + dx, cy + dy), fill=haste, width=int(S(34)))
            for sgn in (-1, 1):
                px, py = cx + sgn * dx, cy + sgn * dy
                rr = S(70)
                d.ellipse((px - rr, py - rr * 1.25, px + rr, py + rr * 1.25), fill=(250, 250, 255), outline=(215, 220, 230), width=int(S(6)))
                d.ellipse((px - rr * .45, py - rr * .8, px, py - rr * .3), fill=(255, 255, 255))
        elif nome == "orelha":
            d.ellipse((cx - S(230), cy - S(330), cx + S(230), cy + S(330)), fill=(235, 180, 150), outline=(190, 130, 110), width=int(S(12)))
            d.arc((cx - S(150), cy - S(240), cx + S(170), cy + S(200)), 200, 80, fill=(190, 130, 110), width=int(S(26)))
            d.ellipse((cx - S(50), cy - S(30), cx + S(60), cy + S(90)), fill=(110, 60, 50))
            # cotonete entrando
            ent = S(60) * math.sin(t * 6)
            d.line((cx + S(10) + ent, cy + S(30), cx + S(420) + ent, cy + S(260)), fill=(240, 240, 245), width=int(S(24)))
            d.ellipse((cx + S(380) + ent, cy + S(210), cx + S(470) + ent, cy + S(310)), fill=(250, 250, 255))
            d.text((cx - S(380), cy - S(380)), "X", font=fonte(MONT, int(S(150)), "Black"), fill=(235, 50, 50))
        elif nome == "parabrisa":
            # para-brisa trapezoidal com moldura; rachaduras em teia que crescem, mas o vidro fica no lugar
            d.polygon([(cx - S(420), cy + S(220)), (cx - S(300), cy - S(220)), (cx + S(300), cy - S(220)), (cx + S(420), cy + S(220))], fill=(60, 65, 75))
            d.polygon([(cx - S(380), cy + S(195)), (cx - S(275), cy - S(195)), (cx + S(275), cy - S(195)), (cx + S(380), cy + S(195))], fill=(170, 215, 240))
            d.polygon([(cx - S(240), cy - S(170)), (cx - S(150), cy - S(170)), (cx - S(300), cy + S(160)), (cx - S(350), cy + S(160))], fill=(215, 240, 255))
            px, py = cx + S(90), cy - S(20)
            g = 0.55 + 0.45 * min(1, t * 1.6)
            for k in range(9):
                a = k * 2 * math.pi / 9 + .3
                L = S(230) * g * (0.7 + 0.3 * ((k * 7) % 3) / 2)
                mx, my = px + math.cos(a) * L * .5 + S(12) * math.sin(k), py + math.sin(a) * L * .5
                d.line((px, py, mx, my, px + math.cos(a) * L, py + math.sin(a) * L), fill=(255, 255, 255), width=int(S(5)))
            for rr in (S(60), S(130)):
                rr2 = rr * g
                if rr2 > 2: d.ellipse((px - rr2, py - rr2 * .8, px + rr2, py + rr2 * .8), outline=(255, 255, 255), width=int(S(4)))
            d.rectangle((cx - S(460), cy + S(220), cx + S(460), cy + S(290)), fill=(200, 40, 50))
        elif nome == "frasco_rachado":
            q = min(1, t * 2)
            yq = cy - S(160) + S(160) * q
            d.polygon([(cx - S(60), yq - S(330)), (cx + S(60), yq - S(330)), (cx + S(60), yq - S(120)), (cx + S(260), yq + S(300)),
                       (cx - S(260), yq + S(300)), (cx - S(60), yq - S(120))], fill=(225, 240, 245), outline=(255, 255, 255))
            d.polygon([(cx - S(230), yq + S(230)), (cx + S(230), yq + S(230)), (cx + S(255), yq + S(295)), (cx - S(255), yq + S(295))], fill=(240, 220, 160))
            d.rectangle((cx - S(450), cy + S(300), cx + S(450), cy + S(330)), fill=(120, 90, 60))
            if q >= 1:
                for (x1, y1, x2, y2, x3, y3) in [(-40, -60, 40, 40, 140, 120), (20, -200, -60, -40, -140, 160), (-20, 0, 120, 60, 200, 240), (0, -120, -150, 80, -220, 260)]:
                    d.line((cx + S(x1), yq + S(y1), cx + S(x2), yq + S(y2), cx + S(x3), yq + S(y3)), fill=(90, 110, 130), width=int(S(6)))
        elif nome == "chiclete":
            # tablete de goma + bola de chiclete crescendo
            for k in range(3):
                x0 = cx - S(380) + k * S(70)
                d.rounded_rectangle((x0, cy + S(60) - k * S(30), x0 + S(320), cy + S(150) - k * S(30)), int(S(18)), fill=(255, 150, 190), outline=(200, 90, 140), width=int(S(6)))
            r = S(110) + S(160) * (0.5 + 0.5 * math.sin(t * 5))
            bx, by = cx + S(170), cy - S(120)
            d.ellipse((bx - r, by - r, bx + r, by + r), fill=(255, 120, 175), outline=(220, 80, 140), width=int(S(8)))
            d.ellipse((bx - r * .5, by - r * .6, bx - r * .1, by - r * .25), fill=(255, 200, 225))
        elif nome == "pneu":
            ang = t * 4
            d.ellipse((cx - S(330), cy - S(330), cx + S(330), cy + S(330)), fill=(35, 35, 40))
            for k in range(16):
                a = ang + k * math.pi / 8
                d.line((cx + math.cos(a) * S(250), cy + math.sin(a) * S(250), cx + math.cos(a) * S(325), cy + math.sin(a) * S(325)), fill=(70, 70, 78), width=int(S(22)))
            d.ellipse((cx - S(180), cy - S(180), cx + S(180), cy + S(180)), fill=(190, 195, 205), outline=(120, 125, 135), width=int(S(10)))
            for k in range(5):
                a = ang + k * 2 * math.pi / 5
                d.ellipse((cx + math.cos(a) * S(100) - S(22), cy + math.sin(a) * S(100) - S(22), cx + math.cos(a) * S(100) + S(22), cy + math.sin(a) * S(100) + S(22)), fill=(90, 95, 105))
        elif nome == "talheres":
            brilho = int(40 * (0.5 + 0.5 * math.sin(t * 8)))
            met = (190 + brilho // 2, 198 + brilho // 2, 210 + brilho // 2)
            esc = (120, 128, 140)
            # garfo
            d.rounded_rectangle((cx - S(250), cy - S(60), cx - S(200), cy + S(380)), int(S(22)), fill=met, outline=esc, width=int(S(4)))
            d.rounded_rectangle((cx - S(300), cy - S(200), cx - S(150), cy - S(40)), int(S(30)), fill=met, outline=esc, width=int(S(4)))
            for k in range(4):
                d.rectangle((cx - S(296) + k * S(40), cy - S(380), cx - S(276) + k * S(40), cy - S(180)), fill=met, outline=esc)
            # faca
            d.rounded_rectangle((cx + S(170), cy + S(40), cx + S(240), cy + S(380)), int(S(22)), fill=met, outline=esc, width=int(S(4)))
            d.polygon([(cx + S(170), cy + S(50)), (cx + S(170), cy - S(380)), (cx + S(250), cy - S(300)), (cx + S(250), cy + S(50))], fill=met, outline=esc)
            d.line((cx + S(200), cy - S(320), cx + S(200), cy + S(20)), fill=(255, 255, 255), width=int(S(8)))
            # brilho
            sx, sy = cx + S(20), cy - S(260) + S(40) * math.sin(t * 6)
            for a in range(4):
                aa = a * math.pi / 2
                d.line((sx, sy, sx + math.cos(aa) * S(50), sy + math.sin(aa) * S(50)), fill=(255, 255, 255), width=int(S(8)))
        elif nome == "pao":
            d.ellipse((cx - S(360), cy - S(170), cx + S(360), cy + S(210)), fill=(205, 140, 70), outline=(150, 95, 45), width=int(S(10)))
            d.ellipse((cx - S(300), cy - S(140), cx + S(300), cy + S(120)), fill=(225, 165, 90))
            for k in range(3):
                d.arc((cx - S(220) + k * S(150), cy - S(120), cx - S(80) + k * S(150), cy + S(40)), 200, 340, fill=(160, 100, 50), width=int(S(12)))
            # brilhos de doce
            for k in range(7):
                a = k * 0.9 + t * 3
                x = cx + math.cos(a) * S(300); y = cy - S(250) + math.sin(a * 1.3) * S(60)
                rr = S(14) + S(8) * math.sin(t * 9 + k)
                d.polygon([(x, y - rr * 2), (x + rr * .6, y), (x, y + rr * 2), (x - rr * .6, y)], fill=(255, 235, 120))
        elif nome == "adocante":
            # caixinha de adoçante em pastilhas, sem marca
            d.rounded_rectangle((cx - S(200), cy - S(320), cx + S(200), cy + S(260)), int(S(30)), fill=(250, 250, 245), outline=(200, 200, 195), width=int(S(8)))
            d.rectangle((cx - S(200), cy - S(140), cx + S(200), cy - S(20)), fill=(80, 180, 120))
            ctext(d, cx, cy - S(80), "DOCE", fonte(MONT, int(S(80)), "Black Italic"), (255, 255, 255))
            for k in range(6):
                yy = cy + S(320) - ((t * 500 + k * 120) % 300) * s * .4
                xx = cx - S(260) + k * S(105)
                d.ellipse((xx - S(30), yy - S(30), xx + S(30), yy + S(30)), fill=(255, 255, 255), outline=(190, 190, 190), width=int(S(4)))
        elif nome == "fosforo":
            # palito com chama tremulando
            cy = cy + S(110)
            d.rounded_rectangle((cx - S(26), cy - S(150), cx + S(26), cy + S(380)), int(S(14)), fill=(225, 190, 130), outline=(170, 130, 80), width=int(S(4)))
            d.ellipse((cx - S(55), cy - S(240), cx + S(55), cy - S(110)), fill=(170, 40, 40), outline=(120, 25, 25), width=int(S(5)))
            fl = 1 + 0.12 * math.sin(t * 22) + 0.06 * math.sin(t * 37)
            for k, (r, cor) in enumerate([(130, (255, 140, 30)), (95, (255, 200, 60)), (55, (255, 245, 190))]):
                rr = S(r) * fl
                topo = cy - S(240) - rr * 2.2
                d.polygon([(cx - rr, cy - S(220)), (cx + rr, cy - S(220)), (cx + rr * 0.15 * math.sin(t * 15), topo)], fill=cor)
                d.ellipse((cx - rr, cy - S(220) - rr, cx + rr, cy - S(220) + rr), fill=cor)
        elif nome == "fogao":
            # fogão a lenha barrigudo, brasa pulsando
            ferro = (60, 62, 70); esc = (30, 30, 36)
            d.rectangle((cx - S(40), cy - S(420), cx + S(40), cy - S(250)), fill=ferro, outline=esc, width=int(S(5)))
            d.ellipse((cx - S(230), cy - S(270), cx + S(230), cy + S(230)), fill=ferro, outline=esc, width=int(S(8)))
            d.rectangle((cx - S(250), cy + S(200), cx + S(250), cy + S(250)), fill=esc)
            for px in (-200, 170):
                d.rectangle((cx + S(px), cy + S(250), cx + S(px + 30), cy + S(360)), fill=esc)
            br = int(60 * (0.5 + 0.5 * math.sin(t * 10)))
            d.rounded_rectangle((cx - S(110), cy - S(40), cx + S(110), cy + S(110)), int(S(20)), fill=(200 + br // 2, 70 + br, 20), outline=esc, width=int(S(6)))
            for k in range(3):
                yy = cy - S(450) - S(70) * k - S(60) * ((t * 2) % 1)
                d.ellipse((cx - S(40) + S(20) * math.sin(t * 5 + k), yy - S(30), cx + S(40) + S(20) * math.sin(t * 5 + k), yy + S(30)), fill=(150, 150, 160))
        elif nome == "picole":
            # picolé com mordida e gota
            d.rounded_rectangle((cx - S(26), cy + S(120), cx + S(26), cy + S(400)), int(S(16)), fill=(225, 190, 130), outline=(170, 130, 80), width=int(S(4)))
            d.rounded_rectangle((cx - S(150), cy - S(330), cx + S(150), cy + S(170)), int(S(120)), fill=(240, 80, 110), outline=(180, 40, 70), width=int(S(6)))
            d.rounded_rectangle((cx - S(150), cy - S(330), cx + S(150), cy - S(150)), int(S(120)), fill=(250, 200, 80))
            d.line((cx - S(90), cy - S(250), cx - S(90), cy + S(80)), fill=(255, 170, 190), width=int(S(18)))
            gy = cy + S(180) + S(160) * ((t * 1.5) % 1)
            d.ellipse((cx + S(90), gy - S(22), cx + S(120), gy + S(22)), fill=(240, 80, 110))
        elif nome == "estomago":
            # estômago com ondinhas de azia
            pulso = 1 + 0.05 * math.sin(t * 9)
            d.ellipse((cx - S(260) * pulso, cy - S(160) * pulso, cx + S(200) * pulso, cy + S(260) * pulso), fill=(235, 130, 140), outline=(170, 70, 85), width=int(S(8)))
            d.rounded_rectangle((cx - S(250), cy - S(380), cx - S(170), cy - S(80)), int(S(35)), fill=(235, 130, 140), outline=(170, 70, 85), width=int(S(8)))
            d.rounded_rectangle((cx + S(120), cy + S(120), cx + S(330), cy + S(190)), int(S(30)), fill=(235, 130, 140), outline=(170, 70, 85), width=int(S(8)))
            for k in range(3):
                yy = cy - S(20) + S(80) * k
                pts = [(cx - S(160) + S(30) * j, yy + S(18) * math.sin(j * 1.3 + t * 12)) for j in range(11)]
                d.line(pts, fill=(255, 220, 80), width=int(S(10)))
        elif nome == "escova":
            # escova de dente inclinada com cerdas e espuma
            ang = -0.35 + 0.08 * math.sin(t * 10)
            ca, sa = math.cos(ang), math.sin(ang)
            def R(x, y): return (cx + S(x) * ca - S(y) * sa, cy + S(x) * sa + S(y) * ca)
            d.polygon([R(-380, -30), R(220, -30), R(220, 30), R(-380, 30)], fill=(80, 170, 230), outline=(30, 100, 160))
            d.polygon([R(220, -40), R(400, -40), R(400, 30), R(220, 30)], fill=(80, 170, 230), outline=(30, 100, 160))
            for k in range(8):
                x0 = 230 + k * 21
                d.polygon([R(x0, -40), R(x0 + 15, -40), R(x0 + 15, -150), R(x0, -150)], fill=(245, 245, 250))
            for k in range(5):
                bx, by = R(260 + k * 35, -170 - 20 * math.sin(t * 6 + k))
                r = S(22 + 6 * k % 3)
                d.ellipse((bx - r, by - r, bx + r, by + r), fill=(255, 255, 255), outline=(200, 220, 240), width=int(S(3)))
        elif nome == "osso":
            # osso branco com furinhos
            sc = 1 + 0.04 * math.sin(t * 8)
            d.rounded_rectangle((cx - S(300) * sc, cy - S(45), cx + S(300) * sc, cy + S(45)), int(S(40)), fill=(240, 232, 210), outline=(170, 155, 120), width=int(S(6)))
            for sx in (-1, 1):
                for sy in (-1, 1):
                    ex, ey = cx + sx * S(300) * sc, cy + sy * S(55)
                    d.ellipse((ex - S(75), ey - S(75), ex + S(75), ey + S(75)), fill=(240, 232, 210), outline=(170, 155, 120), width=int(S(6)))
            d.rounded_rectangle((cx - S(300) * sc, cy - S(40), cx + S(300) * sc, cy + S(40)), int(S(35)), fill=(240, 232, 210))
            n = int(1 + t * 6) % 7
            for k in range(n):
                hx = cx + S(120) + S(28) * k
                d.ellipse((hx - S(9), cy - S(9), hx + S(9), cy + S(9)), fill=(90, 70, 50))
        elif nome == "geleca":
            # massinha cor-de-rosa sendo esticada entre duas bolas
            est = 0.6 + 0.4 * math.sin(t * 6)
            lx, rx = cx - S(140) - S(160) * est, cx + S(140) + S(160) * est
            for x0 in (lx, rx):
                d.ellipse((x0 - S(130), cy - S(130), x0 + S(130), cy + S(130)), fill=(245, 140, 110), outline=(200, 90, 70), width=int(S(6)))
            esp = S(70) * (1.2 - est * 0.8)
            d.polygon([(lx, cy - esp), (rx, cy - esp), (rx, cy + esp), (lx, cy + esp)], fill=(245, 140, 110))
            d.ellipse((lx - S(70), cy - S(90), lx - S(20), cy - S(50)), fill=(255, 200, 180))
        elif nome == "caixa_areia":
            # caixa de areia com grãos e pazinha
            d.polygon([(cx - S(380), cy - S(60)), (cx + S(380), cy - S(60)), (cx + S(320), cy + S(260)), (cx - S(320), cy + S(260))], fill=(90, 160, 200), outline=(40, 90, 130))
            d.ellipse((cx - S(360), cy - S(130), cx + S(360), cy + S(10)), fill=(225, 200, 150), outline=(180, 150, 100), width=int(S(5)))
            random.seed(7)
            for k in range(60):
                gx = cx + random.uniform(-300, 300) * S(1)
                gy = cy - S(60) + random.uniform(-45, 45) * S(1)
                d.ellipse((gx - S(6), gy - S(6), gx + S(6), gy + S(6)), fill=(160, 130, 90))
            py = cy - S(250) - S(40) * math.sin(t * 7)
            d.rounded_rectangle((cx + S(150), py, cx + S(190), py + S(230)), int(S(12)), fill=(240, 90, 90))
            d.rounded_rectangle((cx + S(90), py + S(200), cx + S(250), py + S(300)), int(S(18)), fill=(240, 90, 90))
        elif nome == "saco_argila":
            # saco de argila pingando bolinhas cinzas (absorvente industrial)
            d.rounded_rectangle((cx - S(220), cy - S(300), cx + S(220), cy + S(280)), int(S(40)), fill=(205, 185, 150), outline=(140, 115, 80), width=int(S(7)))
            d.rectangle((cx - S(150), cy - S(120), cx + S(150), cy + S(60)), fill=(240, 230, 210))
            d.rectangle((cx - S(110), cy - S(70), cx + S(110), cy - S(50)), fill=(140, 115, 80))
            d.rectangle((cx - S(110), cy - S(10), cx + S(60), cy + S(10)), fill=(140, 115, 80))
            for k in range(6):
                fy = cy + S(300) + S(160) * ((t * 2 + k / 6) % 1)
                fx = cx - S(100) + S(40) * k
                d.ellipse((fx - S(12), fy - S(12), fx + S(12), fy + S(12)), fill=(150, 150, 150))
        elif nome == "casquinha":
            # casquinha com duas bolas de sorvete (linhas recortadas dentro do cone)
            cy = cy + S(130)
            cone = [(cx - S(170), cy - S(40)), (cx + S(170), cy - S(40)), (cx, cy + S(420))]
            d.polygon(cone, fill=(220, 160, 80))
            camada = Image.new("RGBA", im.size, (0, 0, 0, 0)); dl = ImageDraw.Draw(camada)
            for k in range(-5, 6):
                dl.line((cx + S(60) * k - S(150), cy - S(40), cx + S(60) * k + S(150), cy + S(420)), fill=(170, 115, 50, 255), width=int(S(5)))
                dl.line((cx + S(60) * k + S(150), cy - S(40), cx + S(60) * k - S(150), cy + S(420)), fill=(170, 115, 50, 255), width=int(S(5)))
            mask = Image.new("L", im.size, 0); ImageDraw.Draw(mask).polygon(cone, fill=255)
            from PIL import ImageChops
            camada.putalpha(ImageChops.multiply(camada.getchannel("A"), mask))
            im.paste(camada, (0, 0), camada); d = ImageDraw.Draw(im)
            d.polygon(cone, outline=(160, 105, 40))
            bob = S(10) * math.sin(t * 8)
            d.ellipse((cx - S(190), cy - S(260) + bob, cx + S(190), cy + S(20) + bob), fill=(250, 235, 200), outline=(210, 190, 150), width=int(S(5)))
            d.ellipse((cx - S(160), cy - S(470) + bob, cx + S(160), cy - S(190) + bob), fill=(240, 120, 160), outline=(190, 80, 120), width=int(S(5)))
            d.ellipse((cx - S(90), cy - S(430) + bob, cx - S(40), cy - S(390) + bob), fill=(255, 190, 210))
        elif nome == "waffle":
            # waffle plano que vai enrolando
            w = S(380) * (1 - 0.5 * min(1, t * 1.4))
            d.rounded_rectangle((cx - w, cy - S(300), cx + w, cy + S(300)), int(S(30)), fill=(225, 170, 90), outline=(160, 110, 40), width=int(S(7)))
            for k in range(1, 6):
                yy = cy - S(300) + k * S(100)
                d.line((cx - w, yy, cx + w, yy), fill=(170, 120, 55), width=int(S(6)))
            nx = max(2, int(w / S(90)))
            for k in range(-nx, nx + 1):
                d.line((cx + k * S(90), cy - S(300), cx + k * S(90), cy + S(300)), fill=(170, 120, 55), width=int(S(6)))
        elif nome == "fralda":
            # fralda dobrada (formato de calcinha) com botões de pressão, balançando
            bob = S(12) * math.sin(t * 7)
            y0 = cy - S(200) + bob
            corpo = [(cx - S(360), y0), (cx + S(360), y0), (cx + S(300), y0 + S(170)), (cx + S(120), y0 + S(400)), (cx - S(120), y0 + S(400)), (cx - S(300), y0 + S(170))]
            d.polygon(corpo, fill=(245, 248, 252), outline=(170, 190, 215))
            d.line(corpo + [corpo[0]], fill=(170, 190, 215), width=int(S(8)))
            d.rectangle((cx - S(360), y0, cx + S(360), y0 + S(60)), fill=(150, 200, 240))
            for k in (-1, 1):
                d.ellipse((cx + k * S(290) - S(22), y0 + S(8), cx + k * S(290) + S(22), y0 + S(52)), fill=(240, 240, 240), outline=(120, 140, 160), width=int(S(4)))
            for k in range(-2, 3):
                d.ellipse((cx + k * S(90) - S(14), y0 + S(180), cx + k * S(90) + S(14), y0 + S(208)), fill=(255, 200, 120))
        elif nome == "marshmallow":
            # três marshmallows cilíndricos fofos, um pulando
            for k, (dx, dy) in enumerate([(-S(220), S(120)), (S(220), S(120)), (0, -S(120))]):
                pulo = S(40) * abs(math.sin(t * 6 + k)) if k == 2 else 0
                x, y = cx + dx, cy + dy - pulo
                d.rounded_rectangle((x - S(170), y - S(110), x + S(170), y + S(130)), int(S(70)), fill=(250, 248, 242), outline=(215, 205, 190), width=int(S(6)))
                d.ellipse((x - S(170), y - S(160), x + S(170), y - S(60)), fill=(255, 253, 248), outline=(215, 205, 190), width=int(S(6)))
                d.ellipse((x - S(60), y - S(130), x + S(10), y - S(100)), fill=(255, 225, 235))
        elif nome == "flor_malva":
            # planta de malva: caule, folhas e flores rosadas que abrem
            d.line((cx, cy + S(450), cx, cy - S(250)), fill=(70, 140, 70), width=int(S(16)))
            for k in (-1, 1):
                d.ellipse((cx + k * S(30) - S(120) + k * S(90), cy + S(150), cx + k * S(30) + S(120) + k * S(90), cy + S(250)), fill=(90, 170, 90))
            ab = 0.6 + 0.4 * min(1, t * 2)
            for (fx, fy) in [(0, -S(300)), (-S(180), -S(80)), (S(180), S(20))]:
                x, y = cx + fx, cy + fy
                if fx: d.line((cx, y + S(60), x, y), fill=(70, 140, 70), width=int(S(10)))
                for a in range(5):
                    ang = a * 2 * math.pi / 5 + t
                    px, py = x + S(75) * ab * math.cos(ang), y + S(75) * ab * math.sin(ang)
                    d.ellipse((px - S(60) * ab, py - S(60) * ab, px + S(60) * ab, py + S(60) * ab), fill=(240, 170, 200))
                d.ellipse((x - S(30), y - S(30), x + S(30), y + S(30)), fill=(200, 80, 130))
        elif nome == "xicara":
            # xícara de café com fumaça ondulando
            d.ellipse((cx - S(330), cy + S(230), cx + S(330), cy + S(330)), fill=(235, 230, 220), outline=(180, 170, 160), width=int(S(5)))
            d.rounded_rectangle((cx - S(240), cy - S(150), cx + S(240), cy + S(260)), int(S(60)), fill=(250, 250, 248), outline=(180, 170, 160), width=int(S(6)))
            d.ellipse((cx - S(240), cy - S(190), cx + S(240), cy - S(110)), fill=(110, 65, 35), outline=(180, 170, 160), width=int(S(6)))
            d.ellipse((cx + S(200), cy - S(80), cx + S(380), cy + S(140)), outline=(250, 250, 248), width=int(S(36)))
            for k in (-1, 0, 1):
                pts = [(cx + k * S(110) + S(30) * math.sin(j * 0.9 + t * 8 + k), cy - S(230) - j * S(40)) for j in range(5)]
                d.line(pts, fill=(235, 235, 235), width=int(S(14)))
        elif nome == "tecido_roxo":
            # rolo de tecido roxo que vai desenrolando
            ext = S(400) + S(200) * min(1, t * 1.5)
            d.rectangle((cx - S(250), cy - S(200), cx - S(250) + ext + S(150), cy + S(200)), fill=(130, 60, 160))
            for k in range(1, 8):
                xx = cx - S(250) + k * S(80)
                if xx < cx - S(250) + ext + S(150): d.line((xx, cy - S(200), xx, cy + S(200)), fill=(150, 80, 180), width=int(S(5)))
            d.ellipse((cx - S(400), cy - S(220), cx - S(160), cy + S(220)), fill=(110, 45, 140), outline=(80, 30, 110), width=int(S(6)))
            d.ellipse((cx - S(310), cy - S(50), cx - S(250), cy + S(50)), fill=(60, 20, 80))
        elif nome == "curativo":
            # curativo adesivo genérico (cor de pele, gaze no meio, furinhos), girando de leve
            ang = math.radians(-20 + 10 * math.sin(t * 4))
            ca, sa = math.cos(ang), math.sin(ang)
            def R(x, y): return (cx + x * ca - y * sa, cy + x * sa + y * ca)
            L, A = S(420), S(130)
            d.polygon([R(-L, -A), R(L, -A), R(L, A), R(-L, A)], fill=(235, 190, 150))
            for k in (-1, 1):
                ex = k * L
                d.ellipse((R(ex, 0)[0] - A, R(ex, 0)[1] - A, R(ex, 0)[0] + A, R(ex, 0)[1] + A), fill=(235, 190, 150))
            g = S(150)
            d.polygon([R(-g, -A * .8), R(g, -A * .8), R(g, A * .8), R(-g, A * .8)], fill=(250, 245, 240))
            for i in range(-3, 4):
                for j in (-1, 0, 1):
                    for base_x in (-S(290), S(290)):
                        px, py = R(base_x + i * S(25), j * S(45))
                        d.ellipse((px - S(6), py - S(6), px + S(6), py + S(6)), fill=(205, 155, 115))
        elif nome == "rolo_filme":
            # rolo de filme plástico transparente desenrolando sobre uma tigela
            d.pieslice((cx - S(300), cy + S(20), cx + S(300), cy + S(420)), 0, 180, fill=(230, 120, 80))
            ext = S(150) + S(250) * min(1, t * 1.6)
            d.polygon([(cx - S(300), cy - S(260)), (cx + S(300), cy - S(260)), (cx + S(320), cy - S(260) + ext), (cx - S(320), cy - S(260) + ext)], fill=(200, 230, 245))
            d.line((cx - S(320), cy - S(260) + ext, cx + S(320), cy - S(260) + ext), fill=(240, 250, 255), width=int(S(6)))
            for k in range(3):
                x = cx - S(200) + k * S(160)
                d.line((x, cy - S(220), x + S(50), cy - S(260) + ext - S(20)), fill=(240, 250, 255), width=int(S(5)))
            d.rounded_rectangle((cx - S(340), cy - S(340), cx + S(340), cy - S(240)), int(S(45)), fill=(225, 240, 250), outline=(150, 180, 200), width=int(S(6)))
            d.ellipse((cx - S(370), cy - S(340), cx - S(300), cy - S(240)), fill=(170, 200, 220), outline=(130, 160, 180), width=int(S(5)))
        elif nome == "aviao":
            # aviãozinho antigo de hélice cruzando a tela
            x0 = cx + S(160) * math.sin(t * 2.5) ; y0 = cy + S(30) * math.sin(t * 5)
            d.rounded_rectangle((x0 - S(380), y0 - S(70), x0 + S(300), y0 + S(70)), int(S(60)), fill=(200, 205, 215), outline=(120, 125, 140), width=int(S(6)))
            d.polygon([(x0 - S(120), y0 - S(40)), (x0 + S(80), y0 - S(40)), (x0 + S(10), y0 - S(330)), (x0 - S(110), y0 - S(330))], fill=(170, 175, 190))
            d.polygon([(x0 - S(120), y0 + S(40)), (x0 + S(80), y0 + S(40)), (x0 + S(10), y0 + S(330)), (x0 - S(110), y0 + S(330))], fill=(150, 155, 170))
            d.polygon([(x0 - S(380), y0 - S(40)), (x0 - S(300), y0 - S(40)), (x0 - S(360), y0 - S(200)), (x0 - S(420), y0 - S(200))], fill=(170, 175, 190))
            d.ellipse((x0 + S(100), y0 - S(50), x0 + S(200), y0 + S(10)), fill=(120, 190, 230))
            hp = S(160) * abs(math.cos(t * 40))
            d.rectangle((x0 + S(300), y0 - S(15), x0 + S(330), y0 + S(15)), fill=(90, 90, 100))
            d.ellipse((x0 + S(305), y0 - hp - S(10), x0 + S(335), y0 + hp + S(10)), fill=(110, 80, 50))
        elif nome == "tonica":
            # copo de água tônica com bolhas; com t alto, brilha azul (luz negra)
            br = min(1, t * 1.5)
            for r in (S(420), S(360), S(300)):
                a = int(60 * br)
                d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(40 + a // 3, 40 + a // 3, 90 + a))
            liq = tuple(int(a + (b - a) * br) for a, b in zip((225, 240, 230), (120, 200, 255)))
            d.polygon([(cx - S(200), cy - S(300)), (cx + S(200), cy - S(300)), (cx + S(160), cy + S(330)), (cx - S(160), cy + S(330))], fill=(235, 240, 245), outline=(180, 190, 200))
            d.polygon([(cx - S(185), cy - S(200)), (cx + S(185), cy - S(200)), (cx + S(150), cy + S(315)), (cx - S(150), cy + S(315))], fill=liq)
            for k in range(9):
                bx = cx - S(120) + (k * 37 % 240) * s
                by = cy + S(300) - ((k * 90 + t * 900) % 480) * s
                d.ellipse((bx - S(12), by - S(12), bx + S(12), by + S(12)), outline=(255, 255, 255), width=int(S(4)))
            d.ellipse((cx + S(40), cy - S(260), cx + S(200), cy - S(140)), fill=(250, 240, 120), outline=(200, 190, 60), width=int(S(5)))
        elif nome == "banheira":
            # banheira com jatos de bolhas subindo
            d.rounded_rectangle((cx - S(420), cy - S(60), cx + S(420), cy + S(260)), int(S(90)), fill=(245, 245, 250), outline=(170, 175, 190), width=int(S(8)))
            d.rectangle((cx - S(400), cy - S(60), cx + S(400), cy + S(20)), fill=(110, 190, 230))
            for k in range(14):
                bx = cx - S(360) + (k * 53 % 720) * s
                h = ((k * 70 + t * 700) % 260) * s
                r = S(14 + (k % 3) * 8)
                d.ellipse((bx - r, cy - S(30) - h - r, bx + r, cy - S(30) - h + r), outline=(200, 235, 255), width=int(S(5)))
            for k in (-1, 1):
                d.rectangle((cx + k * S(300) - S(20), cy + S(250), cx + k * S(300) + S(20), cy + S(320)), fill=(190, 160, 60))
            d.rounded_rectangle((cx + S(300), cy - S(220), cx + S(340), cy - S(60)), int(S(15)), fill=(190, 195, 205))
        elif nome == "pote_plastico":
            # pote de plástico com tampa que sobe e desce ("arroto" do lacre)
            up = S(40) * abs(math.sin(t * 6))
            d.rounded_rectangle((cx - S(300), cy - S(120), cx + S(300), cy + S(260)), int(S(50)), fill=(200, 235, 225), outline=(120, 170, 160), width=int(S(7)))
            d.rectangle((cx - S(280), cy - S(40), cx + S(280), cy + S(230)), fill=(170, 215, 205))
            d.rounded_rectangle((cx - S(330), cy - S(190) - up, cx + S(330), cy - S(110) - up), int(S(30)), fill=(240, 120, 80), outline=(190, 80, 50), width=int(S(7)))
            d.rounded_rectangle((cx + S(300), cy - S(185) - up, cx + S(380), cy - S(130) - up), int(S(20)), fill=(240, 120, 80), outline=(190, 80, 50), width=int(S(5)))
            if up > S(20):
                for k in (-1, 0, 1):
                    d.line((cx + k * S(120), cy - S(220) - up, cx + k * S(140), cy - S(280) - up), fill=(255, 255, 255), width=int(S(10)))
        elif nome == "lavalouca":
            # roda com pratos em pé dentro de uma caldeira de cobre, com jatos de água
            d.rounded_rectangle((cx - S(380), cy - S(60), cx + S(380), cy + S(320)), int(S(40)), fill=(190, 110, 60), outline=(130, 70, 35), width=int(S(8)))
            d.ellipse((cx - S(380), cy - S(140), cx + S(380), cy + S(20)), fill=(150, 85, 45), outline=(130, 70, 35), width=int(S(8)))
            for k in range(7):
                a = k * math.pi / 3.5 + t * 3
                px = cx + S(260) * math.cos(a)
                py = cy - S(60) + S(45) * math.sin(a)
                d.ellipse((px - S(55), py - S(200), px + S(55), py), fill=(250, 250, 245), outline=(90, 120, 200), width=int(S(6)))
            for k in range(-3, 4):
                yy = cy + S(60) - S(80) * ((t * 5 + k * 0.3) % 1)
                d.ellipse((cx + k * S(90) - S(14), yy - S(14), cx + k * S(90) + S(14), yy + S(14)), fill=(140, 200, 255))
        elif nome == "cookie":
            # biscoito com gotas de chocolate girando devagar
            d.ellipse((cx - S(320), cy - S(320), cx + S(320), cy + S(320)), fill=(215, 160, 90), outline=(170, 115, 55), width=int(S(10)))
            for k in range(11):
                a = k * 2.4 + t * 1.5
                r = S(60) + S(220) * ((k * 37) % 100) / 100
                px, py = cx + r * math.cos(a), cy + r * math.sin(a)
                d.ellipse((px - S(32), py - S(28), px + S(32), py + S(28)), fill=(80, 45, 25))
        elif nome == "isotonico":
            # garrafa genérica de bebida esportiva verde-limão, sem rótulo de marca
            d.rounded_rectangle((cx - S(170), cy - S(250), cx + S(170), cy + S(330)), int(S(60)), fill=(170, 230, 60), outline=(100, 160, 30), width=int(S(8)))
            d.rectangle((cx - S(90), cy - S(330), cx + S(90), cy - S(240)), fill=(170, 230, 60), outline=(100, 160, 30), width=int(S(6)))
            d.rounded_rectangle((cx - S(110), cy - S(400), cx + S(110), cy - S(320)), int(S(15)), fill=(30, 30, 30))
            d.rectangle((cx - S(170), cy - S(40), cx + S(170), cy + S(110)), fill=(250, 250, 250))
            for k in range(4):
                yy = cy + S(250) - S(400) * ((t * 2 + k * 0.25) % 1)
                d.ellipse((cx - S(100) + k * S(60) - S(12), yy - S(12), cx - S(100) + k * S(60) + S(12), yy + S(12)), fill=(220, 255, 160))
        elif nome == "ar_condicionado":
            # aparelho split genérico na parede soprando ondas de ar frio
            d.rounded_rectangle((cx - S(400), cy - S(260), cx + S(400), cy - S(40)), int(S(50)), fill=(245, 248, 252), outline=(160, 170, 185), width=int(S(8)))
            d.rectangle((cx - S(340), cy - S(90), cx + S(340), cy - S(70)), fill=(170, 180, 195))
            d.ellipse((cx + S(300), cy - S(220), cx + S(330), cy - S(190)), fill=(90, 210, 120))
            for k in range(3):
                off = ((t * 3 + k / 3) % 1)
                yy = cy + S(10) + S(320) * off
                pts = [(cx + x * s, yy + S(25) * math.sin(x / 60 + t * 8)) for x in range(-300, 301, 30)]
                d.line(pts, fill=(150, 210, 255), width=int(S(12)))
        elif nome == "pomada":
            # pote genérico de pomada (sem marca) com vapor subindo
            d.rounded_rectangle((cx - S(250), cy - S(40), cx + S(250), cy + S(280)), int(S(40)), fill=(235, 240, 245), outline=(140, 150, 165), width=int(S(8)))
            d.rectangle((cx - S(250), cy + S(40), cx + S(250), cy + S(160)), fill=(120, 190, 160))
            d.rounded_rectangle((cx - S(270), cy - S(110), cx + S(270), cy - S(30)), int(S(20)), fill=(200, 205, 215), outline=(140, 150, 165), width=int(S(7)))
            for k in (-1, 0, 1):
                ph = t * 6 + k
                pts = [(cx + k * S(140) + S(30) * math.sin(y / 40 + ph), cy - S(140) - y * s) for y in range(0, 300, 20)]
                d.line(pts, fill=(255, 255, 255), width=int(S(10)))
        elif nome == "batata_chips":
            # lascas de batata frita girando
            for k in range(6):
                a = k * 1.05 + t * 1.2
                px = cx + S(220) * math.cos(a)
                py = cy + S(180) * math.sin(a)
                w, h = S(150), S(110)
                d.ellipse((px - w, py - h, px + w, py + h), fill=(240, 200, 90), outline=(200, 150, 50), width=int(S(6)))
                d.ellipse((px - S(40), py - S(20), px - S(20), py), fill=(205, 150, 60))
                d.ellipse((px + S(30), py + S(10), px + S(50), py + S(30)), fill=(205, 150, 60))
        elif nome == "disco":
            # disco voador de brinquedo (ou forma de torta) planando
            yy = cy - S(60) * math.sin(t * math.pi * 2)
            xx = cx + S(120) * math.sin(t * math.pi)
            d.ellipse((xx - S(330), yy - S(110), xx + S(330), yy + S(110)), fill=(230, 80, 70), outline=(160, 40, 35), width=int(S(9)))
            d.ellipse((xx - S(220), yy - S(65), xx + S(220), yy + S(55)), outline=(250, 140, 120), width=int(S(7)))
            for k in range(3):
                d.line((xx - S(380) - k * S(70), yy + (k - 1) * S(50), xx - S(450) - k * S(90), yy + (k - 1) * S(50)), fill=(255, 255, 255), width=int(S(8)))
        elif nome == "ziper":
            # zíper genérico abrindo e fechando (duas fileiras de dentinhos e um cursor)
            ab = 0.5 + 0.5 * math.sin(t * math.pi * 2)
            cur_y = cy - S(380) + S(700) * ab
            d.rectangle((cx - S(230), cy - S(420), cx - S(40), cy + S(420)), fill=(60, 90, 160))
            d.rectangle((cx + S(40), cy - S(420), cx + S(230), cy + S(420)), fill=(60, 90, 160))
            for k in range(22):
                y = cy - S(410) + k * S(38)
                gap = S(0) if y > cur_y else S(60) * min(1, (cur_y - y) / S(200))
                lado = -1 if k % 2 else 1
                x0 = cx - gap * (1 if lado < 0 else -1)
                d.rectangle((x0 - S(45) + lado * S(10), y, x0 + S(45) + lado * S(10), y + S(22)), fill=(210, 210, 220), outline=(150, 150, 160))
            d.rounded_rectangle((cx - S(60), cur_y - S(40), cx + S(60), cur_y + S(60)), int(S(15)), fill=(190, 190, 200), outline=(120, 120, 130), width=int(S(5)))
            d.rounded_rectangle((cx - S(30), cur_y + S(50), cx + S(30), cur_y + S(190)), int(S(20)), fill=(170, 170, 180), outline=(120, 120, 130), width=int(S(5)))
        elif nome == "bota":
            # bota de cano alto com cadarço comprido balançando
            d.polygon([(cx - S(180), cy - S(380)), (cx + S(80), cy - S(380)), (cx + S(90), cy + S(160)), (cx + S(380), cy + S(220)),
                       (cx + S(380), cy + S(360)), (cx - S(200), cy + S(360))], fill=(130, 80, 40), outline=(80, 45, 20))
            d.rectangle((cx - S(220), cy + S(330), cx + S(400), cy + S(380)), fill=(50, 35, 25))
            for k in range(9):
                y = cy - S(340) + k * S(55)
                d.line((cx - S(120), y, cx + S(40), y + S(30)), fill=(240, 230, 200), width=int(S(8)))
                d.line((cx + S(40), y, cx - S(120), y + S(30)), fill=(240, 230, 200), width=int(S(8)))
            bal = math.sin(t * 6) * S(60)
            d.line([(cx - S(40), cy - S(380)), (cx - S(120) + bal, cy - S(200)), (cx - S(260) + bal, cy - S(60))], fill=(240, 230, 200), width=int(S(8)))
            d.line([(cx - S(40), cy - S(380)), (cx + S(60) - bal, cy - S(220)), (cx + S(10) - bal, cy - S(40))], fill=(240, 230, 200), width=int(S(8)))
        elif nome == "tubo_batata":
            # tubo genérico de salgadinho (sem marca) com lascas em sela empilhadas saindo
            d.rounded_rectangle((cx - S(170), cy - S(250), cx + S(170), cy + S(420)), int(S(30)), fill=(200, 40, 40), outline=(130, 20, 20), width=int(S(8)))
            d.rectangle((cx - S(170), cy - S(40), cx + S(170), cy + S(120)), fill=(250, 220, 80))
            d.ellipse((cx - S(170), cy - S(290), cx + S(170), cy - S(210)), fill=(220, 220, 225), outline=(150, 150, 160), width=int(S(6)))
            sobe = S(50) * min(1, t * 1.6)
            for k in range(5):
                y = cy - S(265) - k * S(30) - sobe * (k / 4)
                d.arc((cx - S(150), y - S(40), cx + S(150), y + S(60)), 190, 350, fill=(240, 200, 90), width=int(S(26)))
        elif nome == "sabonete":
            # barra de sabonete branca boiando na água com bolhas
            yy = cy + S(25) * math.sin(t * math.pi * 4)
            d.rectangle((cx - S(500), cy + S(40), cx + S(500), cy + S(420)), fill=(90, 160, 220))
            for k in range(3):
                pts = [(x, cy + S(40) + S(14) * math.sin((x - cx) / S(70) + t * 8 + k)) for x in range(int(cx - S(500)), int(cx + S(501)), 20)]
                d.line(pts, fill=(170, 215, 245), width=int(S(8)))
            d.rounded_rectangle((cx - S(260), yy - S(130), cx + S(260), yy + S(80)), int(S(60)), fill=(250, 250, 245), outline=(200, 200, 205), width=int(S(8)))
            d.rounded_rectangle((cx - S(180), yy - S(80), cx + S(180), yy + S(20)), int(S(40)), outline=(225, 225, 230), width=int(S(6)))
            for k in range(7):
                by = yy - S(160) - S(300) * ((t * 2 + k * 0.14) % 1)
                bx = cx - S(240) + k * S(80)
                r = S(18 + (k * 7) % 20)
                d.ellipse((bx - r, by - r, bx + r, by + r), outline=(255, 255, 255), width=int(S(5)))
        elif nome == "cobra":
            # cobra generica marrom em S, lingua piscando
            pts = []
            for k in range(60):
                u = k / 59
                x = cx - S(380) + u * S(700)
                y = cy + S(150) * math.sin(u * math.pi * 2.2 + t * 4)
                pts.append((x, y))
            for k in range(len(pts) - 1):
                w = S(70 - 40 * (k / 60) ** 2) if k < 50 else S(55)
                d.line([pts[k], pts[k + 1]], fill=(140, 100, 55), width=int(w))
            for k in range(3, 56, 6):
                x, y = pts[k]
                d.polygon([(x - S(18), y), (x, y - S(16)), (x + S(18), y), (x, y + S(16))], fill=(90, 60, 30))
            hx, hy = pts[-1]
            d.ellipse((hx - S(60), hy - S(45), hx + S(70), hy + S(45)), fill=(150, 108, 60))
            d.ellipse((hx + S(15), hy - S(28), hx + S(35), hy - S(8)), fill=(255, 220, 60))
            d.ellipse((hx + S(21), hy - S(24), hx + S(29), hy - S(12)), fill=(20, 20, 20))
            if math.sin(t * 20) > 0:
                d.line([(hx + S(70), hy + S(5)), (hx + S(130), hy + S(5))], fill=(220, 40, 60), width=int(S(8)))
                d.line([(hx + S(130), hy + S(5)), (hx + S(155), hy - S(15))], fill=(220, 40, 60), width=int(S(6)))
                d.line([(hx + S(130), hy + S(5)), (hx + S(155), hy + S(25))], fill=(220, 40, 60), width=int(S(6)))
        elif nome == "toalha_vinho":
            # mesa com toalha branca, taca tombada e mancha de vinho crescendo
            d.polygon([(cx - S(480), cy + S(20)), (cx + S(480), cy + S(20)), (cx + S(430), cy + S(380)), (cx - S(430), cy + S(380))], fill=(245, 245, 240), outline=(210, 210, 210))
            for k in range(1, 6):
                x = cx - S(480) + k * S(160)
                d.line([(x, cy + S(20)), (x - S(8), cy + S(380))], fill=(225, 225, 225), width=int(S(4)))
            r = S(60 + 140 * min(1, t * 1.3))
            d.ellipse((cx - r * 1.4, cy + S(200) - r * 0.5, cx + r * 1.4, cy + S(200) + r * 0.5), fill=(130, 20, 45))
            # taca tombada
            d.ellipse((cx - S(240), cy - S(30), cx - S(60), cy + S(130)), outline=(200, 220, 235), width=int(S(10)))
            d.line([(cx - S(60), cy + S(50)), (cx + S(140), cy + S(70))], fill=(200, 220, 235), width=int(S(12)))
            d.line([(cx + S(140), cy - S(10)), (cx + S(140), cy + S(150))], fill=(200, 220, 235), width=int(S(12)))
        elif nome == "tenis":
            # tenis de lona com gotas escorrendo
            d.polygon([(cx - S(380), cy + S(140)), (cx - S(360), cy - S(40)), (cx - S(120), cy - S(120)), (cx + S(60), cy - S(20)), (cx + S(380), cy + S(60)), (cx + S(400), cy + S(140))], fill=(235, 235, 245))
            d.rounded_rectangle((cx - S(400), cy + S(130), cx + S(420), cy + S(200)), int(S(30)), fill=(250, 250, 250), outline=(180, 180, 190), width=int(S(6)))
            for k in range(5):
                x = cx - S(130) + k * S(45)
                d.line([(x, cy - S(100) + k * S(18)), (x + S(40), cy - S(80) + k * S(18))], fill=(70, 90, 200), width=int(S(8)))
            d.line([(cx - S(400), cy + S(165)), (cx + S(420), cy + S(165))], fill=(70, 90, 200), width=int(S(6)))
            for k in range(6):
                fase = (t * 1.5 + k * 0.17) % 1
                x = cx - S(300) + k * S(120)
                y = cy - S(260) + fase * S(380)
                rr = S(22)
                d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=(120, 190, 255), outline=(255, 255, 255), width=int(S(4)))
        elif nome == "vaca":
            # vaca generica malhada, de lado, mexendo o rabo
            d.rounded_rectangle((cx - S(300), cy - S(140), cx + S(220), cy + S(120)), int(S(90)), fill=(250, 250, 250), outline=(60, 60, 60), width=int(S(6)))
            for (mx, my, mr) in [(-180, -40, 60), (0, 30, 70), (120, -70, 45)]:
                d.ellipse((cx + S(mx - mr), cy + S(my - mr * .8), cx + S(mx + mr), cy + S(my + mr * .8)), fill=(40, 40, 40))
            for lx in (-240, -130, 60, 160):
                d.rectangle((cx + S(lx), cy + S(100), cx + S(lx + 40), cy + S(280)), fill=(250, 250, 250), outline=(60, 60, 60), width=int(S(5)))
                d.rectangle((cx + S(lx), cy + S(250), cx + S(lx + 40), cy + S(285)), fill=(60, 60, 60))
            d.ellipse((cx + S(170), cy - S(230), cx + S(380), cy - S(40)), fill=(250, 250, 250), outline=(60, 60, 60), width=int(S(6)))
            d.ellipse((cx + S(270), cy - S(120), cx + S(400), cy - S(20)), fill=(245, 170, 180), outline=(60, 60, 60), width=int(S(5)))
            d.ellipse((cx + S(250), cy - S(170), cx + S(280), cy - S(140)), fill=(20, 20, 20))
            d.polygon([(cx + S(190), cy - S(210)), (cx + S(160), cy - S(270)), (cx + S(220), cy - S(225))], fill=(230, 220, 200))
            ang = math.sin(t * 8) * .5
            d.line([(cx - S(290), cy - S(80)), (cx - S(290) - S(130) * math.cos(ang + 1.2), cy - S(80) + S(130) * math.sin(ang + 1.2))], fill=(60, 60, 60), width=int(S(10)))
        elif nome == "rato":
            # ratinho cinza generico com o rabo balancando
            d.ellipse((cx - S(260), cy - S(120), cx + S(160), cy + S(150)), fill=(150, 150, 160), outline=(70, 70, 80), width=int(S(6)))
            d.polygon([(cx + S(100), cy - S(90)), (cx + S(330), cy + S(20)), (cx + S(100), cy + S(110))], fill=(150, 150, 160), outline=(70, 70, 80))
            d.ellipse((cx + S(310), cy - S(5), cx + S(350), cy + S(35)), fill=(240, 140, 160))
            d.ellipse((cx + S(40), cy - S(230), cx + S(180), cy - S(80)), fill=(170, 170, 180), outline=(70, 70, 80), width=int(S(6)))
            d.ellipse((cx + S(80), cy - S(190), cx + S(150), cy - S(110)), fill=(240, 170, 185))
            d.ellipse((cx + S(190), cy - S(40), cx + S(225), cy - S(5)), fill=(20, 20, 20))
            pts = []
            for k in range(20):
                u = k / 19
                pts.append((cx - S(250) - S(300) * u, cy + S(80) + S(60) * math.sin(u * 6 + t * 10)))
            d.line(pts, fill=(230, 150, 165), width=int(S(10)))
        elif nome == "caneta":
            # caneta esferografica generica, sem marca, escrevendo uma linha
            ang = -0.6
            ca, sa = math.cos(ang), math.sin(ang)
            def P(x, y): return (cx + S(x * ca - y * sa), cy + S(x * sa + y * ca))
            prog = min(1, t * 1.6)
            d.line([(cx - S(420), cy + S(300)), (cx - S(420) + S(300) * prog, cy + S(300) - S(30) * math.sin(prog * 9))], fill=(40, 70, 200), width=int(S(10)))
            ox = -420 + 300 * prog
            def Q(x, y): return (cx + S(ox) + S(x * ca - y * sa), cy + S(300) + S(x * sa + y * ca))
            d.polygon([Q(0, 0), Q(70, -22), Q(70, 22)], fill=(200, 200, 205))
            d.polygon([Q(70, -26), Q(520, -26), Q(520, 26), Q(70, 26)], fill=(235, 235, 240), outline=(120, 120, 130))
            d.polygon([Q(440, -30), Q(560, -30), Q(560, 30), Q(440, 30)], fill=(40, 70, 200))
            d.polygon([Q(440, -30), Q(520, -50), Q(530, -40), Q(460, -26)], fill=(40, 70, 200))
            b = Q(0, 0); r = S(14)
            d.ellipse((b[0] - r, b[1] - r, b[0] + r, b[1] + r), fill=(90, 90, 100))
        elif nome == "maquina_escrever":
            # maquina de escrever generica
            d.rectangle((cx - S(240), cy - S(330), cx + S(240), cy - S(80)), fill=(255, 255, 250), outline=(150, 150, 150), width=int(S(4)))
            for k in range(4):
                d.line([(cx - S(200), cy - S(290) + k * S(45)), (cx + S(150), cy - S(290) + k * S(45))], fill=(60, 60, 60), width=int(S(6)))
            if (t * 3) % 1 > .5:
                d.ellipse((cx + S(60), cy - S(170), cx + S(150), cy - S(120)), fill=(90, 90, 90))
            d.rounded_rectangle((cx - S(330), cy - S(110), cx + S(330), cy - S(40)), int(S(30)), fill=(60, 60, 70))
            d.rounded_rectangle((cx - S(380), cy - S(60), cx + S(380), cy + S(260)), int(S(40)), fill=(40, 110, 120), outline=(20, 60, 70), width=int(S(6)))
            for row in range(3):
                for col in range(9):
                    x = cx - S(300) + col * S(75) + row * S(18); y = cy + S(20) + row * S(70)
                    d.ellipse((x - S(26), y - S(26), x + S(26), y + S(26)), fill=(240, 240, 235), outline=(30, 30, 30), width=int(S(4)))
        elif nome == "corretivo":
            # frasquinho branco generico com pincel pintando por cima de um erro
            d.rectangle((cx - S(380), cy - S(260), cx + S(60), cy + S(300)), fill=(255, 255, 250), outline=(180, 180, 180), width=int(S(4)))
            for k in range(5):
                d.line([(cx - S(340), cy - S(200) + k * S(90)), (cx + S(20), cy - S(200) + k * S(90))], fill=(60, 60, 60), width=int(S(8)))
            prog = min(1, t * 1.5)
            d.rounded_rectangle((cx - S(345), cy - S(35), cx - S(345) + S(370) * prog, cy + S(15)), int(S(12)), fill=(255, 255, 255), outline=(230, 230, 230))
            d.rounded_rectangle((cx + S(120), cy - S(40), cx + S(360), cy + S(300)), int(S(50)), fill=(250, 250, 250), outline=(150, 150, 160), width=int(S(6)))
            d.rectangle((cx + S(170), cy - S(110), cx + S(310), cy - S(30)), fill=(60, 60, 70))
            bx = cx - S(345) + S(370) * prog
            d.line([(bx, cy - S(10)), (bx + S(120), cy - S(220))], fill=(150, 110, 70), width=int(S(14)))
            d.ellipse((bx - S(18), cy - S(30), bx + S(18), cy + S(10)), fill=(255, 255, 255), outline=(200, 200, 200))
        elif nome == "algodao_doce":
            # algodao-doce rosa no palito, nuvem pulsando
            d.line([(cx, cy + S(40)), (cx, cy + S(380))], fill=(235, 220, 190), width=int(S(22)))
            pul = 1 + 0.04 * math.sin(t * 9)
            for (bx, by, br) in [(0, -160, 190), (-150, -60, 150), (150, -60, 150), (-90, -280, 130), (100, -270, 135), (0, 20, 140), (-200, -200, 110), (210, -190, 110)]:
                r = S(br) * pul
                x = cx + S(bx); y = cy + S(by)
                d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 160, 205))
            for (bx, by, br) in [(-60, -220, 60), (80, -120, 50), (-130, -50, 40), (40, -300, 40)]:
                r = S(br)
                x = cx + S(bx); y = cy + S(by)
                d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 205, 230))
        elif nome == "dente":
            # dente branco com olhinhos e um brilho piscando
            d.polygon([(cx - S(230), cy - S(200)), (cx - S(250), cy - S(20)), (cx - S(190), cy + S(330)), (cx - S(90), cy + S(330)), (cx - S(40), cy + S(130)), (cx + S(40), cy + S(130)), (cx + S(90), cy + S(330)), (cx + S(190), cy + S(330)), (cx + S(250), cy - S(20)), (cx + S(230), cy - S(200))], fill=(250, 250, 250), outline=(170, 180, 190))
            for k in range(-1, 2):
                d.ellipse((cx + S(k * 150 - 110), cy - S(320), cx + S(k * 150 + 110), cy - S(120)), fill=(250, 250, 250))
            d.ellipse((cx - S(110), cy - S(90), cx - S(60), cy - S(30)), fill=(30, 30, 40))
            d.ellipse((cx + S(60), cy - S(90), cx + S(110), cy - S(30)), fill=(30, 30, 40))
            d.arc((cx - S(80), cy - S(40), cx + S(80), cy + S(60)), 20, 160, fill=(30, 30, 40), width=int(S(10)))
            if (t * 2) % 1 > .5:
                x, y = cx + S(200), cy - S(260)
                d.polygon([(x, y - S(60)), (x + S(15), y - S(15)), (x + S(60), y), (x + S(15), y + S(15)), (x, y + S(60)), (x - S(15), y + S(15)), (x - S(60), y), (x - S(15), y - S(15))], fill=(255, 240, 120))
        elif nome == "estetoscopio":
            # tubo de madeira (estetoscopio antigo) com ondinhas de som saindo do peito
            d.ellipse((cx - S(420), cy + S(60), cx - S(100), cy + S(380)), fill=(240, 190, 160))
            d.ellipse((cx - S(310), cy + S(170), cx - S(210), cy + S(270)), fill=(220, 60, 80))
            ang = -0.75
            ca, sa = math.cos(ang), math.sin(ang)
            def P(x, y): return (cx - S(260) + S(x * ca - y * sa), cy + S(200) + S(x * sa + y * ca))
            d.polygon([P(60, -45), P(560, -45), P(560, 45), P(60, 45)], fill=(170, 115, 60), outline=(110, 70, 30))
            for u in (180, 320, 460):
                d.line([P(u, -45), P(u, 45)], fill=(120, 80, 40), width=int(S(5)))
            d.polygon([P(20, -70), P(60, -45), P(60, 45), P(20, 70)], fill=(150, 100, 50))
            ex, ey = P(640, 0)
            d.ellipse((ex - S(80), ey - S(110), ex + S(80), ey + S(110)), fill=(240, 190, 160), outline=(180, 130, 110), width=int(S(5)))
            for k in range(3):
                fase = (t * 1.5 + k / 3) % 1
                rr = S(60 + fase * 180)
                cxx, cyy = P(330, 0)
                d.arc((cxx - rr, cyy - rr, cxx + rr, cyy + rr), 200, 340, fill=(255, 255, 255), width=int(S(6)))
        elif nome == "sacola":
            # sacola plastica branca balancando
            ang = math.sin(t * 5) * 0.08
            def P(x, y): return (cx + S(x * math.cos(ang) - y * math.sin(ang)), cy - S(330) + S(x * math.sin(ang) + y * math.cos(ang)))
            d.polygon([P(-260, 180), P(260, 180), P(300, 640), P(-300, 640)], fill=(245, 245, 250), outline=(180, 180, 195))
            d.polygon([P(-260, 180), P(-260, 40), P(-140, 40), P(-120, 180)], fill=(245, 245, 250), outline=(180, 180, 195))
            d.polygon([P(260, 180), P(260, 40), P(140, 40), P(120, 180)], fill=(245, 245, 250), outline=(180, 180, 195))
            d.polygon([P(-200, 100), P(-180, 100), P(-170, 180), P(-210, 180)], fill=(200, 200, 215))
            for (x1, y1, x2, y2) in [(-200, 260, -120, 560), (60, 230, 120, 600), (180, 300, 220, 520)]:
                d.line([P(x1, y1), P(x2, y2)], fill=(215, 215, 228), width=int(S(6)))
        elif nome == "arvore":
            # arvore generica com folhas balancando
            d.rectangle((cx - S(55), cy + S(40), cx + S(55), cy + S(380)), fill=(120, 80, 45))
            sw = math.sin(t * 4) * S(12)
            for (bx, by, br) in [(0, -180, 200), (-170, -60, 150), (170, -60, 150), (-100, -300, 130), (110, -300, 130)]:
                r = S(br)
                x = cx + S(bx) + sw; y = cy + S(by)
                d.ellipse((x - r, y - r, x + r, y + r), fill=(60, 160, 80))
            for (bx, by, br) in [(-60, -220, 50), (90, -120, 45)]:
                r = S(br); x = cx + S(bx) + sw; y = cy + S(by)
                d.ellipse((x - r, y - r, x + r, y + r), fill=(90, 190, 100))
        elif nome == "cubo_magico":
            # cubo 3x3 generico em perspectiva, com a fileira de cima girando de cor
            cores = [(230, 40, 40), (40, 160, 70), (40, 90, 220), (255, 210, 30), (255, 140, 20), (250, 250, 250)]
            L = S(230)
            top = (cx, cy - S(60))
            def iso(a, b, face):
                if face == 0:   # topo
                    return (top[0] + (a - b) * L * 0.87 / 3, top[1] - L + (a + b) * L * 0.5 / 3)
                if face == 1:   # esquerda
                    return (top[0] - L * 0.87 + a * L * 0.87 / 3, top[1] - L * 0.5 + a * L * 0.5 / 3 + b * L / 3 * 1.0 + L * 0.0)
                return (top[0] + a * L * 0.87 / 3, top[1] + L * 0.0 - a * L * 0.5 / 3 + b * L / 3)
            off = int(t * 4)
            for face in range(3):
                for i in range(3):
                    for j in range(3):
                        if face == 0:
                            p = [iso(i, j, 0), iso(i + 1, j, 0), iso(i + 1, j + 1, 0), iso(i, j + 1, 0)]
                            c = cores[(i * 3 + j + face) % 6]
                        else:
                            p = [iso(i, j, face), iso(i + 1, j, face), iso(i + 1, j + 1, face), iso(i, j + 1, face)]
                            k = (i + j * 2 + face * 2 + (off if j == 0 else 0)) % 6
                            c = cores[k]
                        d.polygon(p, fill=c, outline=(20, 20, 20))
                        d.line(p + [p[0]], fill=(20, 20, 20), width=int(S(10)))
        elif nome == "esteira":
            # roda de degraus de prisao (treadwheel) girando, com corrimao em cima
            R = S(270)
            cy = cy + S(80)
            d.ellipse((cx - R, cy - R, cx + R, cy + R), fill=(150, 105, 60), outline=(90, 60, 30), width=int(S(12)))
            d.ellipse((cx - S(60), cy - S(60), cx + S(60), cy + S(60)), fill=(90, 60, 30))
            rot = t * 2.5
            for k in range(16):
                a = rot + k * 2 * math.pi / 16
                x1, y1 = cx + math.cos(a) * S(60), cy + math.sin(a) * S(60)
                x2, y2 = cx + math.cos(a) * R, cy + math.sin(a) * R
                d.line([(x1, y1), (x2, y2)], fill=(110, 75, 40), width=int(S(8)))
                bx, by = cx + math.cos(a) * (R + S(25)), cy + math.sin(a) * (R + S(25))
                d.rectangle((bx - S(30), by - S(14), bx + S(30), by + S(14)), fill=(190, 140, 80), outline=(90, 60, 30))
            d.rectangle((cx - S(420), cy - R - S(110), cx + S(420), cy - R - S(88)), fill=(80, 80, 90))
            for px in (-420, 400):
                d.rectangle((cx + S(px), cy - R - S(110), cx + S(px + 20), cy + R), fill=(80, 80, 90))
            # bonequinho andando nos degraus
            pe = math.sin(t * 12) * S(30)
            hx, hy = cx - S(60), cy - R - S(185)
            d.ellipse((hx - S(32), hy - S(32), hx + S(32), hy + S(32)), fill=(240, 200, 170))
            d.line([(hx, hy + S(32)), (hx, hy + S(120))], fill=(60, 60, 70), width=int(S(26)))
            d.line([(hx, hy + S(55)), (hx + S(60), hy + S(70))], fill=(60, 60, 70), width=int(S(16)))
            d.line([(hx, hy + S(120)), (hx - S(30) + pe, hy + S(180))], fill=(60, 60, 70), width=int(S(18)))
            d.line([(hx, hy + S(120)), (hx + S(30) - pe, hy + S(180))], fill=(60, 60, 70), width=int(S(18)))
        elif nome == "lagarto":
            # lagarto preto com manchas laranja-rosadas, rabo grosso balancando, lingua
            sw = math.sin(t * 5) * S(40)
            d.ellipse((cx - S(330), cy - S(110), cx + S(170), cy + S(110)), fill=(40, 35, 35))
            d.polygon([(cx + S(120), cy - S(80)), (cx + S(430), cy - S(20) + sw), (cx + S(440), cy + S(30) + sw), (cx + S(120), cy + S(80))], fill=(40, 35, 35))
            d.ellipse((cx - S(470), cy - S(80), cx - S(270), cy + S(70)), fill=(40, 35, 35))
            for (lx, ly) in [(-250, 80), (-250, -80), (80, 90), (80, -90)]:
                y0, y1 = (cy + S(ly) - S(30), cy + S(ly) + S(90)) if ly > 0 else (cy + S(ly) - S(90), cy + S(ly) + S(30))
                d.ellipse((cx + S(lx - 40), y0, cx + S(lx + 40), y1), fill=(40, 35, 35))
            for (mx, my, mr) in [(-200, -40, 35), (-100, 30, 40), (0, -50, 38), (90, 20, 34), (-280, 10, 28), (200, -10, 30), (300, 10, 26)]:
                d.ellipse((cx + S(mx - mr), cy + S(my - mr), cx + S(mx + mr), cy + S(my + mr)), fill=(250, 140, 110))
            d.ellipse((cx - S(420), cy - S(50), cx - S(390), cy - S(20)), fill=(255, 220, 60))
            if (t * 3) % 1 > .5:
                d.line([(cx - S(470), cy + S(10)), (cx - S(560), cy + S(20))], fill=(220, 60, 120), width=int(S(10)))
        elif nome == "serra_corrente":
            # serra de corrente cirurgica antiga: corrente serrilhada entre dois cabos de madeira
            vai = math.sin(t * 8) * S(60)
            pts = []
            for k in range(13):
                x = cx - S(420) + k * S(70) + vai
                y = cy + S(120) * math.sin(k / 12 * math.pi) - S(40)
                pts.append((x, y))
            for k in range(12):
                (x1, y1), (x2, y2) = pts[k], pts[k + 1]
                d.ellipse((x1 - S(32), y1 - S(22), x1 + S(42), y1 + S(22)), outline=(190, 195, 205), width=int(S(13)))
                d.polygon([(x1, y1 - S(18)), ((x1 + x2) / 2, y1 - S(70)), (x2, y2 - S(18))], fill=(210, 215, 225))
            for (x, y) in (pts[0], pts[-1]):
                d.line([(x, y), (x, y - S(60))], fill=(150, 150, 160), width=int(S(8)))
                d.ellipse((x - S(75), y - S(300), x + S(75), y - S(80)), fill=(160, 105, 55), outline=(100, 65, 30), width=int(S(6)))
        elif nome == "filtro_cafe":
            # pote de latao furado com papel branco por dentro, cafe pingando na xicara
            d.polygon([(cx - S(260), cy - S(330)), (cx + S(260), cy - S(330)), (cx + S(120), cy - S(40)), (cx - S(120), cy - S(40))], fill=(205, 160, 60), outline=(140, 100, 30))
            d.polygon([(cx - S(230), cy - S(330)), (cx + S(230), cy - S(330)), (cx + S(105), cy - S(70)), (cx - S(105), cy - S(70))], fill=(250, 250, 245))
            d.ellipse((cx - S(200), cy - S(360), cx + S(200), cy - S(300)), fill=(110, 70, 40))
            for k in range(-2, 3):
                d.ellipse((cx + S(k * 35 - 8), cy - S(58), cx + S(k * 35 + 8), cy - S(42)), fill=(90, 60, 20))
            for k in range(3):
                fy = ((t * 2 + k / 3) % 1)
                y = cy - S(30) + fy * S(200)
                d.ellipse((cx - S(14), y - S(20), cx + S(14), y + S(20)), fill=(90, 50, 25))
            d.rectangle((cx - S(200), cy + S(180), cx + S(200), cy + S(400)), fill=(250, 250, 250), outline=(180, 180, 190))
            d.arc((cx + S(170), cy + S(220), cx + S(300), cy + S(350)), 270, 90, fill=(250, 250, 250), width=int(S(26)))
            d.ellipse((cx - S(200), cy + S(160), cx + S(200), cy + S(210)), fill=(90, 50, 25))
        elif nome == "dinamite":
            # feixe de 3 bananas vermelhas genericas amarradas, pavio com faisca piscando
            for k, dx in enumerate((-150, 0, 150)):
                d.rounded_rectangle((cx + S(dx - 70), cy - S(260), cx + S(dx + 70), cy + S(300)), radius=int(S(40)), fill=(200, 40, 35), outline=(130, 20, 20), width=int(S(8)))
            for yy in (-120, 160):
                d.rectangle((cx - S(240), cy + S(yy - 22), cx + S(240), cy + S(yy + 22)), fill=(60, 50, 45))
            pts = [(cx, cy - S(260)), (cx + S(40), cy - S(340)), (cx + S(120), cy - S(380)), (cx + S(170), cy - S(450))]
            d.line(pts, fill=(230, 220, 200), width=int(S(12)))
            if (t * 6) % 1 > .3:
                fx, fy = pts[-1]
                for a in range(0, 360, 45):
                    r = S(50 + 20 * math.sin(t * 20 + a))
                    d.line([(fx, fy), (fx + math.cos(math.radians(a)) * r, fy + math.sin(math.radians(a)) * r)], fill=(255, 210, 50), width=int(S(10)))
                d.ellipse((fx - S(22), fy - S(22), fx + S(22), fy + S(22)), fill=(255, 250, 200))
        elif nome == "nachos":
            # prato com triangulos de tortilha, queijo derretido escorrendo e rodelas de pimenta
            d.ellipse((cx - S(440), cy + S(60), cx + S(440), cy + S(330)), fill=(240, 240, 235), outline=(190, 190, 195), width=int(S(8)))
            tri = [(-300, 180, 0), (-120, 120, 1), (80, 170, 0), (260, 130, 1), (-200, 30, 1), (0, 0, 0), (180, 20, 1), (-60, -110, 1), (110, -100, 0)]
            for (x, y, inv) in tri:
                if inv:
                    pts = [(cx + S(x - 120), cy + S(y - 80)), (cx + S(x + 120), cy + S(y - 80)), (cx + S(x), cy + S(y + 110))]
                else:
                    pts = [(cx + S(x), cy + S(y - 110)), (cx + S(x + 120), cy + S(y + 80)), (cx + S(x - 120), cy + S(y + 80))]
                d.polygon(pts, fill=(235, 180, 70), outline=(190, 130, 40))
            esc = t * S(60)
            for (x, y) in [(-150, 40), (40, -40), (200, 60), (-40, 120)]:
                d.ellipse((cx + S(x - 90), cy + S(y - 50), cx + S(x + 90), cy + S(y + 50)), fill=(255, 200, 30))
                d.rounded_rectangle((cx + S(x - 15), cy + S(y), cx + S(x + 15), cy + S(y + 70) + esc), radius=int(S(14)), fill=(255, 200, 30))
            for (x, y) in [(-120, 0), (90, 30), (-10, -100), (210, 120), (-250, 130)]:
                d.ellipse((cx + S(x - 32), cy + S(y - 32), cx + S(x + 32), cy + S(y + 32)), fill=(60, 150, 50), outline=(30, 90, 30), width=int(S(6)))
                d.ellipse((cx + S(x - 10), cy + S(y - 10), cx + S(x + 10), cy + S(y + 10)), fill=(220, 230, 150))
        elif nome == "maquina_waffle":
            # maquina de waffle redonda antiga aberta, grade quadriculada; tampa abre e fecha
            ab = (math.sin(t * 4) * .5 + .5)
            d.ellipse((cx - S(330), cy + S(20), cx + S(330), cy + S(320)), fill=(150, 150, 160), outline=(90, 90, 100), width=int(S(10)))
            d.ellipse((cx - S(280), cy + S(50), cx + S(280), cy + S(290)), fill=(60, 60, 70))
            for k in range(-4, 5):
                hv = S(110) * math.sqrt(max(0, 1 - (k * 60 / 280) ** 2))
                d.line([(cx + S(k * 60), cy + S(170) - hv), (cx + S(k * 60), cy + S(170) + hv)], fill=(120, 120, 130), width=int(S(10)))
                hh = S(270) * math.sqrt(max(0, 1 - (k * 26 / 115) ** 2))
                d.line([(cx - hh, cy + S(170 + k * 26)), (cx + hh, cy + S(170 + k * 26))], fill=(120, 120, 130), width=int(S(8)))
            h = S(60 + 220 * ab)
            d.ellipse((cx - S(330), cy - h - S(150), cx + S(330), cy - h + S(150)), fill=(180, 180, 190), outline=(90, 90, 100), width=int(S(10)))
            d.line([(cx + S(300), cy + S(170)), (cx + S(300), cy - h)], fill=(90, 90, 100), width=int(S(14)))
            d.rounded_rectangle((cx - S(500), cy + S(140), cx - S(320), cy + S(200)), radius=int(S(25)), fill=(70, 45, 25))
            d.rounded_rectangle((cx - S(500), cy - h - S(30), cx - S(320), cy - h + S(30)), radius=int(S(25)), fill=(70, 45, 25))
        elif nome == "colirio":
            # frasquinho conta-gotas generico branco, gota caindo num olho com cilios compridos
            d.rounded_rectangle((cx - S(90), cy - S(360), cx + S(90), cy - S(160)), radius=int(S(30)), fill=(245, 245, 250), outline=(170, 170, 185), width=int(S(6)))
            d.polygon([(cx - S(50), cy - S(160)), (cx + S(50), cy - S(160)), (cx, cy - S(90))], fill=(230, 230, 240), outline=(170, 170, 185))
            d.rectangle((cx - S(90), cy - S(300), cx + S(90), cy - S(240)), fill=(120, 200, 190))
            fy = cy - S(80) + ((t * 1.5) % 1) * S(170)
            d.ellipse((cx - S(18), fy - S(26), cx + S(18), fy + S(26)), fill=(150, 210, 255))
            ey = cy + S(220)
            d.ellipse((cx - S(260), ey - S(110), cx + S(260), ey + S(110)), fill=(250, 250, 250), outline=(60, 40, 30), width=int(S(10)))
            d.ellipse((cx - S(85), ey - S(85), cx + S(85), ey + S(85)), fill=(90, 140, 70))
            d.ellipse((cx - S(38), ey - S(38), cx + S(38), ey + S(38)), fill=(20, 20, 20))
            cres = S(40 + 50 * min(1, t * 1.5))
            for k in range(-6, 7):
                a = math.radians(-90 + k * 12)
                x0, y0 = cx + math.cos(a) * S(250), ey + math.sin(a) * S(100)
                d.line([(x0, y0), (x0 + math.cos(a) * cres, y0 + math.sin(a) * cres * 1.4)], fill=(30, 20, 15), width=int(S(9)))
        elif nome == "esponja":
            # bloco de espuma branca generico, com furinhos, limpando um risco de caneta na parede
            d.rectangle((cx - S(420), cy - S(40), cx + S(420), cy + S(330)), fill=(235, 225, 205))
            lim = cx - S(380) + min(1, t * 1.3) * S(760)
            for k in range(6):
                x0 = cx - S(380) + k * S(130)
                if x0 > lim:
                    d.line([(x0, cy + S(120)), (x0 + S(60), cy + S(40)), (x0 + S(120), cy + S(140))], fill=(40, 60, 200), width=int(S(14)))
            bx = lim - S(110)
            by = cy + S(60) + math.sin(t * 20) * S(20)
            d.rounded_rectangle((bx - S(150), by - S(90), bx + S(150), by + S(90)), radius=int(S(18)), fill=(252, 252, 255), outline=(170, 175, 190), width=int(S(6)))
            for i in range(14):
                px = bx - S(120) + (i * 53 % 240) * S(1)
                py = by - S(60) + (i * 37 % 120) * S(1)
                d.ellipse((px - S(6), py - S(6), px + S(6), py + S(6)), fill=(205, 210, 225))
            d.rounded_rectangle((cx - S(200), cy - S(380), cx + S(200), cy - S(140)), radius=int(S(20)), fill=(250, 250, 255), outline=(170, 175, 190), width=int(S(6)))
            for i in range(20):
                px = cx - S(170) + (i * 71 % 340) * S(1)
                py = cy - S(350) + (i * 43 % 180) * S(1)
                d.ellipse((px - S(7), py - S(7), px + S(7), py + S(7)), fill=(205, 210, 225))
        elif nome == "rolo_papel":
            # rolo de papel generico branco num suporte, folha descendo
            d.rectangle((cx - S(330), cy - S(330), cx + S(330), cy - S(300)), fill=(150, 150, 160))
            d.rectangle((cx - S(330), cy - S(330), cx - S(300), cy - S(150)), fill=(150, 150, 160))
            d.rectangle((cx + S(300), cy - S(330), cx + S(330), cy - S(150)), fill=(150, 150, 160))
            d.rounded_rectangle((cx - S(290), cy - S(320), cx + S(290), cy - S(80)), radius=int(S(110)), fill=(250, 250, 250), outline=(190, 190, 200), width=int(S(6)))
            d.ellipse((cx + S(250), cy - S(240), cx + S(300), cy - S(160)), fill=(170, 140, 100))
            desce = S(150 + 260 * min(1, t * 1.2))
            d.rectangle((cx - S(270), cy - S(120), cx + S(270), cy - S(120) + desce), fill=(248, 248, 248), outline=(200, 200, 210), width=int(S(4)))
            for k in range(1, 4):
                yy = cy - S(120) + k * S(130)
                if yy < cy - S(120) + desce:
                    for xx in range(-260, 260, 30):
                        d.line([(cx + S(xx), yy), (cx + S(xx + 15), yy)], fill=(180, 180, 190), width=int(S(4)))
        elif nome == "olho_gato":
            # estrada escura a noite com tachas refletivas brilhando, sem marca
            d.polygon([(cx - S(120), cy - S(330)), (cx + S(120), cy - S(330)), (cx + S(470), cy + S(380)), (cx - S(470), cy + S(380))], fill=(45, 45, 55))
            for k in range(6):
                f = k / 5
                y = cy - S(300) + f * S(650)
                w = S(16 + 40 * f)
                bri = 0.5 + 0.5 * math.sin(t * 8 - k)
                cor = (255, int(200 + 55 * bri), int(60 * bri))
                d.rounded_rectangle((cx - w * 1.6, y - w * .5, cx + w * 1.6, y + w * .5), radius=int(w * .3), fill=(90, 90, 100))
                d.ellipse((cx - w * 1.3, y - w * .35, cx - w * .3, y + w * .35), fill=cor)
                d.ellipse((cx + w * .3, y - w * .35, cx + w * 1.3, y + w * .35), fill=cor)
            # gato no muro, so silhueta generica
            gx, gy = cx + S(330), cy - S(260)
            d.rectangle((gx - S(140), gy + S(60), gx + S(140), gy + S(110)), fill=(110, 90, 80))
            d.ellipse((gx - S(60), gy - S(40), gx + S(60), gy + S(70)), fill=(25, 25, 30))
            d.polygon([(gx - S(55), gy - S(20)), (gx - S(45), gy - S(75)), (gx - S(15), gy - S(35))], fill=(25, 25, 30))
            d.polygon([(gx + S(55), gy - S(20)), (gx + S(45), gy - S(75)), (gx + S(15), gy - S(35))], fill=(25, 25, 30))
            pis = 1 if (t * 3) % 1 < .85 else 0
            if pis:
                d.ellipse((gx - S(35), gy - S(5), gx - S(10), gy + S(15)), fill=(255, 240, 80))
                d.ellipse((gx + S(10), gy - S(5), gx + S(35), gy + S(15)), fill=(255, 240, 80))
        elif nome == "luva":
            # luva de borracha generica, abanando
            ang = math.sin(t * 6) * 8
            g = Image.new("RGBA", (int(S(600)), int(S(800))), (0, 0, 0, 0))
            gd = ImageDraw.Draw(g)
            ox, oy = S(300), S(420)
            cor = (235, 215, 160)
            lin = (170, 150, 100)
            gd.rounded_rectangle((ox - S(150), oy - S(80), ox + S(150), oy + S(180)), radius=int(S(70)), fill=cor, outline=lin, width=int(S(6)))
            gd.rectangle((ox - S(120), oy + S(150), ox + S(120), oy + S(360)), fill=cor, outline=lin, width=int(S(6)))
            for i, (dx, h) in enumerate([(-112, 250), (-38, 300), (38, 290), (112, 230)]):
                gd.rounded_rectangle((ox + S(dx) - S(34), oy - S(h), ox + S(dx) + S(34), oy + S(10)), radius=int(S(34)), fill=cor, outline=lin, width=int(S(6)))
            gd.rounded_rectangle((ox - S(260), oy - S(20), ox - S(120), oy + S(50)), radius=int(S(34)), fill=cor, outline=lin, width=int(S(6)))
            gd.rounded_rectangle((ox - S(140), oy - S(60), ox + S(140), oy + S(120)), radius=int(S(60)), fill=cor)
            g = g.rotate(ang, resample=Image.BICUBIC, center=(ox, oy + S(300)))
            im.paste(g, (int(cx - S(300)), int(cy - S(420))), g)
        elif nome == "forma_vidro":
            # travessa de vidro transparente generica com bolo dourado subindo
            sob = min(1, t * 1.5)
            d.rounded_rectangle((cx - S(380), cy + S(40), cx + S(380), cy + S(260)), radius=int(S(40)), fill=(200, 225, 235), outline=(235, 250, 255), width=int(S(10)))
            h = S(40 + 120 * sob)
            d.rounded_rectangle((cx - S(350), cy + S(230) - h, cx + S(350), cy + S(235)), radius=int(S(30)), fill=(225, 170, 80))
            d.ellipse((cx - S(350), cy + S(200) - h, cx + S(350), cy + S(260) - h), fill=(240, 195, 105))
            d.rectangle((cx - S(410), cy + S(30), cx - S(370), cy + S(80)), fill=(200, 225, 235))
            d.rectangle((cx + S(370), cy + S(30), cx + S(410), cy + S(80)), fill=(200, 225, 235))
            d.line((cx - S(330), cy + S(70), cx - S(250), cy + S(230)), fill=(255, 255, 255), width=int(S(10)))
            for k in range(3):
                yy = cy - S(40) - ((t * 200 + k * 60) % 180) * s
                xx = cx - S(150) + k * S(150)
                d.arc((xx - S(30), yy - S(40), xx + S(30), yy + S(40)), 90, 270, fill=(255, 255, 255), width=int(S(8)))
        elif nome == "lanterna_trem":
            # lanterna de sinal antiga generica, com chama e vidro
            bri = 0.6 + 0.4 * math.sin(t * 10)
            d.arc((cx - S(110), cy - S(420), cx + S(110), cy - S(220)), 180, 360, fill=(60, 60, 70), width=int(S(18)))
            d.rectangle((cx - S(190), cy - S(330), cx + S(190), cy - S(280)), fill=(70, 70, 80))
            d.ellipse((cx - S(330) * bri - S(40), cy - S(200) - S(200) * bri, cx + S(330) * bri + S(40), cy + S(200) * bri), fill=(int(120 + 80 * bri), int(80 + 60 * bri), 40))
            d.rounded_rectangle((cx - S(160), cy - S(280), cx + S(160), cy + S(120)), radius=int(S(60)), fill=(255, int(170 + 60 * bri), 90), outline=(70, 70, 80), width=int(S(16)))
            for xx in (-80, 0, 80): d.line((cx + S(xx), cy - S(280), cx + S(xx), cy + S(120)), fill=(70, 70, 80), width=int(S(10)))
            d.ellipse((cx - S(40), cy - S(120), cx + S(40), cy + S(10)), fill=(255, 250, 200))
            d.rectangle((cx - S(200), cy + S(120), cx + S(200), cy + S(200)), fill=(60, 60, 70))
        elif nome == "salgadinho":
            # tigela com cachinhos de milho laranja genericos
            for k in range(14):
                a = k * 2.4 + t * 2
                x = cx + math.cos(a) * S(60 + (k * 23) % 230)
                y = cy + S(50) + math.sin(a * 1.3) * S(40) - S((k * 37) % 110)
                w = S(70 + (k * 13) % 50)
                d.rounded_rectangle((x - w, y - S(28), x + w, y + S(28)), radius=int(S(28)), fill=(240, 140, 30), outline=(200, 100, 20), width=int(S(5)))
                for j in range(3): d.ellipse((x - w * .6 + j * w * .5, y - S(10), x - w * .6 + j * w * .5 + S(14), y + S(4)), fill=(255, 190, 70))
            d.chord((cx - S(380), cy - S(160), cx + S(380), cy + S(320)), 0, 180, fill=(200, 60, 60))
            d.line((cx - S(380), cy + S(80), cx + S(380), cy + S(80)), fill=(230, 100, 100), width=int(S(12)))
        elif nome == "milho":
            # espiga de milho generica balançando
            ang = math.sin(t * 5) * 6
            g = Image.new("RGBA", (int(S(500)), int(S(900))), (0, 0, 0, 0))
            gd = ImageDraw.Draw(g)
            ox, oy = S(250), S(450)
            gd.ellipse((ox - S(120), oy - S(380), ox + S(120), oy + S(300)), fill=(245, 200, 50))
            for r in range(11):
                for c in range(5):
                    xx = ox - S(90) + c * S(45); yy = oy - S(320) + r * S(58)
                    gd.ellipse((xx - S(18), yy - S(22), xx + S(18), yy + S(22)), fill=(255, 220, 80), outline=(220, 170, 30), width=int(S(3)))
            gd.polygon([(ox - S(40), oy + S(380)), (ox - S(200), oy - S(120)), (ox - S(60), oy + S(150))], fill=(110, 170, 70))
            gd.polygon([(ox + S(40), oy + S(380)), (ox + S(210), oy - S(80)), (ox + S(60), oy + S(150))], fill=(90, 150, 60))
            g = g.rotate(ang, resample=Image.BICUBIC, center=(ox, oy + S(380)))
            im.paste(g, (int(cx - S(250)), int(cy - S(450))), g)
        elif nome == "vaso_flor":
            # vaso de planta com tubo de luz no meio, acendendo e apagando
            on = (t * 3) % 1 < .6
            if on: d.ellipse((cx - S(300), cy - S(480), cx + S(300), cy + S(40)), fill=(110, 100, 60))
            for k, (dx, dy) in enumerate([(-150, -200), (150, -220), (-60, -330), (80, -120), (-200, -80), (210, -60)]):
                d.ellipse((cx + S(dx) - S(80), cy + S(dy) - S(40), cx + S(dx) + S(80), cy + S(dy) + S(40)), fill=(80, 170, 80) if on else (50, 110, 60))
                d.line((cx, cy + S(80), cx + S(dx) * .7, cy + S(dy)), fill=(60, 130, 60), width=int(S(10)))
            d.rectangle((cx - S(22), cy - S(200), cx + S(22), cy + S(80)), fill=(170, 170, 180))
            d.ellipse((cx - S(40), cy - S(260), cx + S(40), cy - S(180)), fill=(255, 245, 160) if on else (140, 140, 120))
            d.polygon([(cx - S(260), cy + S(60)), (cx + S(260), cy + S(60)), (cx + S(190), cy + S(400)), (cx - S(190), cy + S(400))], fill=(200, 110, 70))
            d.rectangle((cx - S(280), cy + S(40), cx + S(280), cy + S(110)), fill=(220, 130, 85))
        elif nome == "lanterna":
            # lanterna de mao generica com facho piscando
            bri = 1 if (t * 4) % 1 < .5 else 0.35
            cor = (255, 245, int(140 + 60 * bri))
            fx = Image.new("RGBA", im.size, (0, 0, 0, 0))
            fd = ImageDraw.Draw(fx)
            fd.polygon([(cx + S(120), cy - S(80)), (cx + S(480), cy - S(330)), (cx + S(480), cy + S(330)), (cx + S(120), cy + S(80))], fill=cor + (int(170 * bri),))
            im.paste(fx, (0, 0), fx)
            d = ImageDraw.Draw(im)
            d.rounded_rectangle((cx - S(420), cy - S(60), cx + S(20), cy + S(60)), radius=int(S(30)), fill=(150, 40, 40))
            d.polygon([(cx + S(10), cy - S(60)), (cx + S(130), cy - S(110)), (cx + S(130), cy + S(110)), (cx + S(10), cy + S(60))], fill=(190, 160, 80))
            d.ellipse((cx + S(100), cy - S(110), cx + S(160), cy + S(110)), fill=cor)
            d.rounded_rectangle((cx - S(200), cy - S(85), cx - S(140), cy - S(55)), radius=int(S(10)), fill=(60, 60, 60))
        elif nome == "colete":
            # colete protetor generico, sem logo, com fibras amarelas
            d.polygon([(cx - S(300), cy - S(300)), (cx - S(130), cy - S(380)), (cx - S(80), cy - S(250)), (cx + S(80), cy - S(250)), (cx + S(130), cy - S(380)), (cx + S(300), cy - S(300)), (cx + S(310), cy + S(380)), (cx - S(310), cy + S(380))], fill=(55, 65, 75))
            d.ellipse((cx - S(330), cy - S(230), cx - S(200), cy + S(20)), fill=(30, 35, 45))
            d.ellipse((cx + S(200), cy - S(230), cx + S(330), cy + S(20)), fill=(30, 35, 45))
            for k in range(9):
                yy = cy - S(180) + k * S(60)
                d.line((cx - S(250), yy, cx + S(250), yy), fill=(230, 190, 60), width=int(S(6)))
            for k in range(7):
                xx = cx - S(240) + k * S(80)
                d.line((xx, cy - S(200), xx, cy + S(360)), fill=(210, 170, 50), width=int(S(4)))
            d.rectangle((cx - S(310), cy + S(140), cx + S(310), cy + S(200)), fill=(40, 45, 55))
            # brilho de impacto
            if (t * 2) % 1 < .3:
                d.ellipse((cx + S(30), cy - S(80), cx + S(110), cy), fill=(255, 255, 255))
        elif nome == "escada_rolante":
            # esteira inclinada antiga com ripas de ferro andando e corrimao
            x0, y0, x1, y1 = cx - S(400), cy + S(300), cx + S(400), cy - S(250)
            d.polygon([(x0, y0 + S(60)), (x0, y0), (x1, y1), (x1, y1 + S(60)), (x1, cy + S(380)), (x0, cy + S(380))], fill=(120, 90, 60))
            d.line((x0, y0, x1, y1), fill=(70, 70, 80), width=int(S(40)))
            n = 12
            for k in range(n):
                f = ((k + t * 3) % n) / n
                x = x0 + (x1 - x0) * f; y = y0 + (y1 - y0) * f
                d.rectangle((x - S(22), y - S(30), x + S(22), y - S(8)), fill=(170, 170, 180))
            d.line((x0, y0 - S(200), x1, y1 - S(200)), fill=(40, 40, 45), width=int(S(22)))
            for f in (0.15, 0.5, 0.85):
                x = x0 + (x1 - x0) * f; y = y0 + (y1 - y0) * f
                d.line((x, y - S(20), x, y - S(200)), fill=(90, 70, 50), width=int(S(12)))
            # bonequinho subindo
            f = (t * 0.8) % 1
            px = x0 + (x1 - x0) * f; py = y0 + (y1 - y0) * f - S(30)
            d.line((px, py, px, py - S(110)), fill=(40, 40, 60), width=int(S(18)))
            d.ellipse((px - S(30), py - S(175), px + S(30), py - S(115)), fill=(240, 200, 160))
            d.rectangle((px - S(40), py - S(205), px + S(40), py - S(175)), fill=(60, 50, 40))
        elif nome == "palha_aco":
            # bolinha de palha de aco generica com espuma
            import random as _r
            rr = _r.Random(7)
            for k in range(90):
                a = rr.random() * 6.28; b = rr.random() * 6.28
                r1 = S(60 + rr.random() * 200); r2 = S(60 + rr.random() * 200)
                d.line((cx + math.cos(a) * r1, cy + math.sin(a) * r1 * .7, cx + math.cos(b) * r2, cy + math.sin(b) * r2 * .7), fill=(150 + int(rr.random() * 60),) * 3, width=int(S(4)))
            d.ellipse((cx - S(200), cy - S(110), cx + S(200), cy + S(110)), outline=(120, 120, 130), width=int(S(6)))
            for k in range(7):
                a = k * 0.9 + t * 1.5
                bx = cx + math.cos(a) * S(240); by = cy - S(150) + math.sin(a * 1.7) * S(60) - S(40) * ((t * 2 + k * .3) % 1)
                rb = S(30 + (k * 11) % 35)
                d.ellipse((bx - rb, by - rb, bx + rb, by + rb), fill=(235, 240, 255), outline=(170, 190, 230), width=int(S(4)))
        elif nome == "panela":
            # panela de aluminio generica brilhando
            d.rounded_rectangle((cx - S(300), cy - S(120), cx + S(300), cy + S(260)), radius=int(S(40)), fill=(200, 205, 215), outline=(150, 155, 165), width=int(S(8)))
            d.ellipse((cx - S(320), cy - S(170), cx + S(320), cy - S(70)), fill=(225, 230, 240), outline=(150, 155, 165), width=int(S(8)))
            d.rounded_rectangle((cx + S(300), cy - S(100), cx + S(500), cy - S(60)), radius=int(S(18)), fill=(60, 50, 45))
            d.rounded_rectangle((cx - S(500), cy - S(100), cx - S(300), cy - S(60)), radius=int(S(18)), fill=(60, 50, 45))
            sh = (t * 1.5) % 1
            sx = cx - S(260) + S(520) * sh
            d.polygon([(sx, cy - S(60)), (sx + S(50), cy - S(60)), (sx + S(10), cy + S(240)), (sx - S(40), cy + S(240))], fill=(250, 252, 255))
        elif nome == "esmalte":
            # vidrinho de esmalte generico com pincel pingando
            d.rounded_rectangle((cx - S(170), cy - S(60), cx + S(170), cy + S(300)), radius=int(S(50)), fill=(200, 30, 60), outline=(240, 240, 250), width=int(S(10)))
            d.rounded_rectangle((cx - S(120), cy - S(20), cx - S(70), cy + S(240)), radius=int(S(20)), fill=(240, 120, 140))
            d.rectangle((cx - S(70), cy - S(130), cx + S(70), cy - S(60)), fill=(230, 230, 235))
            ang = math.sin(t * 4) * 0.25
            bx, by = cx + S(290), cy - S(40)
            ex, ey = bx + math.sin(ang) * S(170), by - math.cos(ang) * S(170)
            d.line((bx, by, ex, ey), fill=(20, 20, 25), width=int(S(60)))
            d.polygon([(bx - S(25), by), (bx + S(25), by), (bx + S(10), by + S(70)), (bx - S(10), by + S(70))], fill=(200, 30, 60))
            gy = by + S(80) + S(200) * ((t * 2) % 1)
            d.ellipse((bx - S(15), gy - S(20), bx + S(15), gy + S(20)), fill=(200, 30, 60))
        elif nome == "tortilha":
            # pilha de tortilhas redondas que viram triangulos fritos
            for k in range(4):
                yy = cy + S(120) - k * S(40)
                d.ellipse((cx - S(330), yy - S(70), cx + S(330), yy + S(70)), fill=(235, 210, 150), outline=(190, 160, 100), width=int(S(6)))
            for k in range(6):
                a = k * 1.05 + t * 2
                x = cx + math.cos(a) * S(260); y = cy - S(220) + math.sin(a) * S(60)
                pts = [(x + math.cos(a + j * 2.094) * S(90), y + math.sin(a + j * 2.094) * S(90)) for j in range(3)]
                d.polygon(pts, fill=(240, 170, 50), outline=(200, 120, 30))
        elif nome == "carrinho":
            # carrinho de supermercado generico de arame, rodinhas girando e leve deslize
            dx = S(30) * math.sin(t * 3)
            x0, x1, yt, yb = cx - S(330) + dx, cx + S(250) + dx, cy - S(230), cy + S(110)
            cz = (170, 175, 185)
            d.polygon([(x0, yt), (x1, yt), (x1 - S(60), yb), (x0 + S(40), yb)], outline=cz, width=int(S(12)))
            for k in range(1, 7):
                xa = x0 + (x1 - x0) * k / 7; xb = x0 + S(40) + (x1 - S(60) - x0 - S(40)) * k / 7
                d.line((xa, yt, xb, yb), fill=cz, width=int(S(6)))
            for k in range(1, 4):
                y = yt + (yb - yt) * k / 4; fr = (y - yt) / (yb - yt)
                d.line((x0 + S(40) * fr, y, x1 - S(60) * fr, y), fill=cz, width=int(S(6)))
            d.line((x0, yt, x0 - S(90), yt - S(70)), fill=cz, width=int(S(14)))
            d.line((x0 - S(110), yt - S(70), x0 - S(60), yt - S(70)), fill=(220, 40, 40), width=int(S(26)))
            d.line((x0 + S(40), yb, x0 + S(20), yb + S(120)), fill=cz, width=int(S(12)))
            d.line((x1 - S(60), yb, x1 - S(70), yb + S(120)), fill=cz, width=int(S(12)))
            d.line((x0 + S(20), yb + S(120), x1 - S(70), yb + S(120)), fill=cz, width=int(S(12)))
            for wx in (x0 + S(20), x1 - S(70)):
                wy = yb + S(170); r = S(42)
                d.ellipse((wx - r, wy - r, wx + r, wy + r), fill=(40, 40, 45))
                a = t * 12 + wx
                d.line((wx, wy, wx + math.cos(a) * r, wy + math.sin(a) * r), fill=(150, 150, 160), width=int(S(6)))
        elif nome == "cadeira_dobravel":
            # duas cadeiras dobraveis de madeira, rodinhas embaixo, cesta de arame surgindo em cima
            mad, mad2 = (170, 115, 60), (120, 75, 35)
            for sx in (-1, 1):
                bx = cx + sx * S(170)
                d.line((bx - S(110), cy - S(300), bx + S(90), cy + S(230)), fill=mad2, width=int(S(26)))
                d.line((bx + S(110), cy - S(300), bx - S(90), cy + S(230)), fill=mad, width=int(S(26)))
                d.rectangle((bx - S(130), cy - S(30), bx + S(130), cy + S(5)), fill=mad)
                d.rectangle((bx - S(110), cy - S(320), bx + S(110), cy - S(260)), fill=mad2)
                for wx in (bx - S(90), bx + S(90)):
                    r = S(30); wy = cy + S(260)
                    d.ellipse((wx - r, wy - r, wx + r, wy + r), fill=(40, 40, 45))
            k = min(1, t * 2.5); yb = cy - S(40) - S(300) * (1 - k)
            for kk in range(9):
                x = cx - S(260) + kk * S(65)
                d.line((x, yb - S(160), x + S(10), yb), fill=(185, 190, 200), width=int(S(6)))
            for y in (yb - S(160), yb - S(80), yb):
                d.line((cx - S(260), y, cx + S(270), y), fill=(185, 190, 200), width=int(S(7)))
        elif nome == "pasta_dente":
            # tubo de pasta de dente generico sendo apertado, fio de pasta caindo na escova
            k = 0.5 + 0.5 * math.sin(t * 5)
            aperto = S(40) * k
            d.polygon([(cx - S(380), cy - S(80)), (cx + S(120), cy - S(110) + aperto), (cx + S(120), cy + S(110) - aperto), (cx - S(380), cy + S(80))], fill=(245, 245, 250), outline=(180, 190, 210))
            d.rectangle((cx - S(400), cy - S(90), cx - S(370), cy + S(90)), fill=(200, 205, 215))
            d.polygon([(cx - S(200), cy - S(95)), (cx - S(60), cy - S(100) + aperto * .6), (cx - S(60), cy + S(100) - aperto * .6), (cx - S(200), cy + S(95))], fill=(40, 110, 220))
            d.rectangle((cx + S(120), cy - S(40), cx + S(200), cy + S(40)), fill=(230, 230, 240))
            d.rounded_rectangle((cx + S(200), cy - S(55), cx + S(270), cy + S(55)), radius=int(S(12)), fill=(40, 110, 220))
            L = S(60 + 200 * ((t * 1.5) % 1))
            d.rounded_rectangle((cx + S(210), cy + S(50), cx + S(260), cy + S(50) + L), radius=int(S(24)), fill=(250, 250, 255), outline=(120, 180, 240), width=int(S(5)))
            d.rounded_rectangle((cx - S(150), cy + S(330), cx + S(420), cy + S(370)), radius=int(S(20)), fill=(80, 170, 230))
            for kk in range(7):
                x0 = cx + S(150) + kk * S(36)
                d.rectangle((x0, cy + S(270), x0 + S(22), cy + S(330)), fill=(245, 245, 250))
        elif nome == "liquidificador":
            # liquidificador generico anos 30/50: base cromada escalonada, copo de vidro com gelo girando
            d.polygon([(cx - S(200), cy + S(350)), (cx + S(200), cy + S(350)), (cx + S(150), cy + S(150)), (cx - S(150), cy + S(150))], fill=(200, 205, 215), outline=(120, 125, 135), width=int(S(6)))
            d.rectangle((cx - S(170), cy + S(120), cx + S(170), cy + S(160)), fill=(160, 165, 175))
            for kk in range(3):
                bx = cx - S(80) + kk * S(80)
                d.ellipse((bx - S(18), cy + S(240), bx + S(18), cy + S(276)), fill=(40, 40, 45))
            d.polygon([(cx - S(130), cy + S(120)), (cx + S(130), cy + S(120)), (cx + S(170), cy - S(300)), (cx - S(170), cy - S(300))], fill=(190, 225, 235), outline=(240, 250, 255), width=int(S(8)))
            lv = cy - S(60) + S(12) * math.sin(t * 20)
            d.polygon([(cx - S(122), cy + S(110)), (cx + S(122), cy + S(110)), (cx + S(148), lv), (cx - S(148), lv)], fill=(240, 160, 180))
            for kk in range(6):
                a = t * 14 + kk * 1.05
                x = cx + math.cos(a) * S(90); y = cy + S(20) + math.sin(a * 1.3) * S(60)
                d.rectangle((x - S(26), y - S(26), x + S(26), y + S(26)), fill=(235, 250, 255), outline=(170, 210, 230), width=int(S(4)))
            d.rounded_rectangle((cx - S(185), cy - S(340), cx + S(185), cy - S(295)), radius=int(S(14)), fill=(40, 40, 45))
        elif nome == "cortador_grama":
            # cortador de grama manual de cilindro, lamina em espiral girando, grama voando
            d.rectangle((cx - S(460), cy + S(230), cx + S(460), cy + S(300)), fill=(60, 150, 60))
            for kk in range(40):
                x = cx - S(460) + kk * S(23)
                d.line((x, cy + S(230), x + S(6), cy + S(190)), fill=(80, 180, 70), width=int(S(5)))
            wx, wy, r = cx - S(60), cy + S(140), S(95)
            d.line((wx, wy, cx + S(360), cy - S(330)), fill=(140, 95, 50), width=int(S(22)))
            d.line((cx + S(310), cy - S(360), cx + S(420), cy - S(300)), fill=(140, 95, 50), width=int(S(26)))
            d.ellipse((wx - r, wy - r, wx + r, wy + r), fill=(60, 60, 65), outline=(30, 30, 35), width=int(S(8)))
            for kk in range(5):
                a = t * 10 + kk * 1.2566
                d.line((wx, wy, wx + math.cos(a) * r * .9, wy + math.sin(a) * r * .9), fill=(200, 205, 215), width=int(S(10)))
            d.ellipse((wx - S(20), wy - S(20), wx + S(20), wy + S(20)), fill=(200, 60, 40))
            d.ellipse((wx - S(230), wy + S(50), wx - S(150), wy + S(130)), fill=(60, 60, 65))
            for kk in range(8):
                f = (t * 2 + kk / 8) % 1
                x = wx - S(120) - f * S(300); y = wy + S(60) - math.sin(f * 3.14) * S(200)
                d.line((x, y, x + S(18), y - S(14)), fill=(90, 200, 80), width=int(S(7)))
        elif nome == "museu":
            d.polygon([(cx - S(420), cy - S(180)), (cx, cy - S(400)), (cx + S(420), cy - S(180))], fill=(230, 225, 215))
            for k in range(5): d.rectangle((cx - S(380) + k * S(180), cy - S(150), cx - S(320) + k * S(180), cy + S(300)), fill=(240, 235, 225))
            d.rectangle((cx - S(440), cy + S(300), cx + S(440), cy + S(370)), fill=(210, 205, 195))
            d.rectangle((cx - S(90), cy - S(40), cx + S(90), cy + S(140)), fill=(255, 230, 80))
        return im

    # ---------------- tipos de cena ----------------
    def titulo(linhas, amarela="-1", objeto="", cor="roxo"):
        L = linhas.split(";"); a = int(amarela)
        def f(t):
            im = fundo(cor)
            if objeto: obj(im, objeto, W / 2, 1120, .95, t)
            d = ImageDraw.Draw(im)
            # capa: título dentro da área segura do recorte 3:4 (y 240..1680), visível desde o 1º quadro
            for k, l in enumerate(L):
                tk = t * 6 - k * .5
                sz = int(104 * (1 + .25 * max(0, min(1, 1 - tk * 2)))) if tk > 0 else 104
                fit(d, W / 2, 360 + k * 130 - (sz - 104) * .5, l, sz, AMA if k == a else BRANCO, stroke=9)
            return im
        return f

    def ano(a, subt="", cor="azul"):
        def f(t):
            im = fundo(cor); d = ImageDraw.Draw(im)
            rnd = random.Random(3)
            for i in range(14):
                x = i * 80; h = rnd.randint(250, 700)
                d.rectangle((x, 1650 - h, x + 70, 1650), fill=(28, 30, 55))
                for j in range(0, h - 40, 60):
                    for k in (12, 42):
                        if rnd.random() > .5: d.rectangle((x + k, 1650 - h + 30 + j, x + k + 16, 1650 - h + 52 + j), fill=(255, 210, 120))
            d.rectangle((0, 1650, W, H), fill=(12, 12, 25))
            cartela(im, a, 560, 230)
            if subt: fit(d, W / 2, 920, subt, 60, AMA, var="Bold Italic")
            return im
        return f

    def card(txt, subt="", cor="azul", objeto=""):
        def f(t):
            im = fundo(cor)
            d = ImageDraw.Draw(im)
            if objeto: obj(im, objeto, W / 2, 1130, .65, t)
            else:
                for i in range(5):
                    blob(d, 140 + i * 200, 1150 + 60 * math.sin(t * 6 + i * 1.3), 90, CORES[(i + len(txt)) % 5], i + len(txt))
            sz = 150
            while d.textlength(txt, font=fonte(MONT, sz, "Black Italic")) > 880: sz -= 6
            cartela(im, txt, 420, int(sz * (.85 + .15 * min(1, t * 5))))
            if subt: fit(d, W / 2, 700, subt, 66, AMA, var="Bold Italic")
            return im
        return f

    def riscado(txt, subt="", cor="escuro"):
        L = txt.split(";")
        def f(t):
            im = fundo(cor); d = ImageDraw.Draw(im)
            y0 = 700 - 60 * len(L)
            for k, l in enumerate(L): fit(d, W / 2, y0 + k * 130, l, 110, BRANCO, stroke=6)
            p = min(1, max(0, (t - .2) * 3))
            tw = max(d.textlength(l, font=fonte(MONT, 110, "Black Italic")) for l in L); tw = min(tw, 980)
            x0, x1 = W / 2 - tw / 2 - 30, W / 2 + tw / 2 + 30; ya, yb = y0 - 20, y0 + 130 * len(L) + 10
            if p > 0:
                d.line((x0, ya, x0 + (x1 - x0) * p, ya + (yb - ya) * p), fill=VERM, width=24)
                d.line((x1, ya, x1 - (x1 - x0) * p, ya + (yb - ya) * p), fill=VERM, width=24)
            if subt and t > .45: fit(d, W / 2, 1180, subt, 80, VERM)
            return im
        return f

    def lista(itens, titulo_="", cor="escuro"):
        I = itens.split(";")
        def f(t):
            im = fundo(cor); d = ImageDraw.Draw(im)
            if titulo_: fit(d, W / 2, 250, titulo_, 80, AMA)
            n = int(len(I) * min(1, t * 1.3)) + 1
            for k, it in enumerate(I[:n]):
                y = 420 + k * 175; c = CORES[k % 5]
                fnt = fonte(POP, 62); w = d.textlength(it, font=fnt)
                x0 = W / 2 - w / 2 - 50
                d.rounded_rectangle((x0, y, x0 + w + 100, y + 130), 40, fill=c)
                d.text((x0 + 50, y + 25), it, font=fnt, fill=BRANCO, stroke_width=4, stroke_fill=(0, 0, 0))
            return im
        return f

    def grafico(direcao="sobe", rotulo="", cor=""):
        sobe = direcao == "sobe"; cl = (60, 220, 110) if sobe else VERM
        def f(t):
            im = base((5, 18, 10) if sobe else (18, 5, 8)); d = ImageDraw.Draw(im)
            for x in range(0, W, 90): d.line((x, 0, x, H), fill=(20, 60, 30) if sobe else (60, 15, 20), width=2)
            for y in range(0, H, 90): d.line((0, y, W, y), fill=(20, 60, 30) if sobe else (60, 15, 20), width=2)
            base_pts = [(80, 1450), (250, 1380), (380, 1420), (520, 1150), (650, 1200), (800, 850), (1000, 520)]
            pts = base_pts if sobe else [(x, 2000 - y) for x, y in base_pts]
            n = max(2, int(len(pts) * min(1, t * 1.4)) + 1); p = pts[:min(n, len(pts))]
            d.line(p, fill=cl, width=22, joint="curve")
            ex, ey = p[-1]
            d.ellipse((ex - 26, ey - 26, ex + 26, ey + 26), fill=cl)
            if rotulo: fit(d, W / 2, 330 if not sobe else 1560 - 1250, rotulo, 90, cl)
            return im
        return f

    def objeto_(nome, topo="", cor="azul", amarelo=""):
        def f(t):
            im = fundo(cor); obj(im, nome, W / 2, 1000, 1.0, t)
            d = ImageDraw.Draw(im)
            if topo: fit(d, W / 2, 230, topo, 84, AMA if amarelo else BRANCO)
            return im
        return f

    def duas(a, b, cor="roxo"):
        A, B = a.split(";"), b.split(";")
        def f(t):
            im = fundo(cor); d = ImageDraw.Draw(im)
            for k, l in enumerate(A): fit(d, W / 2, 380 + k * 115, l, 92, BRANCO)
            if t > .4:
                for k, l in enumerate(B): fit(d, W / 2, 860 + k * 115, l, 92, AMA)
            return im
        return f

    def interro(txt, cor="escuro"):
        def f(t):
            im = fundo(cor); d = ImageDraw.Draw(im)
            s = 1 + .08 * math.sin(t * 12)
            ctext(d, W / 2 + 40, 380 - 200 * (s - 1), "?", fonte(MONT, int(800 * s), "Black Italic"), AMA, 10)
            fit(d, W / 2, 1300, txt, 72, VERM)
            return im
        return f

    def contador(a, b, rot="", cor="escuro"):
        a, b = int(a), int(b)
        def f(t):
            im = fundo(cor); d = ImageDraw.Draw(im)
            n = int(a + (b - a) * min(1, t * 1.1))
            fit(d, W / 2, 330, rot, 80, AMA)
            ctext(d, W / 2, 520, str(n), fonte(MONT, 380, "Black Italic"), BRANCO, 10)
            fit(d, W / 2, 1000, "DEU ERRADO", 100, VERM) if (int(t * 12) % 2 == 0) else None
            return im
        return f


    # fundo 3D renderizado pela pasta cena3d (quadros em $TRES_DIR/NN_<tomada>/0000.jpg ...)
    _tres_cache = {}
    def tres(tomada, modo="", a="", b="", c=""):
        import glob, os
        base_dir = os.environ.get("TRES_DIR", "")
        if tomada not in _tres_cache:
            ds = sorted(glob.glob(os.path.join(base_dir, "*_" + tomada)))
            fs = sorted(glob.glob(os.path.join(ds[0], "*.jpg"))) if ds else []
            _tres_cache[tomada] = fs
        def f(t):
            fs = _tres_cache[tomada]
            if fs:
                k = min(len(fs) - 1, int(round(t * len(fs))))
                im = Image.open(fs[k]).convert("RGB").resize((W, H), Image.LANCZOS)
            else:
                im = fundo("escuro")
            # véu escuro suave atrás do texto (y 200 a 900) pra legibilidade
            if modo:
                ov = Image.new("L", (W, H), 0); od = ImageDraw.Draw(ov)
                for y in range(150, 1000, 10):
                    od.rectangle((0, y, W, y + 10), fill=int(110 * math.sin(math.pi * (y - 150) / 850)))
                im = Image.composite(Image.new("RGB", (W, H), (0, 0, 0)), im, ov)
            d = ImageDraw.Draw(im)
            if modo == "titulo":
                L = a.split(";"); am = int(b or -1)
                for kk, l in enumerate(L):
                    tk = t * 6 - kk * .5
                    sz = int(104 * (1 + .25 * max(0, min(1, 1 - tk * 2)))) if tk > 0 else 104
                    fit(d, W / 2, 360 + kk * 130 - (sz - 104) * .5, l, sz, AMA if kk == am else BRANCO, stroke=9)
            elif modo == "card":
                sz = 150
                while d.textlength(a, font=fonte(MONT, sz, "Black Italic")) > 880: sz -= 6
                cartela(im, a, 420, int(sz * (.85 + .15 * min(1, t * 5))))
                if b: fit(d, W / 2, 700, b, 66, AMA, var="Bold Italic")
            elif modo == "topo":
                fit(d, W / 2, 300, a, 84, AMA)
            return im
        return f

    g["GEN"] = {"tres": tres, "contador": contador, "titulo": titulo, "ano": ano, "card": card, "riscado": riscado, "lista": lista, "grafico": grafico,
                "obj": objeto_, "duas": duas, "interro": interro}

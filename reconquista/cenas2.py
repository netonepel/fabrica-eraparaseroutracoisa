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
              "laranja": ((200, 90, 20), (90, 30, 10)), "teal": ((10, 80, 90), (4, 25, 30)),
              "vinho": ((95, 15, 50), (28, 5, 16)), "rosa": ((170, 55, 105), (60, 12, 40)), "noite": ((25, 22, 55), (8, 6, 20))}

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
        elif nome in ("celular", "celular_visto", "celular_lupa"):
            # celular com conversa: balões entram com t; "visto" mostra dois tracinhos sem resposta
            w, h = S(420), S(800)
            d.rounded_rectangle((cx - w / 2 - S(18), cy - h / 2 - S(18), cx + w / 2 + S(18), cy + h / 2 + S(18)), int(S(70)), fill=(20, 20, 26))
            d.rounded_rectangle((cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), int(S(55)), fill=(245, 238, 242))
            d.rectangle((cx - w / 2, cy - h / 2 + S(40), cx + w / 2, cy - h / 2 + S(130)), fill=(225, 70, 120))
            d.ellipse((cx - w / 2 + S(25), cy - h / 2 + S(55), cx - w / 2 + S(85), cy - h / 2 + S(115)), fill=(255, 200, 215))
            d.rounded_rectangle((cx - w / 2 + S(105), cy - h / 2 + S(70), cx + S(40), cy - h / 2 + S(100)), int(S(12)), fill=(255, 235, 240))
            bal = [(-1, 140, .55), (1, 260, .7), (-1, 380, .45), (1, 500, .62)]
            n = int(1 + t * 5)
            for k, (lado, yy, ww) in enumerate(bal[:n]):
                bw = w * ww; y1 = cy - h / 2 + S(yy) + S(40)
                if lado < 0: x1 = cx - w / 2 + S(25); cor = (255, 255, 255)
                else: x1 = cx + w / 2 - S(25) - bw; cor = (255, 150, 180)
                d.rounded_rectangle((x1, y1, x1 + bw, y1 + S(85)), int(S(30)), fill=cor, outline=(220, 200, 210), width=int(S(3)))
                for q in range(2): d.rounded_rectangle((x1 + S(22), y1 + S(20) + q * S(28), x1 + bw - S(40) - q * S(50), y1 + S(36) + q * S(28)), int(S(8)), fill=(205, 190, 200) if lado < 0 else (255, 225, 235))
            if nome == "celular_visto":
                yv = cy + h / 2 - S(140); xv = cx + w / 2 - S(110)
                for q in range(2): d.line((xv + q * S(26), yv + S(18), xv + S(14) + q * S(26), yv + S(34), xv + S(44) + q * S(26), yv), fill=(60, 150, 255), width=int(S(8)))
                if int(t * 6) % 2 == 0:
                    for q in range(3): d.ellipse((cx - w / 2 + S(40) + q * S(40), cy + h / 2 - S(95), cx - w / 2 + S(64) + q * S(40), cy + h / 2 - S(71)), fill=(170, 160, 170))
            if nome == "celular_lupa":
                lx = cx + S(140) + S(60) * math.sin(t * 5); ly = cy - S(40) + S(80) * math.cos(t * 4); r = S(150)
                d.ellipse((lx - r, ly - r, lx + r, ly + r), outline=(255, 210, 120), width=int(S(26)))
                d.line((lx + r * .7, ly + r * .7, lx + r * 1.7, ly + r * 1.7), fill=(255, 210, 120), width=int(S(42)))
        elif nome in ("coracao_partido", "coracao_remendado"):
            # coração em duas metades; partido = separa com t; remendado = junta com t e ganha pontos de costura
            vermelho = (230, 55, 95)
            sep = S(90) * (t if nome == "coracao_partido" else (1 - min(1, t * 1.6)))
            r = S(150)
            racha = [(0, -r * .75), (-S(35), -r * .2), (S(30), r * .25), (-S(25), r * .8), (0, r * 1.4), (0, r * 2.3)]
            for lado in (-1, 1):
                ox = cx + lado * sep; oy = cy + (sep * .3 if lado > 0 else 0)
                L = Image.new("L", im.size, 0); dl = ImageDraw.Draw(L)
                dl.ellipse((ox - 2 * r, oy - r, ox, oy + r * .9), fill=255); dl.ellipse((ox, oy - r, ox + 2 * r, oy + r * .9), fill=255)
                dl.polygon([(ox - 1.95 * r, oy + r * .1), (ox + 1.95 * r, oy + r * .1), (ox, oy + 2.3 * r)], fill=255)
                M = Image.new("L", im.size, 0); dm = ImageDraw.Draw(M)
                pts = [(ox + x, oy + y) for x, y in racha]
                if lado < 0: dm.polygon([(ox - 3 * r, oy - 2 * r)] + [(ox + x, oy - 2 * r) for x, _ in racha[:1]] + pts + [(ox, oy + 3 * r), (ox - 3 * r, oy + 3 * r)], fill=255)
                else: dm.polygon([(ox + 3 * r, oy - 2 * r)] + [(ox + x, oy - 2 * r) for x, _ in racha[:1]] + pts + [(ox, oy + 3 * r), (ox + 3 * r, oy + 3 * r)], fill=255)
                from PIL import ImageChops
                mask = ImageChops.multiply(L, M)
                im.paste(vermelho, (0, 0), mask)
                d = ImageDraw.Draw(im)
                d.ellipse((ox - 1.6 * r + lado * 0, oy - r * .6, ox - 1.1 * r, oy - r * .2), fill=(255, 140, 165)) if lado < 0 else None
            if nome == "coracao_remendado" and t > .6:
                for k in range(1, 5):
                    x, y = cx + racha[k][0], cy + racha[k][1]
                    d.line((x - S(38), y - S(12), x + S(38), y + S(12)), fill=(255, 245, 235), width=int(S(10)))
        elif nome == "cerebro":
            rosa = (240, 150, 175); esc = (200, 100, 135)
            d.ellipse((cx - S(330), cy - S(230), cx + S(330), cy + S(230)), fill=rosa)
            d.ellipse((cx + S(80), cy + S(120), cx + S(300), cy + S(300)), fill=rosa)
            d.rectangle((cx + S(60), cy + S(200), cx + S(130), cy + S(380)), fill=esc)
            rnd = random.Random(5)
            for k in range(14):
                x0 = cx + rnd.uniform(-S(280), S(250)); y0 = cy + rnd.uniform(-S(190), S(170))
                d.arc((x0 - S(70), y0 - S(40), x0 + S(70), y0 + S(40)), rnd.randint(0, 180), rnd.randint(200, 360), fill=esc, width=int(S(12)))
            d.line((cx, cy - S(225), cx - S(10), cy + S(100)), fill=esc, width=int(S(12)))
            g_ = .5 + .5 * math.sin(t * 16); rr = S(70 + 50 * g_)
            for k in range(4, 0, -1):
                a = int(80 + 40 * k); d.ellipse((cx - S(60) - rr * k / 3, cy + S(40) - rr * k / 3, cx - S(60) + rr * k / 3, cy + S(40) + rr * k / 3), fill=(255, 230, min(255, a)) if k == 1 else (255, 200 + k * 10, 90))
        elif nome == "casal":
            # duas pessoas estilizadas (sem rosto) que se aproximam com t
            gap = S(260) * (1 - min(1, t * 1.4)) + S(120)
            for lado, cor in ((-1, (120, 140, 255)), (1, (255, 120, 160))):
                x = cx + lado * gap
                d.ellipse((x - S(70), cy - S(330), x + S(70), cy - S(190)), fill=(255, 220, 200))
                d.rounded_rectangle((x - S(110), cy - S(170), x + S(110), cy + S(200)), int(S(60)), fill=cor)
                d.rectangle((x - S(80), cy + S(190), x - S(20), cy + S(400)), fill=(40, 40, 60)); d.rectangle((x + S(20), cy + S(190), x + S(80), cy + S(400)), fill=(40, 40, 60))
            if t > .65:
                k = 1 + .15 * math.sin(t * 20); r = S(45) * k; y = cy - S(420)
                d.ellipse((cx - 2 * r, y - r, cx, y + r * .9), fill=(255, 80, 120)); d.ellipse((cx, y - r, cx + 2 * r, y + r * .9), fill=(255, 80, 120))
                d.polygon([(cx - 1.95 * r, y + r * .1), (cx + 1.95 * r, y + r * .1), (cx, y + 2.3 * r)], fill=(255, 80, 120))
        elif nome == "ciclo":
            # setas em círculo girando: vai e volta
            ang0 = t * 4
            for k in range(2):
                a1 = ang0 + k * math.pi; r = S(300)
                pts = [(cx + r * math.cos(a1 + q * .05), cy + r * math.sin(a1 + q * .05)) for q in range(50)]
                d.line(pts, fill=(255, 125, 160) if k == 0 else (255, 210, 120), width=int(S(48)))
                ex, ey = pts[-1]; a2 = a1 + 2.5
                tx, ty = -math.sin(a2), math.cos(a2)
                d.polygon([(ex + tx * S(70), ey + ty * S(70)), (ex - ty * S(55), ey + tx * S(55)), (ex + ty * S(55), ey - tx * S(55))], fill=(255, 125, 160) if k == 0 else (255, 210, 120))
        elif nome == "carta":
            w, h = S(620), S(400); y = cy + S(30) * math.sin(t * 6)
            d.rectangle((cx - w / 2, y - h / 2, cx + w / 2, y + h / 2), fill=(250, 240, 230), outline=(200, 170, 160), width=int(S(6)))
            d.line((cx - w / 2, y - h / 2, cx, y + S(40), cx + w / 2, y - h / 2), fill=(200, 170, 160), width=int(S(8)))
            r = S(45); yy = y + S(10)
            d.ellipse((cx - 2 * r, yy - r, cx, yy + r * .9), fill=(220, 40, 80)); d.ellipse((cx, yy - r, cx + 2 * r, yy + r * .9), fill=(220, 40, 80))
            d.polygon([(cx - 1.95 * r, yy + r * .1), (cx + 1.95 * r, yy + r * .1), (cx, yy + 2.3 * r)], fill=(220, 40, 80))
        elif nome == "olhos_revirados":
            # desprezo: dois olhos revirando
            for lado in (-1, 1):
                x = cx + lado * S(190)
                d.ellipse((x - S(150), cy - S(110), x + S(150), cy + S(110)), fill=(255, 255, 255), outline=(30, 30, 30), width=int(S(10)))
                px = x + S(60) * math.sin(t * 6); py = cy - S(55) - S(20) * abs(math.cos(t * 6))
                d.ellipse((px - S(55), py - S(55), px + S(55), py + S(55)), fill=(60, 40, 30)); d.ellipse((px - S(22), py - S(22), px + S(22), py + S(22)), fill=(0, 0, 0))
                d.line((x - S(160), cy - S(170) - lado * S(10), x + S(160), cy - S(190) + lado * S(10)), fill=(40, 25, 20), width=int(S(26)))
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
            if objeto: obj(im, objeto, W / 2, 1230 if objeto.startswith('celular') else 1120, .8 if objeto.startswith('celular') else .95, t)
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

    g["GEN"] = {"contador": contador, "titulo": titulo, "ano": ano, "card": card, "riscado": riscado, "lista": lista, "grafico": grafico,
                "obj": objeto_, "duas": duas, "interro": interro}

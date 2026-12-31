#!/usr/bin/env python3
"""Técnica 11 - síntese de ambiência (numpy/scipy, sem amostras gravadas).

Uso (de dentro da pasta da fábrica):
    python3 cena3d/audio_synthesis.py r_guarda_chuva aud_r_guarda_chuva

Lê roteiros/<roteiro>.py (FALAS) e <aud>/NN.wav, monta a linha do tempo igual ao
render.py (cada fala + 0,05 s de pausa) e grava <aud>/amb.wav: mono, 16 bits, mesma
taxa das falas e exatamente o mesmo número de amostras da voz concatenada.

Camadas por tomada (a cena de cada fala começa com "tres|<tomada>|..."):
  deserto/deserto2/rei/sombra  vento quente (rosa filtrado + rajadas), tecido tremulando,
                               sininhos distantes
  transicao                    vento crescendo, trovão distante, chuva começando (rampa)
  londres/londres2/hanway      chuva (lavagem + gotas granulares), tiques no guarda-chuva,
                               passos molhados ~2/s, pingos de calha
  lama                         cascos em pedra, rodas de carruagem, splash no meio, chuva leve
  multidao                     chuva + murmúrio sintetizado (formantes, sem palavras) + passos
  interro / cta                resto leve de chuva
Crossfade de ~0,3 s entre tomadas; "fump" de guarda-chuva abrindo no início da fala 0 e no
início da tomada londres. A faixa 1-4 kHz é abaixada enquanto há voz. Pico em -12 dBFS.

TEMAS NOVOS (cada vídeo um tema): o roteiro pode ter um dicionário opcional
    AMBIENCIA = {"<tomada>": "<preset>", ...}
com um preset por tomada 3D. Presets:
  estudio          room tone quase silencioso (estúdio de produto)
  cozinha          zumbido de geladeira (liga/desliga devagar) + fervura leve (borbulhas)
  oficina          zumbido de lâmpada + ferramentas distantes (marteladas, catraca)
  laboratorio      borbulhas de frasco + relógio (tique-taque) + room tone
  farmacia_antiga  sala quente, relógio lento, tilintar de vidro de vez em quando, rua abafada lá fora
  fabrica          máquinas ritmadas (prensa batendo), esteira roncando, ar comprimido
  rua_moderna      trânsito (carros passando), passarinhos, passos secos
  rua_antiga       vento leve, cascos e passos em pedra ao longe, sino distante
  deserto          vento quente, tecido tremulando, sininhos (o mesmo do guarda-chuva)
  chuva            chuva com passos molhados e pingos de calha (o mesmo de londres)
  room             room tone suave (também é o padrão)
  (também aceitos: transicao, lama, multidao, que são as camadas do guarda-chuva)
Regras: tomada com preset usa o preset; tomada com nome do guarda-chuva usa a camada antiga;
qualquer outra tomada 3D sem preset ganha room tone suave; falas 2D (interro, cta) herdam o som da
fala anterior. O nível dos temas novos é absoluto (room tone fica baixo de verdade; não é normalizado
para cima). Roteiro só com tomadas do guarda-chuva e sem AMBIENCIA (r_guarda_chuva): saída idêntica à
de antes, amostra por amostra.
"""
import importlib.util
import os
import sys
import wave

import numpy as np
from scipy import signal

GAP = 0.05
SEED = 1750  # ano do Hanway: determinístico
PEAK_DBFS = -12.0

DESERTO = {"deserto", "deserto2", "rei", "sombra"}
LONDRES = {"londres", "londres2", "hanway", "chuva"}  # "chuva" = preset dos temas novos
LEGADO = DESERTO | LONDRES | {"transicao", "lama", "multidao"}
PRESETS_NOVOS = {"estudio", "cozinha", "oficina", "laboratorio", "farmacia_antiga", "fabrica",
                 "rua_moderna", "rua_antiga", "room"}
GANHO_NOVO = 10 ** (-9 / 20)  # temas novos: camada cheia (pico 1) sai a -9 dBFS antes do limitador


# ----------------------------------------------------------------- utilidades
def ler_wav(p):
    with wave.open(p) as w:
        sr = w.getframerate()
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16)
        if w.getnchannels() > 1:
            a = a.reshape(-1, w.getnchannels())[:, 0]
    return sr, a


def bp(x, lo, hi, sr, order=2):
    sos = signal.butter(order, [lo, min(hi, sr / 2 * 0.95)], "bandpass", fs=sr, output="sos")
    return signal.sosfilt(sos, x)


def lp(x, f, sr, order=2):
    return signal.sosfilt(signal.butter(order, f, "lowpass", fs=sr, output="sos"), x)


def hp(x, f, sr, order=2):
    return signal.sosfilt(signal.butter(order, f, "highpass", fs=sr, output="sos"), x)


def rosa(n, rng):
    """Ruído rosa (1/f) por forma espectral."""
    X = np.fft.rfft(rng.standard_normal(n))
    f = np.arange(len(X)); f[0] = 1
    y = np.fft.irfft(X / np.sqrt(f), n)
    return y / (np.abs(y).max() + 1e-9)


def marrom(n, rng):
    y = np.cumsum(rng.standard_normal(n))
    y = hp(y, 20, 22050)
    return y / (np.abs(y).max() + 1e-9)


def lento(n, sr, rng, hz=0.3):
    """Envelope aleatório suave (0..1) que varia a ~hz."""
    k = max(4, int(n / sr * hz * 2) + 4)
    pts = rng.random(k)
    xs = np.linspace(0, n, k)
    e = np.interp(np.arange(n), xs, pts)
    e = lp(lp(e, hz * 2, sr, 1)[::-1], hz * 2, sr, 1)[::-1]
    e -= e.min(); e /= e.max() + 1e-9
    return e


def suaviza(e, sr, seg=0.3):
    """Crossfade: média móvel com janela de Hann de 'seg' segundos."""
    w = np.hanning(max(3, int(seg * sr))); w /= w.sum()
    pad = len(w)
    ep = np.concatenate([np.full(pad, e[0]), e, np.full(pad, e[-1])])
    return signal.fftconvolve(ep, w, "same")[pad:-pad]


def poe(out, ev, pos):
    """Soma o evento ev em out a partir da amostra pos (recorta nas bordas)."""
    if pos >= len(out):
        return
    if pos < 0:
        ev = ev[-pos:]; pos = 0
    m = min(len(ev), len(out) - pos)
    out[pos:pos + m] += ev[:m]


def decai(n, tau, sr):
    return np.exp(-np.arange(n) / (tau * sr))


# ----------------------------------------------------------------- eventos
def ev_fump(sr, rng):
    """Guarda-chuva abrindo: swoosh subindo + baque grave + estalo do tecido."""
    n = int(0.45 * sr); t = np.arange(n) / sr
    sw = bp(rng.standard_normal(n), 250, 2500, sr)
    env = np.clip(t / 0.16, 0, 1) ** 2 * np.exp(-np.clip(t - 0.16, 0, None) / 0.05)
    sw *= env * 0.5
    th0 = int(0.16 * sr)
    m = n - th0; tt = np.arange(m) / sr
    baque = np.sin(2 * np.pi * (95 - 40 * tt) * tt) * np.exp(-tt / 0.07)
    estalo = hp(rng.standard_normal(m), 300, sr) * np.exp(-tt / 0.012) * 0.35
    out = sw
    out[th0:] += baque * 0.9 + estalo
    return out


def ev_gota_fina(sr, rng):
    n = int(0.012 * sr)
    f = rng.uniform(4500, 8500)
    t = np.arange(n) / sr
    return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.0025)


def ev_tique(sr, rng):
    """Gota batendo no tecido esticado do guarda-chuva (tique grave próximo)."""
    n = int(0.05 * sr); t = np.arange(n) / sr
    f = rng.uniform(260, 420)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.012)
            + 0.3 * lp(rng.standard_normal(n), 900, sr) * np.exp(-t / 0.004))


def ev_passo(sr, rng, molhado=1.0, pedra=False):
    n = int(0.18 * sr); t = np.arange(n) / sr
    thud = np.sin(2 * np.pi * rng.uniform(70, 110) * t) * np.exp(-t / 0.035)
    spl = hp(rng.standard_normal(n), 4200, sr) * np.exp(-np.clip(t - 0.01, 0, None) / 0.05)
    spl *= np.clip(t / 0.01, 0, 1)
    out = thud * 0.8 + spl * 0.35 * molhado
    if pedra:
        out += bp(rng.standard_normal(n), 400, 900, sr) * np.exp(-t / 0.01) * 0.4
    return out


def ev_pingo_calha(sr, rng):
    """Plink de pingo caindo numa poça (seno com pitch descendo)."""
    n = int(0.16 * sr); t = np.arange(n) / sr
    f0 = rng.uniform(650, 900)
    fase = 2 * np.pi * np.cumsum(f0 * (1 - 0.35 * (1 - np.exp(-t / 0.03)))) / sr
    return np.sin(fase) * np.exp(-t / 0.045)


def ev_sino(sr, rng):
    """Sininho distante: parciais inarmônicas, com pouco agudo (está longe)."""
    n = int(1.6 * sr); t = np.arange(n) / sr
    f = rng.uniform(620, 880)
    out = np.zeros(n)
    for mult, amp, tau in ((1.0, 1.0, 0.6), (2.76, 0.45, 0.35), (5.40, 0.2, 0.18)):
        out += amp * np.sin(2 * np.pi * f * mult * t + rng.uniform(0, 6)) * np.exp(-t / tau)
    return lp(out * np.clip(t / 0.003, 0, 1), 3000, sr)


def ev_casco(sr, rng):
    """Casco de cavalo em pedra: estalo seco + corpo oco."""
    n = int(0.09 * sr); t = np.arange(n) / sr
    clk = bp(rng.standard_normal(n), 700, 2600, sr) * np.exp(-t / 0.006)
    corpo = np.sin(2 * np.pi * rng.uniform(220, 300) * t) * np.exp(-t / 0.02)
    return clk * 0.8 + corpo * 0.6


def ev_trovao(sr, rng, dur=3.2):
    n = int(dur * sr); t = np.arange(n) / sr
    r = marrom(n, rng)
    r = lp(r, 260, sr, 3)
    env = np.clip(t / 0.25, 0, 1) * np.exp(-t / (dur * 0.35))
    # ribombos: alguns picos dentro do envelope
    rib = np.ones(n)
    for _ in range(5):
        c = rng.uniform(0.1, dur * 0.7)
        rib += 0.8 * np.exp(-((t - c) / 0.18) ** 2)
    return r * env * rib


def ev_splash(sr, rng):
    """Splash forte de roda/casco numa poça: ruído com corte que desce + gotas caindo."""
    n = int(1.0 * sr); t = np.arange(n) / sr
    nz = rng.standard_normal(n)
    a = lp(nz, 5000, sr) * np.exp(-t / 0.12) * np.clip(t / 0.01, 0, 1)
    b = lp(nz, 900, sr) * np.exp(-t / 0.25)
    out = a * 0.8 + b * 0.7
    out[:int(0.09 * sr)] += np.sin(2 * np.pi * 70 * t[:int(0.09 * sr)]) * np.exp(-t[:int(0.09 * sr)] / 0.04)
    for _ in range(25):
        p = int(rng.uniform(0.15, 0.95) * sr)
        poe(out, ev_pingo_calha(sr, rng) * rng.uniform(0.05, 0.2), p)
    return out


# ----------------------------------------------------------------- camadas contínuas
def camada_vento(n, sr, rng):
    base = rosa(n, rng)
    rajada = 0.35 + 0.65 * lento(n, sr, rng, 0.25)
    grave = bp(base, 120, 700, sr)
    assobio = bp(rosa(n, rng), 500, 1100, sr, 3) * lento(n, sr, rng, 0.4)
    v = (grave / (np.abs(grave).max() + 1e-9) + 0.35 * assobio / (np.abs(assobio).max() + 1e-9)) * rajada
    return v, rajada


def camada_tecido(n, sr, rng, rajada):
    """Tecido do guarda-sol tremulando: ruído modulado a 10-18 Hz, mais forte nas rajadas."""
    t = np.arange(n) / sr
    fmod = 13 + 4 * lento(n, sr, rng, 0.5)
    fase = 2 * np.pi * np.cumsum(fmod) / sr
    am = (0.5 + 0.5 * np.sin(fase)) ** 3
    nz = bp(rng.standard_normal(n), 180, 1200, sr)
    x = nz * am * np.clip((rajada - 0.45) / 0.55, 0, 1) ** 1.5
    return x / (np.abs(x).max() + 1e-9)


def camada_sinos(n, sr, rng):
    out = np.zeros(n); p = int(rng.uniform(0.3, 1.0) * sr)
    while p < n:
        poe(out, ev_sino(sr, rng) * rng.uniform(0.4, 1.0), p)
        if rng.random() < 0.5:  # sininho batendo duas vezes
            poe(out, ev_sino(sr, rng) * 0.5, p + int(rng.uniform(0.12, 0.25) * sr))
        p += int(rng.uniform(1.2, 2.8) * sr)
    return out / (np.abs(out).max() + 1e-9)


def camada_chuva(n, sr, rng):
    lav = hp(rng.standard_normal(n), 3500, sr, 3) * 0.6 + bp(rosa(n, rng), 300, 1500, sr) * 0.5
    lav *= 0.85 + 0.15 * lento(n, sr, rng, 0.8)
    gotas = np.zeros(n)
    taxa = 140  # gotas/s
    pos = np.cumsum(rng.exponential(sr / taxa, int(n / sr * taxa * 1.2) + 10)).astype(int)
    for p in pos[pos < n]:
        poe(gotas, ev_gota_fina(sr, rng) * rng.uniform(0.1, 1.0), p)
    x = lav / (np.abs(lav).max() + 1e-9) + 0.5 * gotas / (np.abs(gotas).max() + 1e-9)
    return x / (np.abs(x).max() + 1e-9)


def camada_tiques(n, sr, rng):
    out = np.zeros(n)
    pos = np.cumsum(rng.exponential(sr / 9, int(n / sr * 12) + 10)).astype(int)
    for p in pos[pos < n]:
        poe(out, ev_tique(sr, rng) * rng.uniform(0.3, 1.0), p)
    return out / (np.abs(out).max() + 1e-9)


def camada_passos(n, sr, rng, bpm_hz=2.0, jitter=0.03, fase=0.0, molhado=1.0):
    out = np.zeros(n)
    p = fase * sr
    while p < n:
        poe(out, ev_passo(sr, rng, molhado) * rng.uniform(0.75, 1.0), int(p))
        p += sr / bpm_hz * (1 + rng.uniform(-jitter, jitter))
    return out / (np.abs(out).max() + 1e-9)


def camada_calha(n, sr, rng):
    out = np.zeros(n); p = int(0.4 * sr)
    while p < n:
        poe(out, ev_pingo_calha(sr, rng) * rng.uniform(0.6, 1.0), p)
        p += int(sr * rng.uniform(0.9, 1.6))
    return out / (np.abs(out).max() + 1e-9)


def camada_murmurio(n, sr, rng, vozes=12):
    """Murmúrio de multidão: ruído glotal por filtros de formantes que trocam a cada sílaba.
    Sem palavras: é só a textura de vogais misturadas."""
    vogais = [(730, 1090), (530, 1840), (270, 2290), (570, 840), (300, 870), (660, 1700)]
    out = np.zeros(n)
    blk = int(0.16 * sr)
    for _ in range(vozes):
        f0 = rng.uniform(95, 230)
        t = np.arange(n) / sr
        fase = 2 * np.pi * np.cumsum(f0 * (1 + 0.04 * np.sin(2 * np.pi * rng.uniform(0.2, 0.6) * t))) / sr
        glote = signal.sawtooth(fase) + 0.4 * rng.standard_normal(n)
        v = np.zeros(n)
        for s in range(0, n, blk):
            f1, f2 = vogais[rng.integers(len(vogais))]
            seg = glote[max(0, s - 400): s + blk]
            y = bp(seg, f1 * 0.8, f1 * 1.2, sr) + 0.5 * bp(seg, f2 * 0.85, f2 * 1.15, sr)
            y = y[(s - max(0, s - 400)):]
            v[s:s + len(y)] = y[:len(v[s:s + blk])]
        silaba = (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(rng.uniform(3, 5.5) + 0 * t) / sr)) ** 2
        frase = (lento(n, sr, rng, 0.6) > 0.35).astype(float)
        frase = suaviza(frase, sr, 0.15)
        out += v * silaba * frase * rng.uniform(0.5, 1.0)
    out = lp(out, 2200, sr, 3)  # longe: sem brilho
    return out / (np.abs(out).max() + 1e-9)


def camada_carruagem(n, sr, rng):
    """Rodas de carruagem em pedra: rumor grave modulado pela volta da roda + chacoalho."""
    t = np.arange(n) / sr
    rum = lp(marrom(n, rng), 180, sr, 2)
    roda = 0.6 + 0.4 * (0.5 + 0.5 * np.sin(2 * np.pi * 2.7 * t)) ** 4
    chac = bp(rng.standard_normal(n), 500, 1200, sr) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 7.3 * t))) * 0.15
    x = rum * roda + chac
    return x / (np.abs(x).max() + 1e-9)


def camada_cascos(n, sr, rng):
    """Trote: pares de batidas (cloc-cloc) a ~2,2 ciclos/s."""
    out = np.zeros(n); p = 0.05 * sr
    while p < n:
        poe(out, ev_casco(sr, rng) * rng.uniform(0.8, 1.0), int(p))
        poe(out, ev_casco(sr, rng) * rng.uniform(0.5, 0.75), int(p + 0.11 * sr))
        p += sr / 2.2 * (1 + rng.uniform(-0.02, 0.02))
    return out / (np.abs(out).max() + 1e-9)


# ----------------------------------------------------------------- presets dos temas novos
# Cada função devolve uma camada com pico ~1 (o ganho fica na tabela GANHOS). Usam um rng próprio
# para não mexer na sequência aleatória das camadas do guarda-chuva.
def norm(x):
    return x / (np.abs(x).max() + 1e-9)


def ev_bolha(sr, rng, f0=None):
    """Borbulha: seno curto com pitch subindo (bolha estourando na superfície)."""
    n = int(0.05 * sr); t = np.arange(n) / sr
    f = f0 or rng.uniform(350, 1100)
    fase = 2 * np.pi * np.cumsum(f * (1 + 0.8 * t / 0.05)) / sr
    return np.sin(fase) * np.exp(-t / 0.012) * np.clip(t / 0.002, 0, 1)


def ev_tique_relogio(sr, rng, f=2600):
    n = int(0.03 * sr); t = np.arange(n) / sr
    return bp(rng.standard_normal(n), f * 0.7, f * 1.3, sr) * np.exp(-t / 0.004)


def ev_clink(sr, rng):
    """Vidro tilintando: parciais agudas inarmônicas."""
    n = int(0.6 * sr); t = np.arange(n) / sr; f = rng.uniform(2200, 3400); out = np.zeros(n)
    for m, a, tau in ((1.0, 1.0, 0.18), (2.32, 0.5, 0.1), (4.1, 0.25, 0.05)):
        out += a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / tau)
    return out * np.clip(t / 0.001, 0, 1)


def ev_martelada(sr, rng, longe=True):
    n = int(0.35 * sr); t = np.arange(n) / sr
    clk = bp(rng.standard_normal(n), 900, 3500, sr) * np.exp(-t / 0.008)
    corpo = np.sin(2 * np.pi * rng.uniform(180, 260) * t) * np.exp(-t / 0.05)
    tom = np.sin(2 * np.pi * rng.uniform(1200, 1900) * t) * np.exp(-t / 0.09) * 0.3
    x = clk * 0.7 + corpo * 0.6 + tom
    return lp(x, 2500, sr) if longe else x


def ev_carro(sr, rng, dur=4.0):
    """Carro passando: ruído de pneu/motor com envelope que cresce e some (com leve doppler no filtro)."""
    n = int(dur * sr); t = np.arange(n) / sr
    c = dur / 2; env = 1 / (1 + ((t - c) / (dur * 0.16)) ** 2)
    nz = marrom(n, rng) * 0.6 + bp(rng.standard_normal(n), 300, 1500, sr) * 0.4
    motor = np.sin(2 * np.pi * np.cumsum(rng.uniform(60, 95) * (1.04 - 0.08 * (t > c))) / sr) * 0.3
    x = lp(nz + motor, 1800, sr) * env
    return x


def ev_passaro(sr, rng):
    n = int(rng.uniform(0.12, 0.3) * sr); t = np.arange(n) / sr
    f0 = rng.uniform(2800, 4500)
    f = f0 * (1 + 0.25 * np.sin(2 * np.pi * rng.uniform(15, 30) * t))
    return np.sin(2 * np.pi * np.cumsum(f) / sr) * np.sin(np.pi * t / t[-1]) ** 2


def ev_prensa(sr, rng):
    """Batida de prensa: baque grave + clangor metálico."""
    n = int(0.9 * sr); t = np.arange(n) / sr
    baque = np.sin(2 * np.pi * (70 - 25 * t) * t) * np.exp(-t / 0.09)
    clang = np.zeros(n)
    for m in (1.0, 1.41, 2.13, 2.9):
        clang += np.sin(2 * np.pi * 420 * m * t + rng.uniform(0, 6)) * np.exp(-t / (0.25 / m))
    return baque * 0.9 + lp(clang, 3500, sr) * 0.25 + bp(rng.standard_normal(n), 200, 2000, sr) * np.exp(-t / 0.02) * 0.4


def ev_ar(sr, rng):
    """Ar comprimido escapando."""
    n = int(rng.uniform(0.4, 0.9) * sr); t = np.arange(n) / sr
    return hp(rng.standard_normal(n), 2500, sr) * np.clip(t / 0.02, 0, 1) * np.exp(-t / (t[-1] * 0.5))


def espalha(n, sr, rng, ev, taxa, ganho=(0.5, 1.0), inicio=0.2):
    out = np.zeros(n)
    p = int(inicio * sr)
    while p < n:
        poe(out, ev(sr, rng) * rng.uniform(*ganho), p)
        p += int(rng.exponential(sr / taxa)) + int(0.02 * sr)
    return out


def regular(n, sr, rng, ev, periodo, jitter=0.0, ganho=1.0, inicio=0.1):
    out = np.zeros(n); p = inicio * sr
    while p < n:
        poe(out, ev(sr, rng) * ganho, int(p))
        p += periodo * sr * (1 + rng.uniform(-jitter, jitter))
    return out


def camada_room(n, sr, rng, brilho=400, hum=0.0):
    x = lp(rosa(n, rng), brilho, sr, 2) * (0.9 + 0.1 * lento(n, sr, rng, 0.2))
    if hum:
        t = np.arange(n) / sr
        x = norm(x) + hum * (np.sin(2 * np.pi * 60 * t) + 0.5 * np.sin(2 * np.pi * 120 * t))
    return norm(x)


def preset_camadas(nome, n, sr, rng):
    """Lista de (camada, ganho) do preset."""
    t = np.arange(n) / sr
    if nome == "estudio":
        ar = hp(rng.standard_normal(n), 5000, sr) * 0.05
        return [(norm(lp(marrom(n, rng), 180, sr) + ar), 0.05)]
    if nome == "room":
        return [(camada_room(n, sr, rng), 0.1)]
    if nome == "cozinha":
        liga = suaviza((lento(n, sr, rng, 0.05) > 0.3).astype(float), sr, 0.8)  # compressor liga/desliga
        hum = (np.sin(2 * np.pi * 100 * t) + 0.6 * np.sin(2 * np.pi * 150 * t) + 0.4 * bp(rng.standard_normal(n), 80, 300, sr))
        ferv = espalha(n, sr, rng, ev_bolha, 18, (0.2, 1.0)) + bp(rosa(n, rng), 200, 1200, sr) * 0.5 * (0.7 + 0.3 * lento(n, sr, rng, 2))
        return [(norm(hum) * (0.3 + 0.7 * liga), 0.18), (norm(ferv), 0.3), (camada_room(n, sr, rng), 0.08)]
    if nome == "oficina":
        f = 120.0
        buzz = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 12))
        buzz = bp(buzz, 100, 2500, sr) * (0.95 + 0.05 * np.sin(2 * np.pi * 0.7 * t))
        mart = espalha(n, sr, rng, ev_martelada, 0.7, (0.4, 1.0), 0.6)
        catraca = espalha(n, sr, rng, lambda sr_, r: regular(int(0.5 * sr_), sr_, r, lambda a, b: ev_tique_relogio(a, b, 1800), 0.06, 0.1), 0.25, (0.3, 0.6), 1.5)
        return [(norm(buzz), 0.09), (norm(mart), 0.5), (norm(catraca), 0.25), (camada_room(n, sr, rng, 500), 0.12)]
    if nome == "laboratorio":
        bolhas = espalha(n, sr, rng, ev_bolha, 9, (0.3, 1.0))
        tique = regular(n, sr, rng, lambda a, b: ev_tique_relogio(a, b, 2600), 0.5, 0.0) * np.where((np.arange(n) // int(0.5 * sr)) % 2 == 0, 1.0, 0.7)
        return [(norm(bolhas), 0.4), (norm(tique), 0.15), (camada_room(n, sr, rng, 350), 0.12)]
    if nome == "farmacia_antiga":
        tique = regular(n, sr, rng, lambda a, b: ev_tique_relogio(a, b, 1900), 1.0, 0.0)
        clink = espalha(n, sr, rng, ev_clink, 0.25, (0.3, 0.8), 1.0)
        rua = lp(marrom(n, rng), 300, sr) * (0.6 + 0.4 * lento(n, sr, rng, 0.15))
        return [(norm(tique), 0.18), (norm(clink), 0.22), (norm(rua), 0.16), (camada_room(n, sr, rng, 300), 0.14)]
    if nome == "fabrica":
        prensa = regular(n, sr, rng, ev_prensa, 1.25, 0.01, 1.0, 0.3)
        ronco = lp(marrom(n, rng), 160, sr) * (0.75 + 0.25 * np.sin(2 * np.pi * 6 * t) ** 2)
        chac = bp(rng.standard_normal(n), 600, 1800, sr) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 3.2 * t))) * 0.3
        ar = espalha(n, sr, rng, ev_ar, 0.3, (0.3, 0.7), 1.2)
        return [(norm(prensa), 0.45), (norm(ronco + chac), 0.3), (norm(ar), 0.15)]
    if nome == "rua_moderna":
        carros = espalha(n, sr, rng, lambda a, b: ev_carro(a, b, b.uniform(3, 5)), 0.35, (0.5, 1.0), 0.0)
        fundo = lp(marrom(n, rng), 400, sr) * (0.8 + 0.2 * lento(n, sr, rng, 0.2))
        aves = espalha(n, sr, rng, ev_passaro, 1.2, (0.3, 1.0), 0.5)
        passos = camada_passos(n, sr, rng, 1.8, 0.05, 0.3, 0.0)
        return [(norm(carros), 0.45), (norm(fundo), 0.3), (norm(aves), 0.12), (passos, 0.14)]
    if nome == "rua_antiga":
        v, raj = camada_vento(n, sr, rng)
        cascos = lp(camada_cascos(n, sr, rng), 1500, sr)
        passos = camada_passos(n, sr, rng, 1.9, 0.04, 0.1, 0.0)
        sino = espalha(n, sr, rng, ev_sino, 0.15, (0.4, 0.8), 2.0)
        return [(v, 0.25), (norm(cascos), 0.16), (passos, 0.18), (norm(sino), 0.08)]
    return [(camada_room(n, sr, rng), 0.1)]


# ----------------------------------------------------------------- principal
def tomada_de(cena):
    p = cena.split("|")
    if p[0] == "tres" and len(p) > 1:
        return p[1]
    return "resto"  # interro, cta e qualquer outra coisa


def main():
    roteiro, aud = sys.argv[1], sys.argv[2]
    base = os.getcwd()
    spec = importlib.util.spec_from_file_location("rot", os.path.join(base, "roteiros", roteiro + ".py"))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    falas = mod.FALAS

    srs, durs_n, voz = [], [], []
    for i in range(len(falas)):
        sr, a = ler_wav(os.path.join(base, aud, "%02d.wav" % i))
        srs.append(sr); durs_n.append(len(a)); voz.append(a)
    sr = srs[0]
    assert all(s == sr for s in srs), "taxas diferentes entre as falas"
    gap = int(GAP * sr)  # igual ao render.py
    inicios, p = [], 0
    for d in durs_n:
        inicios.append(p); p += d + gap
    N = p
    voz_cat = np.concatenate([np.concatenate([v.astype(np.float32), np.zeros(gap, np.float32)]) for v in voz])
    assert len(voz_cat) == N

    tomadas = [tomada_de(f[2]) for f in falas]
    ambiencia = getattr(mod, "AMBIENCIA", None) or {}
    # modo antigo (guarda-chuva): só tomadas conhecidas e sem AMBIENCIA -> mesmo resultado de antes
    legado = not ambiencia and all(tm in LEGADO or tm == "resto" for tm in tomadas)
    if legado:
        grupos = list(tomadas)
    else:
        grupos, ant = [], "room"
        for tm in tomadas:
            if tm in ambiencia:
                g = ambiencia[tm]
            elif tm in LEGADO:
                g = tm
            elif tm == "resto":
                g = ambiencia.get("resto", ant)  # 2D herda o som da fala anterior
            else:
                g = "room"
            if g not in LEGADO and g not in PRESETS_NOVOS:
                print("  aviso: preset desconhecido %r (tomada %s): room tone" % (g, tm)); g = "room"
            grupos.append(g); ant = g
    rng = np.random.default_rng(SEED)

    # máscaras por grupo (degrau por fala) -> crossfade de 0,3 s
    def mascara(cond):
        m = np.zeros(N)
        for i, tm in enumerate(grupos):
            if cond(tm):
                m[inicios[i]:inicios[i] + durs_n[i] + gap] = 1
        return suaviza(m, sr, 0.3)

    m_des = mascara(lambda x: x in DESERTO)
    m_tr = mascara(lambda x: x == "transicao")
    m_lon = mascara(lambda x: x in LONDRES)
    m_lama = mascara(lambda x: x == "lama")
    m_mul = mascara(lambda x: x == "multidao")
    m_res = mascara(lambda x: x == "resto")

    # rampa de intensidade dentro da transição (0 -> 1)
    rampa = np.zeros(N)
    for i, tm in enumerate(grupos):
        if tm == "transicao":
            L = durs_n[i] + gap
            rampa[inicios[i]:inicios[i] + L] = np.linspace(0, 1, L) ** 1.3
    # depois da transição a chuva não "cai" pra zero antes do crossfade
    rampa = suaviza(rampa, sr, 0.3)

    # camadas contínuas (geradas na faixa inteira e multiplicadas pelas máscaras)
    vento, rajada = camada_vento(N, sr, rng)
    tecido = camada_tecido(N, sr, rng, rajada)
    sinos = camada_sinos(N, sr, rng)
    chuva = camada_chuva(N, sr, rng)
    tiques = camada_tiques(N, sr, rng)
    passos = camada_passos(N, sr, rng, 2.0, 0.03, 0.2)
    calha = camada_calha(N, sr, rng)
    carro = camada_carruagem(N, sr, rng)
    cascos = camada_cascos(N, sr, rng)
    murm = camada_murmurio(N, sr, rng)
    multipassos = sum(camada_passos(N, sr, rng, rng.uniform(1.7, 2.3), 0.08, rng.uniform(0, 0.5),
                                    rng.uniform(0.6, 1.0)) * rng.uniform(0.4, 1.0) for _ in range(7))
    multipassos /= np.abs(multipassos).max() + 1e-9

    g_vento = m_des * 0.8 + m_tr * (0.55 + 0.45 * rampa)
    g_chuva = (m_tr * rampa * 0.75 + m_lon * 0.75 + m_lama * 0.5 + m_mul * 0.7 + m_res * 0.18)
    mix = (vento * g_vento
           + tecido * m_des * 0.30
           + sinos * m_des * 0.13
           + chuva * g_chuva
           + tiques * (m_lon * 0.30 + m_mul * 0.12)
           + passos * m_lon * 0.32
           + calha * (m_lon * 0.22 + m_res * 0.08)
           + carro * m_lama * 0.45
           + cascos * m_lama * 0.55
           + murm * m_mul * 0.45
           + multipassos * m_mul * 0.35)

    # presets dos temas novos (rng próprio, gerado só se alguma fala usa)
    rng2 = np.random.default_rng(SEED + 7)
    usados = [g for g in dict.fromkeys(grupos) if g in PRESETS_NOVOS]
    for nome in usados:
        m = mascara(lambda x, nome=nome: x == nome)
        for camada, ganho in preset_camadas(nome, N, sr, rng2):
            mix = mix + camada * ganho * m

    # eventos pontuais (o "fump" de guarda-chuva só no vídeo do guarda-chuva)
    eventos = []
    fump = ev_fump(sr, rng)
    if legado or grupos[0] in LEGADO:
        poe(mix, fump * 0.9, inicios[0]); eventos.append(("fump", inicios[0]))
    for i, tm in enumerate(grupos):
        if tm == "londres":
            poe(mix, ev_fump(sr, rng) * 0.9, inicios[i]); eventos.append(("fump", inicios[i]))
        if tm == "transicao":
            pt = inicios[i] + int(0.35 * durs_n[i])
            poe(mix, ev_trovao(sr, rng) * 0.9, pt); eventos.append(("trovao", pt))
        if tm == "lama":
            ps = inicios[i] + (durs_n[i] + gap) // 2
            poe(mix, ev_splash(sr, rng) * 0.6, ps); eventos.append(("splash", ps))

    # abaixa a faixa da voz (1-4 kHz) enquanto alguém fala
    env_voz = np.abs(voz_cat) / 32768.0
    env_voz = lp(env_voz, 8, sr, 1)
    atv = np.clip(env_voz / (np.percentile(env_voz[env_voz > 1e-4], 60) + 1e-9), 0, 1)
    atv = suaviza(atv, sr, 0.12)
    banda = bp(mix, 1000, 4000, sr, 3)
    mix = mix - banda * (0.75 * atv)

    mix = hp(mix, 35, sr, 2)  # tira subgrave inútil
    # fade in/out curtinho nas pontas
    f = int(0.02 * sr)
    mix[:f] *= np.linspace(0, 1, f); mix[-int(0.5 * sr):] *= np.linspace(1, 0, int(0.5 * sr))

    # nível: o percentil 99,9 vai a -15 dBFS e um limitador suave (tanh) segura os picos
    # (splash, fump, trovão) para o pico final ficar em -12 dBFS sem afundar o resto
    alvo = 10 ** (PEAK_DBFS / 20)
    if legado:
        mix = mix / (np.percentile(np.abs(mix), 99.9) + 1e-12) * 10 ** (-15 / 20)
        mix = alvo * np.tanh(mix / alvo)
        mix = mix / (np.abs(mix).max() + 1e-12) * alvo
    else:  # nível absoluto: estúdio fica quase mudo, fábrica fica cheia; o limitador segura os picos
        mix = mix * GANHO_NOVO
        mix = alvo * np.tanh(mix / alvo)
    pcm = np.clip(np.round(mix * 32767), -32768, 32767).astype(np.int16)
    assert len(pcm) == N

    saida = os.path.join(base, aud, "amb.wav")
    with wave.open(saida, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())

    pico = 20 * np.log10(np.abs(pcm).max() / 32768.0)
    print("amb.wav: %d amostras (voz concatenada: %d), %.2f s a %d Hz, pico %.1f dBFS" % (
        len(pcm), N, N / sr, sr, pico))
    for i, tm in enumerate(tomadas):
        print("  fala %02d  %6.2f s  %s%s" % (i, inicios[i] / sr, tm, "" if grupos[i] == tm else "  -> " + grupos[i]))
    for nome, pos in eventos:
        print("  evento %-7s %6.2f s" % (nome, pos / sr))

    png = os.environ.get("AMB_PNG")
    if png:
        try:
            import matplotlib
            matplotlib.use("Agg")
            import matplotlib.pyplot as plt
            fig, ax = plt.subplots(2, 1, figsize=(14, 7), sharex=True)
            tt = np.arange(N) / sr
            ax[0].plot(tt[::20], voz_cat[::20] / 32768, color="0.75", lw=0.4, label="voz")
            ax[0].plot(tt[::20], pcm[::20] / 32768, color="tab:blue", lw=0.4, label="amb")
            ax[0].legend(loc="upper right"); ax[0].set_ylabel("amplitude")
            ax[1].specgram(pcm.astype(float), NFFT=1024, Fs=sr, noverlap=512, cmap="magma")
            ax[1].set_ylabel("Hz"); ax[1].set_xlabel("s")
            for a in ax:
                for i, tm in enumerate(tomadas):
                    a.axvline(inicios[i] / sr, color="lime", lw=0.8)
                    if a is ax[0]:
                        a.text(inicios[i] / sr + 0.05, 0.27, tm, fontsize=8, rotation=90, va="top")
                for nome, pos in eventos:
                    a.axvline(pos / sr, color="red", lw=0.8, ls="--")
            plt.tight_layout(); plt.savefig(png, dpi=80)
            print("png:", png)
        except ImportError:
            print("matplotlib ausente: sem PNG")


if __name__ == "__main__":
    main()

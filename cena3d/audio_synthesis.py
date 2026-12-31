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
LONDRES = {"londres", "londres2", "hanway"}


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
    rng = np.random.default_rng(SEED)

    # máscaras por grupo (degrau por fala) -> crossfade de 0,3 s
    def mascara(cond):
        m = np.zeros(N)
        for i, tm in enumerate(tomadas):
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
    for i, tm in enumerate(tomadas):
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

    # eventos pontuais
    eventos = []
    fump = ev_fump(sr, rng)
    poe(mix, fump * 0.9, inicios[0]); eventos.append(("fump", inicios[0]))
    for i, tm in enumerate(tomadas):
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
    mix = mix / (np.percentile(np.abs(mix), 99.9) + 1e-12) * 10 ** (-15 / 20)
    mix = alvo * np.tanh(mix / alvo)
    mix = mix / (np.abs(mix).max() + 1e-12) * alvo
    pcm = np.clip(np.round(mix * 32767), -32768, 32767).astype(np.int16)
    assert len(pcm) == N

    saida = os.path.join(base, aud, "amb.wav")
    with wave.open(saida, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())

    pico = 20 * np.log10(np.abs(pcm).max() / 32768.0)
    print("amb.wav: %d amostras (voz concatenada: %d), %.2f s a %d Hz, pico %.1f dBFS" % (
        len(pcm), N, N / sr, sr, pico))
    for i, tm in enumerate(tomadas):
        print("  fala %02d  %6.2f s  %s" % (i, inicios[i] / sr, tm))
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

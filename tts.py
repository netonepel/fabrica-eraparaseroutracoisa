import sys, subprocess, os, importlib, wave
# uso: python3 tts.py r_tema aud_r_tema
# Ajuste automático (melhoria 01/01): se a narração passar de 45 s (soma dos .wav + 0,05 s por fala),
# gera de novo um pouco mais rápida (length-scale até 0,80, ~5% mais rápido) pra caber na meta.
# Se nem assim couber, avisa pra cortar uma fala. TTS_AJUSTE=0 desliga.
BASE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE); sys.path.insert(0, os.path.join(BASE, "roteiros"))
mod = sys.argv[1]; aud = sys.argv[2]
R = importlib.import_module(mod); os.makedirs(aud, exist_ok=True)
VOZ = os.path.join(BASE, "voz", "pt_BR-faber-medium.onnx")
ESCALA, ESCALA_MIN, META, ALVO, GAP = 0.84, 0.80, 45.0, 44.6, 0.05

def gerar(escala):
    for i, (_, f, _) in enumerate(R.FALAS):
        subprocess.run([sys.executable, "-m", "piper", "-m", VOZ, "-f", f"{aud}/{i:02d}.wav",
                        "--length-scale", f"{escala:.3f}", "--sentence-silence", "0"], input=f.encode(), capture_output=True, check=True)
    tot = 0.0
    for i in range(len(R.FALAS)):
        with wave.open(f"{aud}/{i:02d}.wav") as w: tot += w.getnframes() / w.getframerate() + GAP
    return tot

tot = gerar(ESCALA); esc = ESCALA
tent = 0  # a duração não cai na mesma proporção da escala, então tenta até 3 vezes
while tot > META and esc > ESCALA_MIN and tent < 3 and os.environ.get("TTS_AJUSTE", "1") == "1":
    nova = max(ESCALA_MIN, esc * (ALVO / tot) ** 1.6)
    print(f"narração com {tot:.2f} s (> {META:.0f} s): gerando de novo com length-scale {nova:.3f}")
    tot = gerar(nova); esc = nova; tent += 1
print(f"DURACAO {tot:.2f} s ({len(R.FALAS)} falas, length-scale {esc:.3f})")
if tot > META: print(f"AVISO: ainda passa de {META:.0f} s: corte a fala mais fraca do roteiro")
elif tot < 35: print("AVISO: abaixo de 35 s: acrescente um fato com fonte")

import sys, subprocess, os, importlib
# uso: python3 tts.py r_tema aud_r_tema
BASE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE); sys.path.insert(0, os.path.join(BASE, "roteiros"))
mod = sys.argv[1]; aud = sys.argv[2]
R = importlib.import_module(mod); os.makedirs(aud, exist_ok=True)
VOZ = os.path.join(BASE, "..", "voz", "pt_BR-faber-medium.onnx")
for i, (_, f, _) in enumerate(R.FALAS):
    subprocess.run([sys.executable, "-m", "piper", "-m", VOZ, "-f", f"{aud}/{i:02d}.wav",
                    "--length-scale", "0.88", "--sentence-silence", "0"], input=f.encode(), capture_output=True, check=True)

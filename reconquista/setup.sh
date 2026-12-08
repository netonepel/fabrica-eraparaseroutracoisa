#!/bin/bash
# Prepara o ambiente numa sessão nova
pip install -q --break-system-packages piper-tts pillow numpy 2>&1 | grep -v WARN | tail -1
which ffmpeg >/dev/null || echo "FALTA ffmpeg"
python3 -c "import piper, PIL, numpy; print('ok: piper, pillow, numpy')"

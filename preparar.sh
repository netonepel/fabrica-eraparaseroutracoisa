#!/bin/bash
# uso: ./preparar.sh NN_tema   (depois de renderizar out/NN_tema.mp4)
# comprime pra caber no conector do Drive (<7,5 MB), imprime tamanho, sha256 e duração, e salva a capa recortada em capas/NN_tema.jpg
set -e
cd "$(dirname "$0")"; mkdir -p up capas
f=$1
ffmpeg -v error -y -i out/$f.mp4 -c:v libx264 -preset veryfast -crf 25 -maxrate 900k -bufsize 1800k -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart up/$f.mp4
ffmpeg -v error -y -ss 0.1 -i up/$f.mp4 -frames:v 1 -vf "crop=1080:1440:0:240,scale=300:400" capas/$f.jpg
echo "$f tamanho=$(stat -c%s up/$f.mp4) sha256=$(sha256sum up/$f.mp4|cut -c1-64) duracao=$(ffprobe -v error -show_entries format=duration -of csv=p=0 up/$f.mp4) caminho=$(pwd)/up/$f.mp4"

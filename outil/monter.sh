#!/bin/bash
# ./monter.sh DOSSIER sortie.mp4 : rend l'image en 2 moitiés, ajoute bruitages (DOSSIER/son.py -> son.wav) et voix.
set -e; O=$(cd "$(dirname "$0")"; pwd); export OUTIL="$O"; D=$(cd "$1"; pwd); OUT=$2; cd "$D"
N=$(python3 "$O/rendre.py" "$D" s "$D/der.jpg" 0 | awk '/images/{print $2}'); M=$((N/2)); python3 son.py
python3 "$O/rendre.py" "$D" "$D/v1.mp4" 0 $M & a=$!; python3 "$O/rendre.py" "$D" "$D/v2.mp4" $M $N & b=$!; wait $a; wait $b
printf "file 'v1.mp4'\nfile 'v2.mp4'\n" > l.txt
ffmpeg -y -v error -f concat -i l.txt -c copy v.mp4
ffmpeg -y -v error -i v.mp4 -i voix.wav -i son.wav -filter_complex "[1:a]adelay=100|100,aresample=48000,aformat=channel_layouts=mono,highpass=f=75,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=6:release=120:makeup=2,loudnorm=I=-15:TP=-2,aresample=48000,apad,asplit[v][k];[2:a]aformat=channel_layouts=mono,volume=0.58[s];[s][k]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=260[d];[v][d]amix=inputs=2:normalize=0:duration=shortest,alimiter=limit=0.84,aformat=channel_layouts=stereo[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$OUT"; ffmpeg -hide_banner -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E "^ +(I|Peak):" | tail -2

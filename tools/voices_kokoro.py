import soundfile as sf, subprocess, os, sys
from kokoro_onnx import Kokoro
k = Kokoro('/tmp/kokoro/kokoro-v1.0.onnx', '/tmp/kokoro/voices-v1.0.bin')
LINES = {
  'tiens': 'Tiens, prends ça !', 'avoir': "J'vais t'avoir !", 'reviens': 'Reviens ici, toi !', 'bouge': 'Bouge pas !',
  'voler': 'Ça va voler !', 'prieres': 'Fais tes prières !', 'savate': 'Prends ma savate !', 'pompe': 'Coup de pompe !',
  'oreiller': "Bataille d'oreiller !", 'spray': 'Pschiiit ! Insecticide !',
  'hiya': 'Hiya !', 'vlan': 'Et vlan !', 'paf': 'Paf !', 'hop': 'Hop !',
}
only = sys.argv[1:] or list(LINES)
OUT = '/tmp/kokoro/out'; os.makedirs(OUT, exist_ok=True)
# femme : +3 demi-tons, un peu plus vite ; homme : -6 demi-tons, formants préservés, débit normal
VOICES = {'femme': 'rubberband=pitch=1.19:tempo=1.12', 'homme': 'rubberband=pitch=0.71:tempo=1.05:formant=preserved,equalizer=f=180:t=q:w=1:g=3'}
for id in only:
  s, sr = k.create(LINES[id], voice='ff_siwis', speed=1.15, lang='fr-fr')
  raw = f'{OUT}/raw-{id}.wav'; sf.write(raw, s, sr)
  for v, fx in VOICES.items():
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af',
      f'{fx},silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-14:TP=-1.5',
      '-ar', '44100', '-ac', '1', '-b:a', '96k', f'{OUT}/{v}-{id}.mp3'], check=True)
  print(id, round(len(s) / sr, 2))

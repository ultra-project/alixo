"""python3 serrer.py DOSSIER [tempo] : garde brut.wav, réduit les silences de voix.wav à 0,1 s, accélère sans changer la hauteur, recale les repères. Lancer voix.py ensuite."""
import sys,os,io,json,wave,shutil,subprocess,numpy as np
d=sys.argv[1];k=float(sys.argv[2]) if len(sys.argv)>2 else 1.1
if not os.path.exists(d+'/brut.wav'):shutil.copy(d+'/voix.wav',d+'/brut.wav')
b=open(d+'/brut.wav','rb').read();j=json.JSONDecoder().raw_decode(b[b.rfind(b'{"app"'):].decode('utf8','ignore'))[0]
w=wave.open(io.BytesIO(b));r=w.getframerate();x=np.frombuffer(w.readframes(w.getnframes()),np.int16)[::w.getnchannels()].astype(float)
h=r//100;e=np.array([np.sqrt((x[i:i+h]**2).mean()) for i in range(0,len(x)-h,h)]);q=e<.035*np.percentile(e,98)
keep=np.ones(len(x),bool);i=0
while i<len(q):
    if q[i]:
        m=i
        while m<len(q) and q[m]:m+=1
        if m-i>12:keep[(i+6)*h:(m-5)*h]=False
        i=m
    else:i+=1
pos=np.cumsum(keep);f=lambda t:round(float(pos[min(len(x)-1,int(t*r))]/r/k),3)
for c in j['cues']:c['start'],c['end']=f(c['start']),f(c['end'])
y=x[keep].copy();cuts=np.flatnonzero(np.diff(np.flatnonzero(keep))>1);n=int(.004*r)
for c in cuts:y[c-n+1:c+1]*=np.linspace(1,0,n);y[c+1:c+1+n]*=np.linspace(0,1,n)
o=wave.open(d+'/t.wav','wb');o.setnchannels(1);o.setsampwidth(2);o.setframerate(r);o.writeframes(y.astype(np.int16).tobytes());o.close()
subprocess.run(['ffmpeg','-y','-v','error','-i',d+'/t.wav','-af','atempo=%s'%k,'-c:a','pcm_s16le',d+'/voix.wav'],check=True);os.remove(d+'/t.wav')
open(d+'/voix.wav','ab').write(json.dumps(j,ensure_ascii=False).replace('{"app"','{"app"',1).encode());print('durée',len(y)/r/k)

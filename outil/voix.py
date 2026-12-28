"""python3 voix.py DOSSIER : lit DOSSIER/voix.wav (Prise), écrit cues.json, env.js (bouche + repères Q) et energie.txt."""
import sys,json,re,wave,numpy as np
d=sys.argv[1];b=open(d+'/voix.wav','rb').read();i=b.rfind(b'{"app"')
j=json.JSONDecoder().raw_decode(b[i:].decode('utf8','ignore'))[0]
import io
w=wave.open(io.BytesIO(b));r=w.getframerate();x=np.frombuffer(w.readframes(w.getnframes()),np.int16)[::w.getnchannels()]/32768
json.dump(j,open(d+'/cues.json','w'),ensure_ascii=False)
D=.1;h=r//50;e=np.array([np.sqrt((x[k:k+h]**2).mean()) for k in range(0,len(x)-h,h)])
n=int((len(x)/r+1)*30);E=[]
for f in range(n):
    k=int((f/30-D)*50);E.append(round(float(min(1,e[max(0,k-1):k+2].mean()/ (np.percentile(e,95)))) if 0<k<len(e) else 0,2))
Q=[[round(c['start']+D,3),round(c['end']+D,3)] for c in j['cues']]
open(d+'/env.js','w').write('const ENV=%s;const Q=%s;'%(json.dumps(E),json.dumps(Q)))
with open(d+'/energie.txt','w') as o:
    for c in j['cues']:
        o.write('\n#%d %.2f-%.2f %s\n'%(c['n'],c['start']+D,c['end']+D,c['text']))
        a,z=int(c['start']*50),int(c['end']*50);s=e[a:z]/e.max();quiet=s<.06;k=0
        while k<len(s):   # silences internes >= 80 ms
            if quiet[k]:
                m=k
                while m<len(s) and quiet[m]:m+=1
                if m-k>=4:o.write('  silence %.2f-%.2f\n'%(c['start']+D+k/50,c['start']+D+m/50))
                k=m
            else:k+=1
print(open(d+'/energie.txt').read());print('durée voix',len(x)/r)

import numpy as np
from scipy.signal import butter,sosfilt,sosfiltfilt
from scipy.io import wavfile
R=48000;D=float(__import__("os").environ.get("DUREE","60"));N=int(R*D);M=np.zeros(N);rg=np.random.default_rng(3)
def put(t,x,v=1):
    i=int(t*R);x=x[:max(0,N-i)];M[i:i+len(x)]+=x*v
def tt(d):return np.arange(int(d*R))/R
def bp(x,a,b):return sosfilt(butter(2,[a,b],'band',fs=R,output='sos'),x)
def whoosh(d,lo=300,hi=3500,pk=.5):
    t=tt(d);n=rg.standard_normal(len(t));o=np.zeros(len(t));K=10
    e=np.where(t/d<pk,(t/d/pk)**2,((1-t/d)/(1-pk))**1.6)
    for k in range(K):
        c=lo*(hi/lo)**(k/(K-1));o+=bp(n,c*.8,c*1.25)*np.exp(-((e*(K-1)-k)/1.6)**2)
    return o*e*1.6
def pop(f=420,d=.12):
    t=tt(d);return np.sin(2*np.pi*np.cumsum(f*(1+1.4*np.exp(-t*60)*-.5+t*5))/R)*np.exp(-t*34)*np.minimum(1,t*900)
def boom(d=1.2,f=48):
    t=tt(d);x=np.sin(2*np.pi*np.cumsum(f+130*np.exp(-t*28))/R)*np.exp(-t*4.2);return np.tanh(x*2.2)+bp(rg.standard_normal(len(t)),200,4000)*np.exp(-t*30)*.8
def bell(f,d=1.1,k=5):
    t=tt(d);return sum(a*np.sin(2*np.pi*f*m*t)*np.exp(-t*k*m**.6) for m,a in((1,1),(2.01,.4),(3.9,.18)))
def bla(p,d):
    t=tt(d);f=p*(1+.12*np.sin(2*np.pi*t/d*.8));s=((np.cumsum(f)/R)%1)*2-1;F=rg.choice([500,650,800]);x=bp(s,F*.7,F*1.4)+.5*bp(s,F*2.1,F*2.9);return x*np.sin(np.pi*t/d)**.7
def click(v=1):
    t=tt(.03);return bp(rg.standard_normal(len(t)),1500,7000)*np.exp(-t*190)*v
def scr(d):
    t=tt(d);return bp(rg.standard_normal(len(t)),2500,8000)*np.abs(np.sin(2*np.pi*5.5*t))**1.5

def sweep(a,b,d,v=6):x=tt(d);f=a*(b/a)**(x/d)*(1+.012*np.sin(2*np.pi*v*x));return np.sin(2*np.pi*np.cumsum(f)/R)*np.sin(np.pi*x/d)**.5
import json,os
def reperes():return json.load(open('reperes.json'))
def H(t,v=.8,f=52):put(t,boom(.6,f),v)
def cloche(t,notes=(523,659,784,1047),v=.17):
    for i,f in enumerate(notes):put(t+i*.06,bell(f,1.2,3),v)
def coupes(plans):
    for i,c in enumerate(plans):
        if c>0:put(max(0,c-.12),whoosh(.24,400,5000,.55),.5 if i%2 else .38)
def rythme(debut,fin,pauses=(),b=.4,no=(55,55,65.4,55,49,49,73.4,65.4),v=.36):
    """Boucle musicale originale ; pauses = [(a,b)] coupées pour faire ressortir une vanne."""
    B=np.zeros(N)
    def pb(t,x,k):
        i=int(t*R)
        if 0<=i<N:x=x[:N-i];B[i:i+len(x)]+=x*k
    x=tt(.28);kick=np.sin(2*np.pi*np.cumsum(48+150*np.exp(-x*34))/R)*np.exp(-x*12)
    sn=tt(.2);snare=bp(rg.standard_normal(len(sn)),900,7000)*np.exp(-sn*24)+np.sin(2*np.pi*190*sn)*np.exp(-sn*30)*.5
    for k in range(int((fin-debut)/b)+1):
        t=debut+k*b
        if k%4 in(0,3):pb(t,kick,1)
        if k%4==0:pb(t+b*2.5,kick,.8)
        if k%2:pb(t,snare,.6)
        for j in range(4 if k%8==7 else 2):
            y=tt(.05);pb(t+j*b/(4 if k%8==7 else 2),bp(rg.standard_normal(len(y)),7500,15000)*np.exp(-y*70),.35)
        f=no[(k//2)%len(no)];y=tt(b*.95);pb(t,np.tanh(3*np.sin(2*np.pi*f*y))*np.exp(-y*3.2),.42)
        if k%4 in(1,2):
            for m in(4,4.76,5.99):y=tt(.16);pb(t+b/2,(((f*m*y)%1)*2-1)*np.exp(-y*18),.11)
    X=np.arange(N)/R;vol=np.where((X>=debut)&(X<=fin),v,0.)
    for a,c in pauses:vol[(X>a)&(X<c)]=0
    global M;M+=B*vol*np.interp(X,[0,fin-.7,fin],[1,1,0])
def ecrire(fin):
    X=np.tanh(M[:int(fin*R)]*1.05);X[-9600:]*=np.linspace(1,0,9600);wavfile.write('son.wav',R,(X*.89*32767).astype(np.int16))

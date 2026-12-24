"""Baut Chorklänge aus VocalSet: je Stimmlage und Halbton mehrere Sänger gemischt, Tonhöhe per PSOLA (Klangfarbe bleibt), mit eingerechneter Schleife."""
import json,sys,subprocess,os
import numpy as np, parselmouth, soundfile as sf
from parselmouth.praat import call
from scipy.signal import fftconvolve, resample_poly, butter, sosfilt
SRC,OUT,V=sys.argv[1:4]; SR=44100; rng=np.random.default_rng(7)
VOICES={'sopran':(['f1','f2','f3','f4','f6','f7','f9'],58,82,(130,1400)),'alt':(['f5','f8','m9','f3'],51,77,(130,1400)),'tenor':(['m2','m3','m7','m11'],45,70,(60,700)),'bass':(['m4','m8','m10','m6','m1','m5'],38,65,(55,700))}
PRE,LOOP,TAIL=0.55,2.6,0.25; LEN=PRE+LOOP+TAIL+0.3   # Sekunden
segs=json.load(open(f'{SRC}/seg_{V}.json'))
def quality(s,t):
    d=s['b']-s['a']; tech=s['f']; soft='piano' in tech or '_pp_' in tech
    return abs(s['m']-t)*1.0+max(0,3.2/d-1)*1.3+(0.6 if soft else 0)+max(0,s['sd']-0.45)*4+(1.5 if s['e']<0.02 and not soft else 0)
cache={}
def load(f):
    if f not in cache:
        x,sr=sf.read(f'{SRC}/w/{f}'); x=x if x.ndim==1 else x.mean(1); cache[f]=(x if sr==SR else resample_poly(x,SR,sr))
    return cache[f]
def shape(s,t,cents,rg):
    """Ein Sänger, eine Aufnahme → gewünschte Tonhöhe und Länge"""
    x=load(s['f']); a=max(0,s['a']-0.02); b=min(len(x)/SR,s['b']+0.02); y=x[int(a*SR):int(b*SR)]; snd=parselmouth.Sound(y,SR); d=snd.duration
    man=call(snd,'To Manipulation',0.01,rg[0],rg[1]); pt=call(man,'Extract pitch tier'); n=call(pt,'Get number of points')
    if n<8: return None
    T=np.array([call(pt,'Get time from index',i+1) for i in range(n)]); F=np.array([call(pt,'Get value at index',i+1) for i in range(n)]); M=69+12*np.log2(F/440); med=np.median(M); ok=np.abs(M-med)<1.3
    if ok.sum()<8: return None
    T,M=T[ok],M[ok]; w=max(3,int(0.4/np.median(np.diff(T)))); k=np.ones(w)/w; pad=np.pad(M,(w//2,w-1-w//2),mode='edge'); slow=np.convolve(pad,k,'valid'); vib=np.clip(M-slow,-0.55,0.55)*0.8+np.clip(slow-med,-0.12,0.12)
    call(pt,'Remove points between',0,d)
    for tt,v in zip(T,vib): call(pt,'Add point',float(tt),float(440*2**((t+cents/100+v-69)/12)))
    call([pt,man],'Replace pitch tier'); dt=call('Create DurationTier','d',0,d); st=(LEN-0.16)/max(0.1,d-0.16)
    call(dt,'Add point',0.12,1.0); call(dt,'Add point',0.16,max(0.3,st)); call(dt,'Add point',d,max(0.3,st)); call([dt,man],'Replace duration tier'); z=call(man,'Get resynthesis (overlap-add)').values[0]
    z=z[:int(LEN*SR)]; z=np.pad(z,(0,int(LEN*SR)-len(z))) if len(z)<LEN*SR else z
    # gleichmäßiger Pegel: langsame Schwankungen ausgleichen
    H=int(.12*SR); e=np.sqrt(np.convolve(z**2,np.ones(H)/H,'same'))+1e-6; ref=np.median(e); g=np.clip(ref/e,0.4,2.2); g[:int(.12*SR)]=g[int(.12*SR)]; z=z*g; r=int(0.07*SR); z[:r]*=np.sin(np.linspace(0,np.pi/2,r))**2; return z/(ref+1e-9)
ir=rng.normal(size=int(SR*0.9))*np.exp(-np.arange(int(SR*0.9))/SR*6.5); ir[:int(.012*SR)]=0; ir=sosfilt(butter(1,[250,4200],'band',fs=SR,output='sos'),ir); ir/=np.sqrt((ir**2).sum())
def enc(y): return subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','80k','-f','mp3','-'],input=y.astype('<f4').tobytes(),capture_output=True,check=True).stdout
only=sys.argv[4].split(',') if len(sys.argv)>4 else None
for name,(who,lo,hi,rg) in VOICES.items():
    if only and name not in only: continue
    blob=b''; notes=[]; used={}; shifts=[]
    for t in range(lo,hi+1):
        best=[]
        for s in who:
            c=sorted((q for q in segs if q['f'].startswith(s+'_')),key=lambda q:quality(q,t)); c and best.append((quality(c[0],t),c[0]))
        best.sort(key=lambda q:q[0]); mix=np.zeros(int(LEN*SR)); n=0; det=[-5,4,-1,6]
        for q,s in best:
            if n>=4: break
            z=shape(s,t,det[n],rg)
            if z is None: continue
            o=int(rng.uniform(0,.028)*SR); mix[o:]+=z[:len(z)-o]*[1,.9,.85,.8][n]; n+=1; shifts.append(abs(s['m']-t)); used[s['f'][:3]]=used.get(s['f'][:3],0)+1
        mix+=0.22*fftconvolve(mix,ir)[:len(mix)]
        H=int(.2*SR); e=np.sqrt(np.convolve(mix**2,np.hanning(H)/np.hanning(H).sum(),'same'))+1e-6; ref=np.median(e[int(.3*SR):int((PRE+LOOP)*SR)]); lv=np.clip(ref/e,0.5,2.2)**0.7; lv[:int(.2*SR)]=1; lv[int(.2*SR):int(.35*SR)]=1+(lv[int(.35*SR)]-1)*np.linspace(0,1,int(.35*SR)-int(.2*SR)); mix=mix*lv
        # Schleife: Ende gleichstark in den Anfang überblenden, danach periodisch fortsetzen
        ls=int(PRE*SR); le=int((PRE+LOOP)*SR); fd=int(.35*SR); w=np.linspace(0,np.pi/2,fd); y=mix.copy(); y[le-fd:le]=mix[le-fd:le]*np.cos(w)+mix[ls-fd:ls]*np.sin(w); y[le:]=0; k=int(TAIL*SR); y[le:le+k]=y[ls:ls+k]; y=y[:le+k]
        g=min(0.13/np.sqrt((y[ls:le]**2).mean()),0.89/np.abs(y).max()); y*=g; b=enc(y); notes.append({'m':t,'c':0,'on':0.07,'ls':PRE+0.03,'le':PRE+0.03+LOOP,'at':len(blob),'n':len(b),'src':'VocalSet: '+', '.join(s['f'] for _,s in best[:4])}); blob+=b
    os.makedirs(f'{OUT}/{name}',exist_ok=True); open(f'{OUT}/{name}/toene.bin','wb').write(blob); json.dump({'name':name,'src':'VocalSet 1.2 (Wilkins, Seetharaman, Wahl, Pardo), bearbeitet','license':'CC BY 4.0','pack':'toene.bin','notes':notes},open(f'{OUT}/{name}/index.json','w'),ensure_ascii=False)
    print(name,len(notes),f'{len(blob)/1e6:.1f} MB','Verschiebung median',np.median(shifts).round(1),'max',max(shifts),used,flush=True)

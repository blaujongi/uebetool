"""Metronomklänge aus VCSL (CC0): schneiden, am Anschlag ausrichten, gleich laut machen. python tools/build-klicks.py <vcsl-repo>
Die Lautheit (A-bewertet, 60 ms, ohne Bässe unter 300 Hz, die kleine Lautsprecher nicht abstrahlen) richtet sich nach dem Holzblock des Metronoms."""
import sys,subprocess,io,os
import numpy as np, soundfile as sf
from scipy.signal import butter,sosfilt,resample_poly
from scipy.ndimage import maximum_filter1d
SR=44100; HERE=os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/../app/samples/schlag/'; R=sys.argv[1]; I='Idiophones/Struck Idiophones/'; M='Membranophones/Struck Membranophones/'
# Name: (betont, Schlag), je Datei, Tempo der Aufnahme (höher = heller), Länge in s, Anteil roh
K={'klaves':((I+'Claves/Claves1_Hit_v3_rr1_Mid.wav',1.16,.16),(I+'Claves/Claves1_Hit_v3_rr1_Mid.wav',.95,.16)),
'glocke':((I+'Cowbells/Cowbell1_Normal_v3_rr1_Mid.wav',1.2,.22),(I+'Cowbells/Cowbell1_Normal_v3_rr1_Mid.wav',.98,.2)),
'triangel':((I+'Triangles/Triangle3_Hit_v2_rr1_Mid.wav',1,.45),(I+'Triangles/Triangle3_HitM_v2_rr1_Mid.wav',1,.25)),
'trommel':((M+'Snare Drum, Modern 1/Snare2_HitSN_v9_rr1_Mid.wav',1.2,.2),(M+'Snare Drum, Modern 1/Snare2_HitSN_v7_rr1_Mid.wav',1,.18)),
'becken':((I+'Hi-Hat Cymbal/HiHat_HitLoose_rr1_Mid.wav',1,.3),(I+'Hi-Hat Cymbal/HiHat_HitC_v4_rr1_Mid.wav',1,.14)),
'bongo':((M+'Bongos/BongoH_Hit1_v3_rr1_Mid.wav',1.4,.22),(M+'Bongos/BongoL_Hit1_v3_rr1_Mid.wav',1.4,.22)),
'klatschen':((I+'Claps/Clap_rr1.wav',1.1,.2),(I+'Claps/Clap_rr1.wav',.92,.18)),
'schellen':((I+'Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav',1.12,.26),(I+'Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav',.95,.2)),
'rassel':((I+'Shaker, Small/Mid_Shaker_Slap_rr1.wav',1.18,.18),(I+'Shaker, Small/Mid_Shaker_Slap_rr2.wav',.95,.16))}
f=np.fft.rfftfreq(1<<16,1/SR); a=(12194**2*f**4)/((f*f+20.6**2)*np.sqrt((f*f+107.7**2)*(f*f+737.9**2))*(f*f+12194**2))*1.2589; hp=1/(1+(300/np.maximum(f,1))**4)
def loud(x): y=np.fft.irfft(np.fft.rfft(x,1<<16)*a*hp)[:len(x)+3000]; c=np.cumsum(np.r_[0,y*y]); n=int(.06*SR); c=np.r_[c,np.full(n,c[-1])]; return 10*np.log10((c[n:]-c[:-n]).max()/n+1e-12)
def tone(fr,mix,up,down,L=.13): t=np.arange(int(SR*L))/SR; return sum(m*np.sin(2*np.pi*fr*(i+1)*t) for i,m in enumerate(mix))*np.minimum(1,t/up)*np.exp(-t*down)
def norm(x): return x/np.abs(x).max()
def holz(r):
    w=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',OUT+'holz.mp3','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,dtype='f4'); top=np.abs(w).max(); at=np.argmax(np.abs(w)>top*.1); b=tone(1150*r,[.55,.45],.001,38,.12); i=at+np.round(np.arange(len(b))*r).astype(int); return norm(np.tanh(2.4*(np.where(i<len(w),w[np.minimum(i,len(w)-1)],0)/top+b)))
REF={k:loud(holz(r))-1.5 for k,r in ((1,1.22),(0,1))} # gut 1 dB Abstand, damit der Anschlag scharf bleibt
if __name__=='__main__':
    print('Holzblock',{k:round(v,1) for k,v in REF.items()},'Hoch und tief',round(loud(norm(np.tanh(2.6*tone(1568,[1,.5,.3],.0015,24)))),1),'Weich',round(loud(norm(np.tanh(1.5*tone(880,[1,.45,.25],.005,28)))),1))
    for name,two in K.items():
        for s,(p,rate,L) in zip((1,0),two):
            x,sr=sf.read(io.BytesIO(subprocess.run(['git','-C',R,'show','HEAD:'+p],capture_output=True,check=True).stdout),always_2d=True); x=x.mean(1); x=resample_poly(x,1000,int(round(1000*sr/SR*rate))) if abs(sr/SR*rate-1)>1e-3 else x
            x=sosfilt(butter(2,110,'hp',fs=SR,output='sos'),x); e=np.abs(x); pk=e.max(); at=max(0,int(np.argmax(e>pk*.12))-int(.001*SR)); x=x[at:at+int(L*SR)]; x=norm(x)*1.0; x[:40]*=np.linspace(0,1,40); n=int(len(x)*.45); x[-n:]*=np.cos(np.linspace(0,np.pi/2,n))**2
            # Lauter durch gleichmäßigere Hüllkurve (c), nicht durch Verzerren: Der Klang bleibt sauber. Sättigung nur leicht.
            w=int(.004*SR); env=maximum_filter1d(np.abs(x),2*w+1); env=np.convolve(np.pad(env,w,'edge'),np.hanning(2*w+1)/np.hanning(2*w+1).sum(),'valid'); fade=np.ones(len(x)); fade[-n:]=np.cos(np.linspace(0,np.pi/2,n))**2
            make=lambda c,d: norm(np.tanh(d*norm(x/np.maximum(env,.02)**c*fade)))
            lo,hi,c,d=0.,.35,0.,1.
            for _ in range(20):
                c=(lo+hi)/2
                if loud(make(c,1.3))<REF[s]: lo=c
                else: hi=c
            d=1.3
            while loud(make(c,d))<REF[s]-.3 and d<2.6: d*=1.08
            y=make(c,d); raw=loud(norm(x)); g=10**(min(0,REF[s]-loud(y))/20); y=y*.98*g; pkat=np.argmax(np.abs(y)>.5*np.abs(y).max())/SR*1000
            sf.write(OUT+f'{name}{s}.wav',y,SR,subtype='PCM_16'); print(f'{name}{s}: roh {raw:.1f}, Hüllkurve {c:.2f}, Sättigung {d:.1f}, fertig {loud(y):.1f} (Soll {REF[s]:.1f}), halbe Spitze nach {pkat:.1f} ms, {len(y)*2/1024:.0f} KB, Schwerpunkt {int((np.abs(np.fft.rfft(y,1<<16))**2*f).sum()/(np.abs(np.fft.rfft(y,1<<16))**2).sum())} Hz')

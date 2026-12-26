# Fabrique la voix de Rhema : un mélange de voix de Supertonic 3 (Supertone, modèle sous licence OpenRAIL-M), éclairci puis allégé,
# avec un roucoulement entièrement calculé. Tout est produit d'avance sur un ordinateur : rien n'est envoyé, l'application ne fera que lire des sons.
#   pip install sherpa-onnx soundfile numpy scipy ; ffmpeg
#   Modèle : github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
# Usage : python3 voix.py <dossier du modèle> <dossier de sortie>        (trois propositions, à écouter avant de choisir)
import os,subprocess,sys
import numpy as np, sherpa_onnx as so, soundfile as sf
from scipy.signal import butter,resample_poly,sosfiltfilt
A,O=sys.argv[1].rstrip('/'),sys.argv[2]; os.makedirs(O,exist_ok=True)
def tts(voice):
    m=so.OfflineTtsSupertonicModelConfig(duration_predictor=A+'/duration_predictor.int8.onnx',text_encoder=A+'/text_encoder.int8.onnx',vector_estimator=A+'/vector_estimator.int8.onnx',vocoder=A+'/vocoder.int8.onnx',tts_json=A+'/tts.json',unicode_indexer=A+'/unicode_indexer.bin',voice_style=voice)
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=m,num_threads=4)))
def dire(t,txt,sid,steps=16,speed=1.0):
    g=so.GenerationConfig(); g.sid=sid; g.num_steps=steps; g.speed=speed; g.extra['lang']='fr'
    r=t.generate(txt,g); return np.array(r.samples,dtype=np.float32),r.sample_rate
raw=open(A+'/voice.bin','rb').read(); H=np.frombuffer(raw[:48],dtype=np.int64); d=np.frombuffer(raw[48:],dtype=np.float32)
n=10; a=d[:n*12800].reshape(n,-1); b=d[n*12800:].reshape(n,-1); F,M=slice(0,5),slice(5,10)
def mel(w,clair=0):
    w=np.array(w)/sum(w); x=[w@v[F]+clair*(v[F].mean(0)-v[M].mean(0)) for v in (a,b)]; return x
MEL={'V1':mel([1,2,0,1,0],.25),'V2':mel([1,0,0,2,1],.35),'V3':mel([0,1,1,2,0],.15),'V4':mel([2,1,0,1,0],.5),'V5':mel([1,3,1,1,1],.4)}
h=H.copy(); h[0]=len(MEL); h[3]=len(MEL)
open(O+'/melange.bin','wb').write(h.astype(np.int64).tobytes()+np.concatenate([np.stack([m[0] for m in MEL.values()]).ravel(),np.stack([m[1] for m in MEL.values()]).ravel()]).astype(np.float32).tobytes())
def leger(x,r,dt):
    "monte la voix ET rapetisse le corps qui parle, sans vocodeur : rejouée plus vite, après avoir été dite plus lentement"
    k=2**(dt/12); return resample_poly(x,1000,int(1000*k)).astype(np.float32)
def finir(x,r):
    x=sosfiltfilt(butter(2,110,'hp',fs=r,output='sos'),x); return (x/np.abs(x).max()*.8).astype(np.float32)
# « Réma » : le moteur prononce mieux ainsi. Une phrase très courte est mal dite : la rattacher à la précédente.
TX=[('Coucou ! Moi, c’est Réma.',.35),('Je suis si contente de te voir.',.6),('Jérémie pose une belle question : est-ce que l’on tombe, sans se relever ?',.45),('Aujourd’hui, on reprend doucement. Un seul chapitre, toi et moi. Est-ce que tu viens avec moi ?',.3)]
def roucoule(r):
    "rrou-cou-ou : un souffle rond et grave de tourterelle, entièrement fabriqué"
    out=[]
    for d,f0,f1,tr in ((.30,430,520,1),(.16,520,560,0),(.42,560,440,.35)):
        n=int(d*r); u=np.linspace(0,1,n); f=f0+(f1-f0)*np.sin(u*np.pi/2); ph=2*np.pi*np.cumsum(f)/r
        x=np.sin(ph)+.12*np.sin(2*ph)+.04*np.sin(3*ph); x*=np.sin(np.pi*u)**.7*(1-.45*tr*(.5+.5*np.sin(2*np.pi*27*u*d)))
        x+=.015*np.random.default_rng(1).normal(size=n)*np.sin(np.pi*u); out+=[x,np.zeros(int(.045*r))]
    return (np.concatenate(out)*.22).astype(np.float32)
t=tts(O+'/melange.bin'); K=list(MEL)
for nom,k,dt,vit,coo in (('voix-1-douce','V3',2,.97,0),('voix-2-petite-colombe','V3',4,.95,1),('voix-3-lumineuse','V4',3,.97,1)):
    P=[]; r=44100
    if coo: P+=[roucoule(r),np.zeros(int(.25*r),np.float32)]
    for txt,p in TX:
        x,r=dire(t,txt,K.index(k),speed=vit/2**(dt/12)); x=finir(leger(x,r,dt),r); e=np.abs(x)>.012; i=np.flatnonzero(e); x=x[max(0,i[0]-800):i[-1]+3500]; x[-1500:]*=np.linspace(1,0,1500); P+=[x,np.zeros(int(p*r),np.float32)]
    y=np.concatenate(P); nom=O+'/'+nom; sf.write(nom+'.wav',y,r); subprocess.run(['ffmpeg','-y','-v','error','-i',nom+'.wav','-af','loudnorm=I=-17:TP=-1.5','-ar','44100','-b:a','160k',nom+'.mp3'],check=True)
    print(nom,round(len(y)/r,1),'s')

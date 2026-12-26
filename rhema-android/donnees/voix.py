# La voix de Rhema : un mélange de voix de Supertonic 3 (Supertone, OpenRAIL-M), éclairci, puis joué trois demi-tons plus haut,
# avec un roucoulement entièrement calculé. L'application compose ensuite n'importe quel texte de la même façon (Colombe.java).
#   pip install sherpa-onnx==1.13.8 soundfile numpy ; ../voix.sh pour le modèle
#   python3 voix.py timbre <voice.bin de l'archive du modèle>     refait app/src/main/assets/voix/rhema.bin et roucoule.pcm
#   python3 voix.py dire <sortie.wav> "texte" ["texte"…]           fait entendre Rhema, avec les réglages de l'application
# Réglages choisis en faisant relire 30 versets par une machine à écouter : un verset d'un seul souffle, à la vitesse .92, donne 1 % de sons mal reconnus ;
# le même verset en petits morceaux, à .82, en donne 4 à 5 % (mots avalés ou répétés).
import os,sys
import numpy as np
ICI=os.path.dirname(os.path.abspath(__file__)); A=ICI+'/../voix/voix1-'; S=ICI+'/../app/src/main/assets/voix/'
LEGER=2**(3/12); HZ=round(44100*LEGER)
def tts(voice):
    import sherpa_onnx as so
    m=so.OfflineTtsSupertonicModelConfig(duration_predictor=A+'duree.onnx',text_encoder=A+'texte.onnx',vector_estimator=A+'estimateur.onnx',vocoder=A+'vocodeur.onnx',tts_json=A+'reglages.json',unicode_indexer=A+'caracteres.bin',voice_style=voice)
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=m,num_threads=4)))
def dire(t,txt,sid,steps=8,speed=1.0):
    import sherpa_onnx as so
    g=so.GenerationConfig(); g.sid=sid; g.num_steps=steps; g.speed=speed; g.extra['lang']='fr'
    r=t.generate(txt,g); return np.array(r.samples,dtype=np.float32),r.sample_rate
def roucoule(r):
    "rrou-cou-ou : un souffle rond et grave de tourterelle, entièrement fabriqué"
    out=[]
    for d,f0,f1,tr in ((.30,430,520,1),(.16,520,560,0),(.42,560,440,.35)):
        n=int(d*r); u=np.linspace(0,1,n); f=f0+(f1-f0)*np.sin(u*np.pi/2); ph=2*np.pi*np.cumsum(f)/r
        x=np.sin(ph)+.12*np.sin(2*ph)+.04*np.sin(3*ph); x*=np.sin(np.pi*u)**.7*(1-.45*tr*(.5+.5*np.sin(2*np.pi*27*u*d)))
        x+=.015*np.random.default_rng(1).normal(size=n)*np.sin(np.pi*u); out+=[x,np.zeros(int(.045*r))]
    return (np.concatenate(out)*.22).astype(np.float32)
def timbre(source):
    raw=open(source,'rb').read(); H=np.frombuffer(raw[:48],dtype=np.int64); d=np.frombuffer(raw[48:],dtype=np.float32)
    n,t1,t2=int(H[0]),int(H[1]*H[2]),int(H[4]*H[5]); w=np.array([2,1,0,1,0])/4 # cinq voix de femmes, puis cinq d'hommes
    m=[w@v[:5]+.5*(v[:5].mean(0)-v[5:].mean(0)) for v in (d[:n*t1].reshape(n,-1),d[n*t1:].reshape(n,-1))]
    H=H.copy(); H[0]=H[3]=1; os.makedirs(S,exist_ok=True)
    open(S+'rhema.bin','wb').write(H.tobytes()+np.concatenate(m).astype(np.float32).tobytes())
    x=np.concatenate([roucoule(HZ),np.zeros(int(.25*HZ))]); open(S+'roucoule.pcm','wb').write((x*32767).astype('<i2').tobytes())
def finir(x,r,pause):
    x=x/np.abs(x).max()*.8; i=np.flatnonzero(np.abs(x)>=.012); x=x[max(0,i[0]-r//55):i[-1]+r//12].copy(); n=r//30; x[-n:]*=np.linspace(1,0,n)
    return np.concatenate([x,np.zeros(int(pause*r),np.float32)])
if sys.argv[1]=='timbre': timbre(sys.argv[2])
else:
    import soundfile as sf
    t=tts(S+'rhema.bin'); P=[np.frombuffer(open(S+'roucoule.pcm','rb').read(),'<i2')/32768]
    for x in sys.argv[3:]: y,r=dire(t,x,0,speed=.92); P.append(finir(y,r,.45))
    sf.write(sys.argv[2],np.concatenate(P),HZ)

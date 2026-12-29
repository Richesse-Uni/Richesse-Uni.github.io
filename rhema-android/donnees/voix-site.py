# Enregistre les phrases de Rhema pour le site (rhema/voix), avec la voix et les réglages de l'application (Colombe.java).
#   pip install sherpa-onnx==1.13.8 (celle de l'application) soundfile numpy ; ffmpeg ; ../voix.sh pour le modèle
#   node voix-site.js > phrases.json ; python3 voix-site.py phrases.json [dossier d'un modèle d'écoute Parakeet]
# Ce qui est déjà enregistré est gardé (pour redire une phrase, supprimer son fichier) ; ce qui ne sert plus est retiré. Avec un modèle d'écoute, chaque phrase est réécoutée, et redite si un mot est mal passé.
import json,os,re,subprocess,sys,unicodedata
from multiprocessing import Pool
import numpy as np
ICI=os.path.dirname(os.path.abspath(__file__)); A=os.environ.get('VOIX',ICI+'/../voix/voix1-'); T=ICI+'/../app/src/main/assets/voix/'; V=ICI+'/../../rhema/voix/'
LEGER=2**(3/12); SOUFFLE,GROUPE,SEUIL=190,110,.012
PAUSE={'.':.5,'!':.5,'?':.5,';':.35,':':.35,',':.22}
def morceaux(t):
    l=[]; t=t.strip()
    while len(t)>SOUFFLE:
        but=len(t)//(len(t)//SOUFFLE+1)
        c=[(abs(i-but)+(0 if t[i-1] in '.!?' else 25 if t[i-1] in ';:' else 60 if t[i-1]==',' else 200)+(300 if i>SOUFFLE else 0),i) for i in range(40,len(t)-40) if t[i]==' ']
        if not c: break
        i=min(c)[1]; l.append(t[:i].strip()); t=t[i:].strip()
    return l+[t] if t else l
def groupes(t):
    l=[]; g=''
    for p in re.split(r'(?<=[.!?])\s+',t.strip()):
        if len(g)>=45 and (not l or len(g)+len(p)>GROUPE): l.append(g); g=''
        g=(g+' '+p).strip()
    if len(g)<45 and l and len(l[-1])+len(g)<SOUFFLE: l[-1]+=' '+g
    else: l.append(g)
    return [m for x in l for m in morceaux(x)]
def finir(x,hz):
    x=x*(.8/np.abs(x).max()); i=np.flatnonzero(np.abs(x)>=SEUIL); a=max(0,i[0]-hz//55); b=min(len(x),i[-1]+hz//12); y=x[a:b].copy(); n=min(len(y),hz//30); y[-n:]*=np.linspace(1,0,n); return y
def ponctuer(x,t,f):
    "Chaque silence prend la durée du signe le plus proche."
    w=int(.01*f); n=len(x)//w; calme=np.abs(x[:n*w]).reshape(n,w).max(1)<.016; s=[]; i=6
    while i<n:
        j=i
        while j<n and calme[j]: j+=1
        if j-i>=6 and j<n-3: s.append((i*w,j*w))
        i=j+1
    veut=[0]*len(s)
    for rang in (.5,.35,.22):
        for i in range(len(t)-1):
            if t[i+1]!=' ' or PAUSE.get(t[i],0)!=rang: continue
            c=[(abs(sum(s[k])/2/len(x)-i/len(t)),k) for k in range(len(s)) if not veut[k]]
            if c and min(c)[0]<.1: veut[min(c)[1]]=rang
    y=[]; de=0
    for (u,v),p in zip(s,veut):
        garde=min(v-u,int((p or .15)*f)); g=garde//2; y+=[x[de:u+g],np.zeros(max(0,int(p*f)-garde) if p else 0,np.float32)]; de=v-(garde-g)
    return np.concatenate(y+[x[de:],np.zeros(int((PAUSE.get(t[-1],.12)-.08)*f),np.float32)])
UN='zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(); DIZ='- - vingt trente quarante cinquante soixante soixante quatre-vingt quatre-vingt'.split()
def nombre(n):
    if n<20: return UN[n]
    if n<100: d,u=divmod(n,10); u+=10*(d in(7,9)); return DIZ[d]+(' et ' if u in(1,11) and d<8 else ' ')*(u>0)+UN[u]*(u>0)
    c,r=divmod(n,100); return (UN[c]+' ')*(c>1)+'cent '+(nombre(r) if r else '')
def nu(t):
    t=re.sub(r'\b1(er|re|ère)?(?= (à|a|au|aux|de|oise|royce|pierre|jean|samuel|chroni|thess|timo))','première',t.lower()); t=re.sub(r'\b2(e|ème)(?= )','deuxième',t).replace('<unk>',' ')
    t=re.sub(r'\d{1,3}',lambda m:' '+nombre(int(m[0]))+' ',t.lower().replace('œ','oe')); t=''.join(c for c in unicodedata.normalize('NFD',t) if not unicodedata.combining(c))
    return re.sub(r'(ent|es|e|s|t|x)\b','',re.sub('[^a-z]+',' ',t)).replace(' ','')
def ecart(a,b):
    d=np.arange(len(b)+1)
    for i,x in enumerate(a,1):
        p=d[0]; d[0]=i
        for j,y in enumerate(b,1): p,d[j]=d[j],min(d[j]+1,d[j-1]+1,p+(x!=y))
    return d[-1]/max(1,len(a))
def faute(t,h):
    "Part des lettres mal entendues ; un premier mot perdu compte beaucoup."
    a,b=nu(t),nu(h); return ecart(a,b)+(.15 if ecart(a[:6],b[:6])>.5 else 0)
def debut(ecoute):
    global tts,oreille
    import sherpa_onnx as so
    m=so.OfflineTtsSupertonicModelConfig(duration_predictor=A+'duree.onnx',text_encoder=A+'texte.onnx',vector_estimator=A+'estimateur.onnx',vocoder=A+'vocodeur.onnx',tts_json=A+'reglages.json',unicode_indexer=A+'caracteres.bin',voice_style=T+'rhema.bin')
    tts=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=m,num_threads=1)))
    oreille=ecoute and so.OfflineRecognizer.from_transducer(encoder=ecoute+'/encoder.int8.onnx',decoder=ecoute+'/decoder.int8.onnx',joiner=ecoute+'/joiner.int8.onnx',tokens=ecoute+'/tokens.txt',num_threads=1,model_type='nemo_transducer')
ELAN='Écoute bien. .'; POINT='. . '
def dire(m):
    "La voix articule mal ses premiers mots : elle dit d'abord une phrase d'élan, coupée ensuite au silence qui la suit."
    import sherpa_onnx as so
    g=so.GenerationConfig(); g.sid=0; g.num_steps=8; g.speed=1; g.extra['lang']='fr'
    for _ in range(4):
        r=tts.generate(ELAN+' '+m.replace('. ',POINT),g); x=np.array(r.samples,dtype=np.float32); hz=r.sample_rate; w=hz//100; n=len(x)//w
        calme=np.abs(x[:n*w]).reshape(n,w).max(1)<.016; deb=int(np.argmin(calme)); i=deb+45
        while i<min(n,deb+85):
            j=i
            while j<n and calme[j]: j+=1
            if j-i>=15 and j<n-20: return x[(j-3)*w:],hz
            i=j+1
    r=tts.generate(m,g); return np.array(r.samples,dtype=np.float32),r.sample_rate
def prise(t):
    y=[]
    for m in groupes(t): x,hz=dire(m); y.append(ponctuer(finir(x,hz),m,hz*LEGER))
    return np.concatenate(y),hz
def sautes(x,f,t):
    "Combien de fins de phrase sans vraie pause."
    w=int(.01*f); n=len(x)//w; c=''.join('01'[int(b)] for b in np.abs(x[:n*w]).reshape(n,w).max(1)<.016)
    return max(0,len(re.findall(r'[.!?] ',t.strip()))-len(re.findall('1{40,}',c.strip('1'))))
def ecrire(nom,x,hz):
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(round(hz*LEGER)),'-ac','1','-i','-','-ar','24000','-c:a','libmp3lame','-b:a','32k','-map_metadata','-1','-write_xing','0',V+nom+'.tmp.mp3'],input=x.astype(np.float32).tobytes(),check=True); os.replace(V+nom+'.tmp.mp3',V+nom+'.mp3')
def faire(p):
    nom,t,ecrit=p; mieux=None
    for essai in range(4 if oreille else 1):
        x,hz=prise(ecrit); e=0; h=''
        if oreille:
            s=oreille.create_stream(); s.accept_waveform(hz,x); oreille.decode_stream(s); h=s.result.text; e=faute(t,h)+.04*sautes(x,hz*LEGER,ecrit)
        if mieux is None or e<mieux[0]: mieux=(e,x,h)
        if e<.015: break
    ecrire(nom,mieux[1],hz); return nom,t,round(float(mieux[0]),3),mieux[2],essai+1,len(mieux[1])/hz/LEGER
if __name__=='__main__':
    P=json.load(open(sys.argv[1])); os.makedirs(V,exist_ok=True); noms={p[0] for p in P}
    for f in os.listdir(V):
        if f.endswith('.mp3') and f[:-4] not in noms|{'roucoule'}: os.remove(V+f)
    ecrire('roucoule',np.frombuffer(open(T+'roucoule.pcm','rb').read(),'<i2').astype(np.float32)/32768,44100)
    reste=[p for p in P if not os.path.exists(V+p[0]+'.mp3')]; print(len(reste),'à enregistrer',flush=True)
    with Pool(os.cpu_count(),debut,(sys.argv[2] if len(sys.argv)>2 else '',)) as pool, open(os.environ.get('RAPPORT',os.devnull),'a') as r:
        for i,x in enumerate(pool.imap_unordered(faire,reste),1):
            r.write(json.dumps(x,ensure_ascii=False)+'\n'); r.flush()
            if i%50==0: print(i,flush=True)
    json.dump(sorted(noms),open(V+'index.json','w'),separators=(',',':'))

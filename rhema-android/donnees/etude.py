# Construit rhema/etude/ : mots hébreux et grecs (STEPBible, CC BY 4.0) alignés sur la Segond, références croisées
# (OpenBible.info, CC BY), et rhema/versions/ (Darby, Martin : domaine public).
import json,re,collections,sys,unicodedata,os,glob
import numpy as np, snowballstemmer
R=sys.argv[1]
B=[json.load(open(f'{R}/bible/{i}.json')) for i in range(1,67)]
AB="Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti 2Ti Tit Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev".split()
ID={a:i for i,a in enumerate(AB,1)}
os.makedirs(f'{R}/etude',exist_ok=True); os.makedirs(f'{R}/versions',exist_ok=True)
dump=lambda o,p:json.dump(o,open(f'{R}/{p}','w'),ensure_ascii=False,separators=(',',':'))
# --- mots originaux ---
V=collections.OrderedDict(); lem=collections.defaultdict(collections.Counter)
for f in ['h1','h2','h3','h4','g1','g2']:
    grec=f[0]=='g'
    for l in open(f'step/{f}.txt',encoding='utf-8-sig'):
        m=re.match(r'(\w{3})\.(\d+)\.(\d+)(?:\([\d.]+\))?(?:\[[\d.]+\])?(?:\{[\d.]+\})?#\d+=(\S+)\t',l)
        if not m or m[1] not in ID: continue
        c=l.rstrip('\n').split('\t'); k=(ID[m[1]],int(m[2]),int(m[3]))
        if grec:
            if not re.search(r'[NKn]',m[4].split('(')[0]) : continue
            x=re.match(r'G(\d{4})',c[3]); s=x and 'G'+str(int(x[1]))
            if s and '=' in c[4]: lem[s][(c[4].split('=')[0].split(',')[0].strip(),c[4].split('=',1)[1].strip())]+=1
        else:
            if m[4][0] not in 'LQRX': continue
            x=re.search(r'\{H(\d{4})',c[4]); s=x and 'H'+str(int(x[1]))
            y=re.search(r'\{H\d{4}\w?=([^=]+)=([^}»]*)',l)
            if s and y: lem[s][(y[1].strip(),y[2].strip(' :'))]+=1
        if s: V.setdefault(k,[]).append(s)
print(len(V),'versets,',sum(map(len,V.values())),'mots')
# --- alignement ---
st=snowballstemmer.stemmer('french'); W=re.compile(r"[^\W_]+")
def nm(s): return ''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('œ','oe')) if not unicodedata.combining(c))
STOP=set("a ai aie aient ait as au aux avait avaient avec c ce ces cet cette ceux d dans de des du elle elles en es est et eu eux fut furent il ils j je l la le les leur leurs lui m ma mais me mes moi mon n ne nos notre nous on ont or ou par pas point pour qu que qui s sa se ses si soi son sont sur t ta te tes toi ton tu un une vos votre vous y etait etaient sera seront car afin alors ainsi plus meme".split())
memo={}
def stem(w):
    if w not in memo: memo[w]=nm(st.stemWord(w.lower()))
    return memo[w]
vs=[];ss=[];ff=[];sid={};fid={};surf=[]
miss=0; pairsS=[];pairsF=[];pairsU=[];pairsP=[];meta=[]
u=0
for k,mots in V.items():
    l,c,v=k
    try: t=B[l-1][c-1][v-1]
    except IndexError: miss+=1; continue
    fw=W.findall(t); toks=[(i,w) for i,w in enumerate(fw) if nm(w) not in STOP and len(w)>1]
    if not toks: continue
    for i,s in enumerate(mots):
        a=sid.setdefault(s,len(sid))
        for j,(wi,w) in enumerate(toks):
            pairsS.append(a); pairsF.append(fid.setdefault(stem(w),len(fid))); pairsU.append(u); pairsP.append(abs(i/len(mots)-j/len(toks)))
            meta.append((wi,))
        surf.append((k,i,[w for _,w in toks],[wi for wi,_ in toks])); u+=1
print('hors texte',miss)
PS=np.array(pairsS);PF=np.array(pairsF);PU=np.array(pairsU);PP=np.exp(-3*np.array(pairsP))
wi=np.array([m[0] for m in meta]); nS,nF=len(sid),len(fid); key=PS.astype(np.int64)*nF+PF; uk,inv=np.unique(key,return_inverse=True); us=uk//nF; uf=uk%nF
# versets pour l'autre sens : (verset, token)
starts=np.zeros(len(PS),np.int64); 
vk={};tid=np.empty(len(PS),np.int64); p=0
for a,(k,i,ws,wis) in enumerate(surf):
    o=vk.setdefault(k,(len(vk),0))[0]
    n=len(ws); tid[p:p+n]=o*200+np.minimum(np.arange(n),199); p+=n
_,tid=np.unique(tid,return_inverse=True)
def em(groupe,marge,nm_):
    t=np.ones(len(uk))
    for _ in range(12):
        p=t[inv]*PP; z=np.bincount(groupe,p)+1e-3*0+1e-9; q=p/z[groupe]
        cnt=np.bincount(inv,q,len(uk)); tot=np.bincount(marge,cnt,nm_); t=(cnt)/(tot[marge]+1.0)
    p=t[inv]*PP; z=np.bincount(groupe,p)+1e-9
    return p/z[groupe]
q1=em(PU,uf,nF)      # chaque mot original choisit un mot français
q2=em(tid,us,nS)     # chaque mot français choisit un mot original
sc=np.sqrt(q1*q2)
# meilleur couple réciproque
ordre=np.argsort(-sc); prisU=np.zeros(u,bool); prisT=np.zeros(tid.max()+1,bool); lien=np.full(u,-1); 
for x in ordre:
    if sc[x]<0.3: break
    a,b=PU[x],tid[x]
    if prisU[a] or prisT[b]: continue
    prisU[a]=prisT[b]=True; lien[a]=wi[x]
print('liés',(lien>=0).mean())
par=collections.defaultdict(dict); fr=collections.defaultdict(collections.Counter); forme=collections.defaultdict(collections.Counter); nb=collections.Counter()
liens={}
for a,(k,i,ws,wis) in enumerate(surf): liens[(k,i)]=int(lien[a])
SORT={}
for i in range(1,67): SORT[i]=[[[] for _ in ch] for ch in B[i-1]]
for k,mots in V.items():
    l,c,v=k
    if c>len(B[l-1]) or v>len(B[l-1][c-1]): continue
    fw=W.findall(B[l-1][c-1][v-1]); ligne=[]
    for i,s in enumerate(mots):
        nb[s]+=1; x=liens.get((k,i),-1); ligne.append([int(s[1:]),x] if x>=0 else [int(s[1:])])
        if x>=0: z=stem(fw[x]); fr[s][z]+=1; forme[z][fw[x]]+=1
    SORT[l][c-1][v-1]=ligne
# --- lexique ---
LEX={}; TR=collections.defaultdict(dict)
for f,p in(('lh','H'),('lg','G')):
    for l in open(f'step/{f}.txt',encoding='utf-8-sig'):
        c=l.rstrip('\n').split('\t'); m=re.match(p+r'(\d{4})',c[0]) if len(c)>6 else None
        if not m: continue
        s=p+str(int(m[1]))
        TR[s][c[3].split(',')[0].strip()]=c[4].strip()
        if s in nb and s not in LEX: LEX[s]=[c[3].split(',')[0].strip(),c[4].strip(),c[6].strip()]
def dite(z):
    w=forme[z].most_common(1)[0][0]; mi=sum(n for x,n in forme[z].items() if x[0].islower()); return w.lower() if mi else w
lex={}
for s,n in nb.items():
    o,tr,en=LEX.get(s,['','','']); tot=n
    if lem[s]:
        o2,en2=lem[s].most_common(1)[0][0]
        if o2 in TR[s]: o,tr,en=o2,TR[s][o2],en2 or en
    g=[[dite(z),k] for z,k in fr[s].most_common(6) if k>=max(1,0.02*tot)]
    lex[s]=[o,tr.replace('.',''),en,n,g]
dump(lex,'etude/lexique.json')
for i in SORT: dump([[ [y for y in v] for v in ch] for ch in SORT[i]],f'etude/mots-{i}.json')
print(len(lex),'entrées, sans fiche',sum(1 for x in lex.values() if not x[0]))
for s in 'G26 G25 G2316 G4151 G5485 G4102 H1254 H7225 H430 H3068 H2617 H7307 H7965 G4487 G3056 H1961'.split(): print(s,lex.get(s))
fw=W.findall(B[42][2][15]); print([(lex['G%d'%x[0]][0],fw[x[1]] if len(x)>1 else '-') for x in SORT[43][2][15]])
fw=W.findall(B[18][22][0]); print([(lex['H%d'%x[0]][0],fw[x[1]] if len(x)>1 else '-') for x in SORT[19][22][0]])
# --- références croisées ---
OB="Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split()
OI={a:i for i,a in enumerate(OB,1)}; ref=collections.defaultdict(list)
def pr(x): a,c,v=x.split('.'); return OI[a],int(c),int(v)
for l in open(glob.glob('*cross_references.txt')[0]):
    c=l.split('\t')
    if l.startswith('From') or int(c[2])<2: continue
    d=pr(c[0]); e=c[1].split('-'); a=pr(e[0]); z=pr(e[1]) if len(e)>1 else None
    if any(x[1]>len(B[x[0]-1]) or x[2]>len(B[x[0]-1][x[1]-1]) for x in (a,d)): continue
    ref[d].append((int(c[2]),'.'.join(map(str,a))+(f'-{z[2]}' if z and z[:2]==a[:2] else '')))
n=0
for i in range(1,67):
    o={}
    for (l,c,v),x in ref.items():
        if l==i: o[f'{c}.{v}']=[r for _,r in sorted(x,key=lambda y:-y[0])[:12]]; n+=len(o[f'{c}.{v}'])
    dump(o,f'etude/liens-{i}.json')
print(n,'références'); 
# --- autres versions --- (ramenées à la numérotation de la Segond)
net=lambda t:re.sub(r'\s+',' ',t.replace("''","’").replace("'","’")).strip().lstrip('*')
for nom,fic in(('darby','midvash_bible-data_main_versions_fr_darby-fr_darby-fr.json'),('martin','midvash_bible-data_main_versions_fr_martin1744_martin1744.json')):
    d=json.load(open(fic)); os.makedirs(f'{R}/versions/{nom}',exist_ok=True); reste=[]
    for bk in sorted(d['books'],key=lambda x:x['bookId']):
        i=bk['bookId']; src=[[net(v['text']) for v in sorted(ch['verses'],key=lambda v:v['number'])] for ch in bk['chapters']]; but=[len(c) for c in B[i-1]]
        if i==19: # le titre du psaume compte à part dans ces versions
            src=[c if len(c)<=n else [' '.join(c[:len(c)-n+1])]+c[len(c)-n+1:] for c,n in zip(src,but)]
        o=[]; a=b=0
        while b<len(but):
            na,nb=len(src[a]) if a<len(src) else 0,but[b]; ga,gb=a+1,b+1
            while na!=nb and (ga<len(src) or gb<len(but)) and ga-a<4 and gb-b<4: # chapitres voisins découpés autrement
                if (na<nb and ga<len(src)) or gb>=len(but): na+=len(src[ga]); ga+=1
                else: nb+=but[gb]; gb+=1
            if na==nb:
                it=iter([v for c in src[a:ga] for v in c]); o+=[[next(it) for _ in range(n)] for n in but[b:gb]]; a,b=ga,gb
            else: reste.append((i,b+1)); o.append(src[a] if a<len(src) else []); a+=1; b+=1
        dump(o,f'versions/{nom}/{i}.json')
    print(nom,'chapitres restés décalés',len(reste),reste)

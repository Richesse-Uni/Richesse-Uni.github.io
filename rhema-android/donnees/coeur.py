# Aide Rhema à chercher dans toute la Bible : pour chaque besoin, part de quelques versets sûrs et suit les références croisées
# (rhema/etude/liens-*.json, OpenBible.info, CC BY) jusqu'aux versets les plus liés. Affiche des PROPOSITIONS.
# Une machine ne juge pas un contexte : elle propose aussi des versets durs ou hors sujet. Rien n'entre dans rhema/coeur.js
# ni dans rhema/bible/cles.json (une phrase par chapitre, 0 : aucune) sans avoir été relu dans son passage.
# Usage : python3 coeur.py ../../rhema [besoin]        (demande numpy)
import json,re,sys
import numpy as np
R=sys.argv[1].rstrip('/')+'/'
B={l:json.load(open(R+f'bible/{l}.json')) for l in range(1,67)}
ids=[f'{l}.{c+1}.{v+1}' for l in B for c,ch in enumerate(B[l]) for v in range(len(ch))]
ix={r:i for i,r in enumerate(ids)}
T=[B[l][c][v] for l in B for c in range(len(B[l])) for v in range(len(B[l][c]))]
A=[];C=[];W=[]
for l in B:
    for k,ls in json.load(open(R+f'etude/liens-{l}.json')).items():
        a=ix.get(f'{l}.{k}')
        if a is None: continue
        for n,x in enumerate(ls):
            m=re.match(r'(\d+\.\d+)\.(\d+)(?:-(\d+))?$',x)
            if not m: continue
            v0,v1=int(m[2]),int(m[3] or m[2])
            for v in range(v0,min(v1,v0+3)+1):
                b=ix.get(f'{m[1]}.{v}')
                if b is not None and b!=a:
                    w=1/(1+n*.15)/(1+v1-v0); A+=[a,b];C+=[b,a];W+=[w,w*.7]
A=np.array(A);C=np.array(C);W=np.array(W);n=len(ids)
deg=np.bincount(A,W,n)+1e-9
def ppr(seeds,it=25,al=.35):
    s=np.zeros(n)
    for r in seeds: s[ix[r]]=1/len(seeds)
    p=s.copy()
    for _ in range(it): p=al*s+(1-al)*np.bincount(C,p[A]*W/deg[A],n)
    return p
pop=np.bincount(C,W,n)
# Les versets de départ de chaque besoin
S={
'gout':'19.119.103 24.15.16 40.4.4 60.2.2 19.1.2 18.23.12 19.19.10 19.119.162',
'regulier':'44.17.11 6.1.8 19.1.2 48.6.9 27.6.10 19.119.97 42.9.23 5.17.19',
'temps':'19.90.12 40.6.33 41.1.35 42.10.42 49.5.16 21.3.1 19.5.3',
'distraction':'19.119.37 20.4.25 46.6.12 40.26.41 58.12.1 51.3.2 19.46.10',
'comprendre':'19.119.18 59.1.5 42.24.45 20.2.6 24.33.3 19.119.130 44.8.30 27.10.12',
'fatigue':'23.40.31 40.11.28 47.12.9 19.73.26 16.8.10 24.31.25 23.40.29',
'retour':'25.3.23 20.24.16 62.1.9 42.15.20 45.8.1 28.14.4 33.7.18 19.103.12',
'perseverer':'48.6.9 58.12.1 46.15.58 50.1.6 59.1.4 58.10.36 50.3.14 45.5.3',
'peur':'23.41.10 6.1.9 19.56.3 19.27.1 50.4.6 60.5.7 55.1.7 40.6.34',
'tristesse':'19.34.18 40.5.4 19.147.3 66.21.4 19.30.5 47.1.3 19.42.11',
'solitude':'5.31.6 23.49.15 40.28.20 19.27.10 43.14.18 58.13.5 19.68.6',
'decision':'20.3.5 20.3.6 19.32.8 23.30.21 59.1.5 19.25.4 20.16.9 19.119.105',
'foi':'41.9.24 58.11.1 45.10.17 43.20.29 41.9.23 42.17.5 46.2.9',
'valeur':'19.139.14 1.1.27 23.43.4 49.2.10 62.3.1 42.12.7 36.3.17 60.2.9',
'travail':'51.3.23 20.16.3 19.90.17 21.9.10 46.10.31 19.127.1 5.8.18',
'paix':'43.14.27 50.4.7 23.26.3 45.15.13 51.3.15 19.29.11 19.131.2',
'merci':'19.103.2 52.5.18 19.100.4 19.118.24 42.17.15 59.1.17 19.107.1',
'soir':'19.4.8 19.121.4 19.91.1 20.3.24 19.63.6 19.127.2 19.3.5',
'force':'55.3.16 58.4.12 23.55.11 45.15.4 40.7.24 43.6.63 24.23.29 43.8.31',
'proximite':'59.4.8 24.29.13 19.145.18 66.3.20 43.15.5 19.27.8 19.63.1 5.4.29',
'esprit':'43.14.26 48.5.25 42.11.13 45.8.26 26.36.27 43.16.13 48.5.22',
'autres':'43.13.34 48.6.2 49.4.32 62.4.7 45.12.10 58.10.24 40.5.16',
}
noir=re.compile(r"épée|\btuer|\btué|massacr|malheur à|maudi|sang\b|égorg|extermin|prostitu|enfer|géhenne|vengeance|cadavre|détruir",re.I)
P={k:ppr(v.split()) for k,v in S.items()}; M=sum(P.values())
for k in sys.argv[2:] or P:
    s=P[k]/(pop+3)**.35*(P[k]/(M+1e-9))**.5
    for r in S[k].split(): s[ix[r]]=0
    print('##',k)
    for i in [i for i in np.argsort(-s)[:140] if 35<len(T[i])<190 and not noir.search(T[i])][:46]: print(ids[i],T[i])

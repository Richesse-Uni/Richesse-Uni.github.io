# Un mot est-il bien dit ? Compare le son, pas le texte : un modèle d'écoute corrige de lui-même « bergère » en « berger » ou « arshange » en « archange ».
#   VOIX=... python3 voix-sosie.py mots.txt 4     mots.txt, séparé par des tabulations : le mot, écrit comme il doit se dire, écrit comme il ne doit pas
import importlib.util,os,sys
from multiprocessing import Pool
import numpy as np
s=importlib.util.spec_from_file_location('v',os.path.join(os.path.dirname(os.path.abspath(__file__)),'voix-site.py')); v=importlib.util.module_from_spec(s); s.loader.exec_module(v)
def deb(): v.debut('')
def mfcc(x,hz):
    n=int(.025*hz);h=int(.01*hz);N=2048; w=np.hanning(n); F=np.fft.rfftfreq(N,1/hz); mel=lambda f:2595*np.log10(1+f/700); e=np.linspace(mel(80),mel(9000),42); M=mel(F)
    B=np.maximum(0,np.minimum((M-e[:-2,None])/(e[1:-1]-e[:-2])[:,None],(e[2:,None]-M)/(e[2:]-e[1:-1])[:,None]))
    S=np.array([np.abs(np.fft.rfft(x[i:i+n]*w,N))**2 for i in range(0,len(x)-n,h)]); L=np.log(S@B.T+1e-4*S.sum(1).max()/40); k=np.arange(40); D=np.cos(np.pi*np.arange(0,14)[:,None]*(k+.5)/40); C=L@D.T; C[:,0]*=.3; return (C-C.mean(0))/8
def dtw(a,b):
    D=np.sqrt(((a[:,None]-b[None])**2).sum(2)); n,m=D.shape; P=np.full((n+1,m+1),1e9); P[0,0]=0
    for i in range(1,n+1):
        r=P[i-1]; q=P[i]; t=D[i-1]
        for j in range(1,m+1): q[j]=t[j-1]+min(r[j-1],r[j],q[j-1])
    return P[n,m]/(n+m)
def un(p):
    w,k,e=p; x,hz=v.dire(e); x=v.finir(x,hz); return w,k,mfcc(x,hz)
def comp(p):
    w,R=p; d=lambda a,b:np.mean([dtw(x,y) for x in R[a] for y in R[b]]); return w,d(0,1),d(0,2),d(1,2)
if __name__=='__main__':
    L=[l.split('\t') for l in open(sys.argv[1]).read().strip().split('\n')]; K=int(sys.argv[2])
    with Pool(4,deb) as p:
        R={}
        for w,k,m in p.imap_unordered(un,[(l[0],k,'Oui, '+l[k]+'.') for l in L for k in (0,1,2) for _ in range(K)],3): R.setdefault(w,([],[],[]))[k].append(m)
        for w,a,b,c in sorted(p.imap_unordered(comp,R.items()),key=lambda r:r[2]-r[1]): print(f"{'FAUX' if b<a else '?' if b-a<.02 else 'ok'} {w}: juste {a:.3f} faux {b:.3f} écart {c:.3f}")

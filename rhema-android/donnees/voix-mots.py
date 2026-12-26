# Compare deux écritures d'un même verset : celle du texte, et celle que Diction.rhema donne à la voix. Le mot visé doit être mieux entendu.
#   python3 voix-mots.py mots.json <dossier d'un modèle d'écoute Parakeet> [rapport.json]
import collections,importlib.util,json,os,re,sys
from multiprocessing import Pool
s=importlib.util.spec_from_file_location('v',os.path.join(os.path.dirname(os.path.abspath(__file__)),'voix-site.py')); v=importlib.util.module_from_spec(s); s.loader.exec_module(v)
def cle(m): # l'essentiel du son : « Akab », « Achab » et « à Cab » se valent
    m=v.nu(m).replace('ph','f').replace('ch','k').replace('c','k').replace('q','k').replace('z','s').replace('y','i').replace('h','')
    return re.sub(r'(.)\1+',r'\1',m)
def essai(x):
    m,a,b,ref=x; r=[]
    for t in (a,b):
        y,hz=v.prise(t); s=v.oreille.create_stream(); s.accept_waveform(hz,y); v.oreille.decode_stream(s); h=s.result.text
        r+=[cle(m) in cle(h),round(float(v.ecart(v.nu(a),v.nu(h))),3),h]
    return m,ref,r
if __name__=='__main__':
    L=json.load(open(sys.argv[1])); d=collections.OrderedDict(); tout=[]
    with Pool(os.cpu_count(),v.debut,(sys.argv[2].rstrip('/'),)) as p:
        for m,ref,r in p.imap(essai,L): d.setdefault(m.lower(),[]).append(r); tout.append((m,ref,r))
    if len(sys.argv)>3: json.dump(tout,open(sys.argv[3],'w'),ensure_ascii=False)
    for m,l in d.items(): print(f"{m:14} avant {sum(r[0] for r in l)}/{len(l)}  après {sum(r[3] for r in l)}/{len(l)}   erreurs {sum(r[1] for r in l)/len(l):.3f} -> {sum(r[4] for r in l)/len(l):.3f}")
    print('ensemble',sum(r[0] for l in d.values() for r in l),'->',sum(r[3] for l in d.values() for r in l),'sur',len(L))

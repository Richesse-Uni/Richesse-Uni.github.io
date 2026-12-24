# Construit rhema/bible/*.json : texte complet (midvash/bible-data, LSG 1910), typographie reprise d'eBible.org (fraLSG)
import json,re,collections,unicodedata,os,sys
out=sys.argv[1]
b=json.load(open('lsg.json'))
refs=[l.strip() for l in open('vref.txt')]; tx=[l.rstrip('\n') for l in open('eb.txt')]
def deacc(s): return ''.join(c for c in unicodedata.normalize('NFD',s) if not unicodedata.combining(c))
def n(s): return re.sub(r'[^a-z]','',deacc(s.lower().replace('œ','oe').replace('æ','ae')))
books=collections.OrderedDict()
for r,t in zip(refs,tx):
    if t: books.setdefault(r[:3],[]).append(t)
codes=[c for c in books][:66]
W=re.compile(r"[^\W\d_]+")
def key(w):
    w=w.replace('œ','oe').replace('Œ','Oe')
    return deacc(w[0])+w[1:] if w[0].isupper() else w
voc=collections.defaultdict(collections.Counter)
for c in codes:
    for t in books[c]:
        for w in W.findall(t): voc[key(w)][w]+=1
def fix(s):
    s=s.replace("''","’").replace("'","’").replace('\xa0',' ')
    def r(m):
        w=m[0]; k=key(w)
        if ('oe' in w.lower() or w[0] in 'AEIOU') and len(w)>1 and k in voc: return voc[k].most_common(1)[0][0]
        return w
    s=W.sub(r,s); return re.sub(r'\s+',' ',s).strip()
NOMS="Genèse Exode Lévitique Nombres Deutéronome Josué Juges Ruth 1_Samuel 2_Samuel 1_Rois 2_Rois 1_Chroniques 2_Chroniques Esdras Néhémie Esther Job Psaumes Proverbes Ecclésiaste Cantique_des_cantiques Ésaïe Jérémie Lamentations Ézéchiel Daniel Osée Joël Amos Abdias Jonas Michée Nahum Habacuc Sophonie Aggée Zacharie Malachie Matthieu Marc Luc Jean Actes Romains 1_Corinthiens 2_Corinthiens Galates Éphésiens Philippiens Colossiens 1_Thessaloniciens 2_Thessaloniciens 1_Timothée 2_Timothée Tite Philémon Hébreux Jacques 1_Pierre 2_Pierre 1_Jean 2_Jean 3_Jean Jude Apocalypse".split()
assert len(NOMS)==66
os.makedirs(out,exist_ok=True); idx=[];same=fx=0;fixes=collections.Counter()
for i,(bk,c,nom) in enumerate(zip(b['books'],codes,NOMS),1):
    m={}
    for t in books[c]: m.setdefault(n(t),t)
    chs=[]
    for ch in bk['chapters']:
        vs=[]
        for v in ch['verses']:
            t=m.get(n(v['text']))
            mm=lambda x:[n(w) for w in W.findall(x)]
            if t and mm(t)==mm(v['text']): same+=1
            else: t=fix(v['text']); fx+=1
            vs.append(re.sub(r'([,;:.?!])(?=[^\W\d])',r'\1 ',t.strip()))
        chs.append(vs)
    json.dump(chs,open(f'{out}/{i}.json','w'),ensure_ascii=False,separators=(',',':'))
    idx.append([nom.replace('_',' '),[len(x) for x in chs]])
json.dump(idx,open(f'{out}/index.json','w'),ensure_ascii=False,separators=(',',':'))
print('repris',same,'corrigés',fx)
# Noms propres : mots à majuscule qui n'apparaissent jamais en minuscules dans toute la Bible
maj=collections.Counter(); mini=set()
for i in range(1,67):
    for ch in json.load(open(f'{out}/{i}.json')):
        for t in ch:
            for w in W.findall(t): (maj.update([n(w)]) if w[0].isupper() else mini.add(n(w)))
# mots courants vus seulement en tête de phrase
courants=set('allez alleluia amen gloire louez chantez celebrez beni benissez heureux malheur psaume cantique ecoutez ecoute venez va levez moi toi soyez sache sachez vois regarde regardez apres puis alors ainsi or car mais et dieu eternel seigneur jesus christ esprit saint israel moise david abraham isaac jacob joseph jerusalem egypte pierre paul jean marie salomon aaron juda'.split())
noms=sorted(w for w in maj if w not in mini and w not in courants and len(w)>1 and not (w.endswith(('ez','ons','ent')) and maj[w]<4))
json.dump(noms,open(f'{out}/noms.json','w'),separators=(',',':')); print(len(noms),'noms')
print([w for w,_ in maj.most_common(400) if w in set(noms)][:150])

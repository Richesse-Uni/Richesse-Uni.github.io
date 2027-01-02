# Dessine les portraits des personnages (rhema/personnages), décrits dans personnages.json, avec un modèle libre : Z-Image-Turbo (Apache 2.0). Sans carte graphique : 7 à 8 min par dessin.
#   A=un dossier de travail hors du projet
#   python3 personnages.py monter A         l'outil et les modèles (6,5 Go, une fois par machine ; il faut huggingface.co et us.aws.cdn.hf.co)
#   A/env/bin/python personnages.py dessiner A [minutes]   les suivants, dans A/dessins, jusqu'à la durée donnée ; pour en refaire un : supprimer son image, et GRAINE=un autre nombre
#   A/env/bin/python personnages.py planche A              A/planche.png : ceux qui attendent d'être regardés, avec leur nom
#   A/env/bin/python personnages.py ranger A cle cle…      les bons vont dans rhema/personnages, et dans la liste DESSINES de rhema/recits.js
# Jésus et David viennent de Canva, choisis par l'auteur de l'application : ne pas les redessiner.
import json,os,re,subprocess,sys,time
ICI=os.path.dirname(os.path.abspath(__file__)); R=ICI+'/../../rhema/'; P=R+'personnages/'; L=json.load(open(ICI+'/personnages.json'))
quoi,A=sys.argv[1],os.path.abspath(sys.argv[2]); M=A+'/modeles/'; D=A+'/dessins/'; os.makedirs(D,exist_ok=True); os.makedirs(M,exist_ok=True)
STYLE=('Semi-realistic illustrated character portrait, cinematic digital painting, like a key frame of a serious realistic animated feature film. Realistic facial anatomy, natural-sized eyes and nose, fine skin texture, individually painted hair strands, lifelike fabric, soft golden hour light. '
 '%s Head and shoulders, centred, facing the viewer, fully and modestly dressed in the clothes of the ancient Near East, high neckline. Softly blurred background. No text, no letters, no halo.')
# À plusieurs sur l'image, le même texte donne des visages trop « dessin animé » : on le rapproche alors de la peinture réaliste.
GROUPE=STYLE.replace('Semi-realistic illustrated character portrait, cinematic digital painting, like a key frame of a serious realistic animated feature film.','Realistic cinematic digital painting of a biblical scene, lifelike people with the proportions of real adults and children.').replace('Head and shoulders, centred, facing the viewer','Seen from the chest up, close together, faces fully visible')
style=lambda d: (GROUPE if re.search('together|side by side|small group',d) else STYLE)%d
fait=lambda k: os.path.exists(P+k+'.webp')
attente=lambda: sorted((f[:-4] for f in os.listdir(D) if f[:-4] in L and not fait(f[:-4])),key=list(L).index)
if quoi=='monter':
    H='https://huggingface.co/'
    for f,u in (('vae.safetensors','Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors'),('image.gguf','leejet/Z-Image-Turbo-GGUF/resolve/main/z_image_turbo-Q4_0.gguf'),('texte.gguf','unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen3-4B-Instruct-2507-Q4_K_M.gguf')):
        if not os.path.exists(M+f): subprocess.run(['curl','-fsSL','--retry','5','-C','-','-o',M+f+'.part',H+u],check=True); os.replace(M+f+'.part',M+f)
    subprocess.run([sys.executable,'-m','venv','--system-site-packages',A+'/env'],check=True)
    subprocess.run([A+'/env/bin/pip','install','-q','stable-diffusion-cpp-python==0.4.7','pillow'],check=True,env={**os.environ,'CMAKE_ARGS':'-DSD_WEBP=OFF -DSD_WEBM=OFF','CMAKE_BUILD_PARALLEL_LEVEL':str(os.cpu_count())})
elif quoi=='dessiner':
    from stable_diffusion_cpp import StableDiffusion
    fin=time.time()+60*float(sys.argv[3] if len(sys.argv)>3 else 120); sd=None; n=0
    for k,d in L.items():
        if fait(k) or os.path.exists(D+k+'.png'): continue
        if time.time()>fin-240: break
        sd=sd or StableDiffusion(diffusion_model_path=M+'image.gguf',llm_path=M+'texte.gguf',vae_path=M+'vae.safetensors',n_threads=os.cpu_count(),diffusion_flash_attn=True,verbose=False)
        t=time.time(); sd.generate_image(prompt=style(d),width=384,height=384,cfg_scale=1.0,sample_steps=8,seed=int(os.environ.get('GRAINE','7')))[0].save(D+k+'.tmp.png'); os.replace(D+k+'.tmp.png',D+k+'.png'); n+=1; print('\n'+k,round(time.time()-t),'s',flush=True)
    print('\n',n,'dessins ; il en reste',sum(not fait(k) and not os.path.exists(D+k+'.png') for k in L))
elif quoi=='planche':
    from PIL import Image,ImageDraw,ImageFont
    F=next((ImageFont.truetype(f,20) for f in subprocess.run(['fc-match','-f','%{file}','sans:lang=fr'],capture_output=True,text=True).stdout.split('\n') if f),None) or ImageFont.load_default(20)
    l=attente(); m=Image.new('RGB',(300*5,345*((len(l)+4)//5) or 1),'#0b0b0d'); t=ImageDraw.Draw(m); N=json.loads(subprocess.run(['node','-e','console.log(JSON.stringify(require(process.argv[1]).PERSOS))',R+'histoires.js'],capture_output=True,text=True,check=True).stdout)
    for i,k in enumerate(l):
        x,y=300*(i%5),345*(i//5); m.paste(Image.open(D+k+'.png').convert('RGB').resize((290,290)),(x+5,y+5)); t.text((x+150,y+318),N[k][0],fill='#f0d68c',anchor='mm',font=F)
    m.save(A+'/planche.png'); print(len(l),' '.join(l))
elif quoi=='ranger':
    from PIL import Image
    for k in sys.argv[3:]: assert k in L,k; Image.open(D+k+'.png').convert('RGB').resize((384,384),Image.LANCZOS).save(P+k+'.webp',quality=82,method=6)
    l=sorted(f[:-5] for f in os.listdir(P)); s=open(R+'recits.js').read(); s,n=re.subn(r"(const DESSINES = new Set\(')[^']*",lambda m:m[1]+' '.join(l),s); assert n==1; open(R+'recits.js','w').write(s); print(len(l),'portraits sur',len(L))

"""Planche : python3 rendre.py DOSSIER s planche.jpg t1 t2 ...   Rendu : python3 rendre.py DOSSIER sortie.mp4 imageDebut imageFin"""
import sys,base64,subprocess,os,io
from playwright.sync_api import sync_playwright
from PIL import Image
d=os.path.abspath(sys.argv[1]);O=os.path.dirname(os.path.abspath(__file__))
rd=lambda f:open(f,encoding='utf8').read()
html=f"""<!doctype html><meta charset=utf-8><style>@font-face{{font-family:A;src:url(file://{O}/polices/titre.woff2)}}@font-face{{font-family:C;src:url(file://{O}/polices/main.woff2)}}body{{margin:0;background:#000}}</style><canvas id=c width=1080 height=1920></canvas><script>const OUTIL='file://{O}/';
{rd(d+'/env.js')}
{rd(O+'/moteur.js')}
{rd(d+'/plans.js')}
const N=Math.round(END*30);
</script>"""
F=f'{d}/film.{os.getpid()}.html';open(F,'w',encoding='utf8').write(html)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None,args=['--allow-file-access-from-files']);p=b.new_page()
    p.on('pageerror',lambda e:print('ERR',e));p.on('console',lambda m:print('LOG',m.text))
    p.goto('file://'+F);p.evaluate('ready');N=p.evaluate('N')
    get=lambda f:base64.b64decode(p.evaluate('shot(%d)'%min(f,N-1)).split(',')[1])
    if sys.argv[2]=='s':
        ts=[float(x) for x in sys.argv[4:]];W,H=360,640;c=6;r=-(-len(ts)//c);sh=Image.new('RGB',(W*c,H*r))
        for i,t in enumerate(ts):sh.paste(Image.open(io.BytesIO(get(round(t*30)))).resize((W,H)),(i%c*W,i//c*H))
        sh.save(sys.argv[3],quality=88);open(d+'/reperes.json','w').write(p.evaluate('JSON.stringify({T:typeof T=="object"?T:{},plans:P.map(p=>p[0]),END})'));print('images',N)
    else:
        o=sys.argv[2];a,z=int(sys.argv[3]),min(int(sys.argv[4]),N)
        ff=subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-c:v','libx264','-crf','20','-preset','veryfast','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-r','30',o+'.tmp.mp4'],stdin=subprocess.PIPE)
        for f in range(a,z):ff.stdin.write(get(f))
        ff.stdin.close();assert ff.wait()==0;os.replace(o+'.tmp.mp4',o)
    b.close()
os.remove(F)

"""Carrousel style copie d'élève. Dans un script : from carrousel import *; S=[...]; rendre(S,'DOSSIER')
Écrit DOSSIER/01.jpg… (TikTok 1080x1920) et DOSSIER/insta-01.jpg… (1080x1350), plus planche.jpg. DEBORDE = texte trop long."""
import pathlib,os
from playwright.sync_api import sync_playwright
from PIL import Image
O=pathlib.Path(__file__).resolve().parent
CSS=''.join("@font-face{font-family:%s;font-weight:%s;src:url('file://%s/polices/%s.woff2')}"%(n,w,O,f) for n,w,f in(('Brush',400,'brush'),('Hand',400,'hand'),('Red',700,'red')))+"""*{box-sizing:border-box}body{margin:0}
.s{position:relative;width:1080px;height:1920px;overflow:hidden;background-color:#fdfdfb;color:#1b2f8f;font-family:Hand;
background-image:linear-gradient(90deg,#d9d3ec 2px,transparent 2px),linear-gradient(#cfd0ec 2px,transparent 2px),linear-gradient(#e6eef7 1px,transparent 1px);
background-size:80px 80px,80px 80px,80px 20px;background-position:40px 0,0 0,0 0}
.mg{position:absolute;left:118px;top:0;width:4px;height:100%;background:#ee8d9b}
.c{position:absolute;left:150px;right:190px;top:385px;height:1140px;display:flex;flex-direction:column}
.n{position:absolute;left:14px;top:392px;width:92px;height:92px;font:700 74px/92px Red;color:#d8202f;text-align:center}
.n svg{position:absolute;inset:-8px;width:108px;height:108px}
h1{font:400 104px/0.98 Brush;margin:0;letter-spacing:-.01em}
.cv h1{font-size:150px;line-height:.92}
p{font-size:49px;line-height:1.2;margin:26px 0 0}
.r{font:700 74px/.95 Red;color:#d8202f}
.u{background:linear-gradient(transparent 86%,#d8202f 86%,#d8202f 94%,transparent 94%)}
.k{position:relative;background:#fff;box-shadow:0 5px 18px rgba(30,40,90,.22);padding:44px 34px 32px;margin-top:52px;transform:rotate(-1.2deg);color:#22242c}
.k:before{content:'';position:absolute;left:50%;top:-22px;width:170px;height:44px;margin-left:-85px;background:rgba(255,214,79,.85);transform:rotate(2deg)}
.k .l{display:flex;justify-content:space-between;align-items:center;gap:20px;font-size:47px;line-height:1.1;padding:19px 0;border-bottom:2px dashed #d5d7e0}
.k .l:last-child{border:0}.k .l b{font:700 62px/.9 Red;color:#d8202f;text-align:right}
.b{margin-top:auto;transform:rotate(-1.5deg);padding-bottom:6px}
s{text-decoration-color:#d8202f;text-decoration-thickness:6px}
"""
LOGO='file://%s/logo.png'%O
CIRC='<svg viewBox="0 0 108 108"><path d="M60 7C28 3 6 26 7 55c1 30 23 47 50 45 28-2 45-22 43-49C98 24 78 6 46 11" fill="none" stroke="#d8202f" stroke-width="5" stroke-linecap="round"/></svg>'
def rows(*a): return '<div class="k">'+''.join('<div class="l"><span>%s</span><b>%s</b></div>'%x for x in a)+'</div>'
def sl(n,t,p,k,b): return '<div class="n">%s%s</div><div class="c"><h1>%s</h1><p>%s</p>%s<div class="r b">%s</div></div>'%(n,CIRC,t,p,k,b)

def alixo(): return '<div style="margin-top:auto;display:flex;align-items:center;gap:18px;font-size:44px;color:#22242c"><img src="%s" style="width:68px;height:68px;object-fit:contain">Révise avec Alixo</div>'%LOGO
def rendre(S,d):
    d=pathlib.Path(d);d.mkdir(parents=True,exist_ok=True);ims=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None,args=['--allow-file-access-from-files']);p=b.new_page(viewport={'width':1080,'height':1920})
        for i,x in enumerate(S,1):
            h=d/'_t.html';h.write_text('<!doctype html><html lang=fr><meta charset=utf-8><style>%s</style><div class="s"><div class="mg"></div>%s</div>'%(CSS,x));p.goto(h.resolve().as_uri());p.evaluate('document.fonts.ready.then(()=>1)');p.wait_for_timeout(150)
            a=p.evaluate("(()=>{const c=document.querySelector('.c');return [c.scrollHeight,c.clientHeight,c.scrollWidth,c.clientWidth]})()")
            print(i,'DEBORDE' if a[0]>a[1]+20 or a[2]>a[3]+12 else 'ok',a);f=d/('%02d.png'%i);p.screenshot(path=str(f));im=Image.open(f).convert('RGB');f.unlink()
            im.save(d/('%02d.jpg'%i),quality=93);im.crop((0,285,1080,1635)).save(d/('insta-%02d.jpg'%i),quality=93);ims.append(im)
        h.unlink();b.close()
    W,H=405,720;n=len(ims);c=4;sh=Image.new('RGB',(W*c+30,(H+10)*(-(-n//c))),'#888')
    for i,im in enumerate(ims):sh.paste(im.resize((W,H)),((i%c)*(W+10),(i//c)*(H+10)))
    sh.save(d/'planche.jpg',quality=88)

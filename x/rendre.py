"""python3 x/rendre.py post.html sortie.png : image 2160x2700. Affiche DEBORDE si le contenu dépasse."""
import sys,os
from playwright.sync_api import sync_playwright
O=os.path.dirname(os.path.abspath(__file__));h=open(sys.argv[1],encoding='utf8').read().replace('LOGO',f'file://{O}/logo.png')
t=os.path.abspath(sys.argv[2])+'.html';open(t,'w',encoding='utf8').write(f"<!doctype html><html lang=fr><meta charset=utf-8><style>@font-face{{font-family:'Schibsted Grotesk';font-weight:400 900;src:url(file://{O}/police.woff2)}}</style>"+h)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None);p=b.new_page(viewport={'width':1080,'height':1350},device_scale_factor=2)
    p.goto('file://'+t);p.evaluate('document.fonts.ready.then(()=>1)')
    n=p.evaluate("()=>{const r=document.querySelector('body > div');return Math.max(r.scrollHeight,...[...r.querySelectorAll('*')].map(e=>e.getBoundingClientRect().bottom))}")
    w=p.evaluate("()=>Math.max(...[...document.querySelectorAll('body > div *')].map(e=>e.getBoundingClientRect().right))")
    print('DEBORDE' if n>1351 or w>1081 else 'ok',round(n),round(w));p.screenshot(path=sys.argv[2]);b.close()
os.remove(t)

"""Style « fluo » (02/01/2027) : couverture pleine couleur en deux moitiés ou en bloc, chiffres géants, barres au surligneur.
from carrousel2 import *; theme('jaune'); S=[...]; rendre(S,'DOSSIER'). Chaque page doit afficher ok. Thèmes : jaune, rose, vert, orange."""
import carrousel as _c
from carrousel import rendre
T={'jaune':('#ffe03a','#1b2f8f'),'rose':('#ff9ec4','#3a1457'),'vert':('#8ff0a4','#0d3b4f'),'orange':('#ffb13d','#26215e')}
_base=_c.CSS
def theme(n):
    f,e=T[n]
    _c.CSS=_base+""".s{--f:%s;--e:%s;color:#1a1d33}
.mg{display:none}
.c{left:84px;right:176px;top:318px;height:1220px}
.c.pl{left:0;right:0;top:0;height:1920px;display:block}
.h{position:absolute;left:0;width:1080px;height:960px;padding:0 176px 0 84px;display:flex;flex-direction:column}
.h.a{top:0;background:var(--f);color:var(--e);justify-content:flex-end;padding-bottom:52px}
.h.z{top:960px;background:var(--e);color:#fff;padding-top:44px}
.h .t{font:400 96px/1 Brush;text-wrap:balance}.h .g{font:400 430px/.84 Brush;letter-spacing:-.03em;white-space:nowrap}
.h .q{font:400 46px/1.15 Hand;margin-top:16px}
.bl{position:absolute;inset:0;background:var(--f);color:var(--e);padding:330px 176px 0 84px;display:flex;flex-direction:column;gap:40px}
.bl .t{font:400 178px/.9 Brush;letter-spacing:-.02em}.bl .q{font:400 62px/1.15 Hand}
.c h1{font-size:120px;line-height:.92;color:var(--ink,#1a1d33);text-wrap:balance}
.c p{font-size:50px;margin-top:22px}
.ba{display:flex;flex-direction:column;gap:26px;margin-top:44px}
.ba .o{position:relative;height:112px;display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 26px}
.ba .o i{position:absolute;left:0;top:8px;bottom:8px;background:var(--f);border-radius:12px 26px 14px 30px/22px 14px 26px 16px;transform:rotate(-.5deg)}
.ba .o span{position:relative;font:400 54px/1 Hand}.ba .o b{position:relative;font:400 92px/1 Brush}
.gr{gap:40px;margin-top:64px}.gr .o{height:156px}.gr .o span{font-size:58px}.gr .o b{font-size:112px}
.ph{margin-top:auto;font:700 82px/.98 Red;color:#d8202f;transform:rotate(-1.5deg);transform-origin:left bottom}
.et{display:flex;flex-direction:column;gap:22px;margin-top:38px}.et div{display:flex;gap:30px;align-items:center;font:400 58px/1.1 Hand;text-wrap:balance}
.et b{flex:none;width:112px;height:112px;border-radius:50%%;background:var(--f);font:400 84px/112px Brush;text-align:center}
.ab{margin-top:auto;background:var(--e);color:#fff;padding:28px 36px 30px;transform:rotate(-1.2deg)}
.ab b{display:block;font:400 112px/.95 Brush;color:var(--f)}.ab span{font:400 54px/1.15 Hand}
.al{display:flex;align-items:center;gap:16px;font:400 44px/1 Hand;margin-top:28px}.al img{width:60px;height:60px;object-fit:contain}
"""%(f,e)
theme('jaune')
def duel(t1,g1,q1,t2,g2,q2): return f'<div class="c pl"><div class="h a"><div class="t">{t1}</div><div class="g">{g1}</div><div class="q">{q1}</div></div><div class="h z"><div class="t">{t2}</div><div class="g">{g2}</div><div class="q">{q2}</div></div></div>'
def bloc(t,q): return f'<div class="c pl"><div class="bl"><div class="t">{t}</div><div class="q">{q}</div></div></div>'
def barres(*a,maxi=100): return f'<div class="ba{" gr" if len(a)<4 else ""}">'+''.join(f'<div class="o"><i style="width:{max(4,100*v/maxi):.0f}%"></i><span>{n}</span><b>{l}</b></div>' for n,v,l in a)+'</div>'
def etapes(*a): return '<div class="et">'+''.join(f'<div><b>{i}</b><span>{x}</span></div>' for i,x in enumerate(a,1))+'</div>'
def page(titre,sous,corps,phrase): return f'<div class="c"><h1>{titre}</h1><p>{sous}</p>{corps}<div class="ph">{phrase}</div></div>'
def fin(titre,corps,sous,raison): return f'<div class="c"><h1>{titre}</h1>{corps}<p>{sous}</p><div class="ab"><b>Abonne-toi</b><span>{raison}</span></div><div class="al"><img src="{_c.LOGO}">Révise avec Alixo</div></div>'

# Couvertures qui laissent une question ouverte. Règle : ne jamais donner la réponse en page 1, la donner en page 2.
X="""<style>.cv{position:absolute;inset:0;overflow:hidden;font-family:Hand}
.cv .g{position:absolute;left:84px;width:850px;font:400 150px/.88 Brush;letter-spacing:-.02em;text-wrap:balance}
.cv .s2{position:absolute;left:84px;font:400 62px/1.1 Hand}
.pap{position:absolute;background:#fff;color:#1a1d33;box-shadow:0 24px 60px rgba(0,0,0,.28);background-image:linear-gradient(#dfe3f3 2px,transparent 2px);background-size:100% 96px}
.li{display:flex;justify-content:space-between;align-items:center;height:96px;padding:0 44px;font:400 56px/1 Hand}.li b{font:700 72px/1 Red;color:#d8202f}
.cen{display:inline-block;background:#111;border-radius:6px;height:62px}
.tam{position:absolute;border:12px solid #d8202f;color:#d8202f;border-radius:26px;text-align:center;font:400 210px/.9 Brush;padding:22px 44px 26px;background:#fff;transform:rotate(-9deg)}
.tam small{display:block;font:400 54px/1 Hand;margin-bottom:10px}
.fl{position:absolute;font:700 92px/1 Red}</style>"""
def _cv(fond,encre,x): return f'<div class="c pl">{X}<div class="cv" style="background:{fond};color:{encre}">{x}</div></div>'
def couv_bulletin(titre,lignes,tampon,sous,question,fond='#ffe03a',encre='#14163a'):
    return _cv(fond,encre,f'<div class="g" style="top:296px;font-size:172px">{titre}</div><div class="pap" style="left:92px;top:800px;width:800px;height:590px;transform:rotate(-3deg)">'+''.join(f'<div class="li"><span>{a}</span><b>{b}</b></div>' for a,b in lignes)+f'</div><div class="tam" style="left:350px;top:1095px"><small>{sous}</small>{tampon}</div><div class="fl" style="left:84px;top:1446px;color:{encre}">{question}</div>')
def couv_cache(haut,chiffre,bas,question,fond='#d8202f',encre='#fff'):
    return _cv(fond,encre,f'<div class="g" style="top:300px;font-size:128px">{haut}</div><div class="g" style="top:590px;font-size:470px;color:#ffe03a;white-space:nowrap">{chiffre}</div><div class="g" style="top:1010px;font-size:128px">{bas}</div><div class="cen" style="position:absolute;left:84px;top:1265px;width:700px;height:130px;transform:rotate(-2deg)"></div><div class="fl" style="left:84px;top:1440px">{question}</div>')

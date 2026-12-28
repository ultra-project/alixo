// Moteur de dessin animé Alixo (canvas 1080x1920, 30 i/s). Une vidéo = plans.js qui définit END, P, CAP.
const W=1080,H=1920,cv=document.getElementById('c'),out=cv.getContext('2d',{alpha:false});
const buf=new OffscreenCanvas(W,H);let g=buf.getContext('2d',{alpha:false});
const K={y:'#FFC22E',y2:'#F5A913',ink:'#1B1633',blue:'#2F45E6',blue2:'#2234B8',red:'#FF5347',red2:'#DB3A32',w:'#FFFFFF',skin:'#F4B58E',skin2:'#E29A72',v:'#6B3CF5',br:'#7A4A2B',pap:'#FBFBFF'};
// ---- repères (secondes) : à recaler sur la voix ----
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),L=(a,b,p)=>a+(b-a)*p,S=Math.sin,PI=Math.PI;
const pr=(t,a,d)=>cl((t-a)/d),eo=p=>1-(1-p)**4,ei=p=>p*p*p,eio=p=>p<.5?8*p**4:1-(-2*p+2)**4/2;
const spr=(t,a,f=2.6,d=6)=>t<a?0:1-Math.exp(-d*(t-a))*Math.cos((t-a)*f*2*PI);
const rnd=i=>{const x=S(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
function wob(t,f,s=0){return S(t*f+s)*.6+S(t*f*1.73+s*2.1)*.4}
function rr(x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
function el(x,y,a,b,c,r=0){g.fillStyle=c;g.beginPath();g.ellipse(x,y,Math.max(0,a),Math.max(0,b),r,0,7);g.fill()}
function limb(x1,y1,x2,y2,b,w,c){const mx=(x1+x2)/2,my=(y1+y2)/2,dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy)||1;g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(x1,y1);g.quadraticCurveTo(mx-dy/l*b,my+dx/l*b,x2,y2);g.stroke()}
function tx(s,x,y,z,c,f='A',al='center'){g.font=z+'px '+f;g.textAlign=al;g.textBaseline='middle';g.fillStyle=c;g.fillText(s,x,y)}
function at(x,y,sx,sy,r,fn){g.save();g.translate(x,y);g.rotate(r||0);g.scale(sx,sy);fn();g.restore()}
const C={r:'#FF2E3E',b:'#2B4BFF',y:'#FFD21F',g:'#12C46B',v:'#7A3CFF',o:'#FF7A1A',p:'#FF4FA3',k:'#110D22',w:'#fff'};
const env=t=>{const x=t*30,i=Math.floor(x);return L(ENV[i]||0,ENV[i+1]||0,x-i)};
function rays(c1,c2,t,x=540,y=860,n=14){g.fillStyle=c1;g.fillRect(-900,-900,2900,3800);g.fillStyle=c2;for(let i=0;i<n;i++){const a=i/n*2*PI+t*.55;g.beginPath();g.moveTo(x,y);g.lineTo(x+S(a)*2600,y+Math.cos(a)*2600);g.lineTo(x+S(a+PI/n)*2600,y+Math.cos(a+PI/n)*2600);g.fill()}dots()}
let dp;function dots(){if(!dp){const o=new OffscreenCanvas(28,28),q=o.getContext('2d');q.fillStyle='rgba(17,13,34,.16)';q.beginPath();q.arc(14,14,5,0,7);q.fill();dp=g.createPattern(o,'repeat')}g.fillStyle=dp;g.fillRect(-900,-900,2900,3800)}
function G(s,x,y,z,c,o={}){at(x,y,o.s??1,o.s??1,o.r||0,()=>{g.font=z+'px A';if(o.fit){const w=g.measureText(s).width;if(w>o.fit){z*=o.fit/w;g.font=z+'px A'}}g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.strokeStyle=o.k||C.k;g.lineWidth=z*.2;g.strokeText(s,0,z*.07);g.strokeText(s,0,0);g.fillStyle=c;g.fillText(s,0,0)})}
const slam=(t,a,d=.13)=>t<a?0:1+2.2*(1-pr(t,a,d))**2;
function GS(s,t,a,x,y,z,c,o={}){if(t<a)return;G(s,x,y,z,c,{...o,s:slam(t,a)*(1+(t-a)*.03)})}
function tag(s,x,y,z,c,k,r,sc){at(x,y,sc,sc,r,()=>{g.font=z+'px A';let w=g.measureText(s).width;if(w+z*.8>870){z*=870/(w+z*.8);g.font=z+'px A';w=g.measureText(s).width}rr(-w/2-z*.4+8,-z*.75+12,w+z*.8,z*1.5,10,C.k);rr(-w/2-z*.4,-z*.75,w+z*.8,z*1.5,10,c);tx(s,0,z*.06,z,k)})}
const sk=(t,a,p=26,d=.35)=>{if(t<a||t>a+d)return[0,0];const k=p*cl(1-(t-a)/d)**1.5;return[S(t*97)*k,S(t*131+2)*k]};
function cam(z,r,s,fn){g.save();g.translate(540+(s?s[0]:0),860+(s?s[1]:0));g.scale(z,z);g.rotate(r||0);g.translate(-540,-860);fn();g.restore()}
function prof(o){ // origine : pieds
 const b=o.bob||0,ln=o.lean||0,run=o.run;
 el(0,6,190,24,'rgba(27,22,51,.18)');
 if(run!=null){for(const s of[0,1]){const p=run+s*PI,fx=S(p)*150,fy=-Math.max(0,Math.cos(p))*110;limb(s?30:-30,-190+b,fx,fy-14,-46*Math.cos(p)-20,52,s?K.ink:'#2A2348');rr(fx-30,fy-34,96,40,20,K.ink)}}
 else{limb(-55,-210+b,-62,-20,8,54,K.ink);limb(55,-210+b,62,-20,-8,54,K.ink);rr(-120,-34,96,40,20,K.ink);rr(28,-34,96,40,20,K.ink)}
 g.save();g.translate(0,-190+b);g.rotate(ln);const q=o.sq||0;g.scale(1+q,1-q);
 const aL=o.aL||[-190,-40],aR=o.aR||[190,-40];
 limb(-105,-250,aL[0],aL[1],o.bL??-50,50,K.blue2);el(aL[0],aL[1],36,36,K.skin);
 g.fillStyle=K.blue;g.beginPath();g.moveTo(-110,-300);g.bezierCurveTo(-190,-120,-160,30,-120,40);g.lineTo(120,40);g.bezierCurveTo(160,30,190,-120,110,-300);g.closePath();g.fill();
 g.fillStyle=K.w;g.beginPath();g.moveTo(-58,-310);g.lineTo(0,-110);g.lineTo(58,-310);g.fill();
 const ts=o.tie||0;g.fillStyle=K.red;g.beginPath();g.moveTo(-20,-292);g.lineTo(20,-292);g.quadraticCurveTo(18+ts*.4,-200,32+ts,-120);g.lineTo(ts,-84);g.lineTo(-32+ts,-120);g.quadraticCurveTo(-18+ts*.4,-200,-20,-292);g.fill();
 el(-60,-30,9,9,K.blue2);
 // tête
 g.save();g.translate(o.hx||0,-318+(o.hy||0));g.rotate(o.hr||0);
 rr(-38,-40,76,70,30,K.skin2);
 el(-138,-150,34,44,K.skin2);el(138,-150,34,44,K.skin2);
 rr(-140,-318,280,300,132,K.skin);
 for(const s of[-1,1]){el(s*142,-196,44,52,'#E9E7F2');el(s*156,-158,34,38,'#E9E7F2')}
 g.strokeStyle='#E9E7F2';g.lineWidth=14;g.lineCap='round';for(const k of[-1,0,1]){g.beginPath();g.moveTo(k*22,-312);g.quadraticCurveTo(k*40+(o.hair||0),-350,k*56+(o.hair||0)*1.6,-362);g.stroke()}
 const lk=o.look||[0,0],ey=o.eye??1;
 for(const s of[-1,1]){el(s*58,-190,58,58*Math.min(1,.55+ey*.45),K.ink);el(s*58,-190,45,45*ey,K.w);if(ey>.25)el(s*58+lk[0]*16,-190+lk[1]*16,(o.pup||18),(o.pup||18)*Math.min(1,ey),K.ink);
  const br=o.brow||0;limb(s*24,-262-br*22+(o.ang||0)*18,s*96,-268-br*30-(o.ang||0)*14,s*-10,17,'#CFCBE0')}
 rr(-14,-196,28,10,5,K.ink);
 el(0,-138,30,36,K.skin2);
 const m=o.m||0;el(0,-62+m*16,30+m*34,6+m*44,'#5A1230');if(m>.35)el(0,-40+m*30,20+m*18,m*20,K.red);
 g.fillStyle='#CFCBE0';g.beginPath();g.moveTo(0,-112);g.bezierCurveTo(60,-122-m*6,104,-82-m*8,112,-60);g.bezierCurveTo(70,-66,40,-70,0,-82);g.bezierCurveTo(-40,-70,-70,-66,-112,-60);g.bezierCurveTo(-104,-82-m*8,-60,-122-m*6,0,-112);g.fill();
 g.restore();
 limb(105,-250,aR[0],aR[1],o.bR??50,50,K.blue2);el(aR[0],aR[1],36,36,K.skin);if(o.point){g.save();g.translate(aR[0],aR[1]);g.rotate(o.point);rr(0,-13,78,26,13,K.skin);g.restore()}
 g.restore()}
function eleve(o){ // origine : milieu du bureau
 const y=o.y||0;
 g.save();g.translate(0,y);
 g.fillStyle=K.red;g.beginPath();g.moveTo(-270,60);g.bezierCurveTo(-280,-190,-150,-230,0,-230);g.bezierCurveTo(150,-230,280,-190,270,60);g.lineTo(270,o.bas||900);g.lineTo(-270,o.bas||900);g.fill();
 el(0,-226,120,44,K.red2);
 g.save();g.translate(0,-250);g.rotate(o.hr||0);const q=o.sq||0;g.scale(1-q,1+q);
 rr(-46,-50,92,90,40,K.skin2);
 const hb=o.hair||0;for(const[a,b,r]of[[-150,-250,86],[-96,-352,96],[8,-392,108],[110,-346,94],[156,-244,84],[-168,-160,56],[168,-160,56]])el(a+hb*.3,b+hb,r,r,o.ch||K.ink);
 rr(-160,-320,320,300,140,K.skin);
 for(const[a,b,r]of[[-104,-296,60],[-30,-322,66],[50,-318,64],[116,-290,54]])el(a+hb*.2,b+hb*.8,r,r*.8,o.ch||K.ink);
 const e=o.eye??1,big=o.big||1,lk=o.look||[0,0];
 for(const s of[-1,1]){el(s*66,-172,42*big,50*big*e,K.w);if(e>.2)el(s*66+lk[0]*17,-172+lk[1]*20,(o.pup||20),(o.pup||20)*Math.min(1,e*1.1),K.ink);
  if(o.lid)rr(s*66-46,-228,92,56*o.lid,18,K.skin);
  limb(s*30,-248-(o.brow||0)*34+(o.sad||0)*-16,s*104,-250-(o.brow||0)*34+(o.sad||0)*14,s*-8,16,o.ch||K.ink)}
 el(0,-118,16,13,K.skin2);el(-104,-104,28,17,'rgba(255,83,71,.35)');el(104,-104,28,17,'rgba(255,83,71,.35)');
 const m=o.mouth||'smile';g.strokeStyle='#5A1230';g.lineWidth=13;g.lineCap='round';g.beginPath();
 if(m=='smile'){g.arc(10,-104,46,.35,2.5);g.stroke()}else if(m=='parle'){const k=o.m||0;el(0,-68+k*14,34+k*22,7+k*40,'#5A1230');if(k>.35)el(0,-48+k*26,18+k*12,k*15,K.red)}else if(m=='o'){const k=o.mo||1;el(0,-62,30*k,40*k,'#5A1230')}else{for(let i=0;i<=20;i++)g.lineTo(-50+i*5,-62+S(i*1.1+(o.mw||0))*7);g.stroke()}
 if(o.sweat!=null){const p=o.sweat;g.globalAlpha=1-p;el(178,-270+p*130,15,22,'#7CC4FF');g.globalAlpha=1}
 g.restore();g.restore()}
function caps(t){const c=CAP.find(c=>t>=c[1]&&t<c[2]);if(!c||c[3])return;const s=.7+.3*spr(t,c[1],3.4,11);const w=c[0].split(' ');let l=[c[0]];if(c[0].length>17){let b=1,m=99;for(let i=1;i<w.length;i++){const d=Math.abs(w.slice(0,i).join(' ').length-w.slice(i).join(' ').length);if(d<m){m=d;b=i}}l=[w.slice(0,b).join(' '),w.slice(b).join(' ')]}
 l.forEach((x,i)=>G(x,500,1465+(i-(l.length-1)/2)*104,92,i==l.length-1?C.y:C.w,{s,fit:800}))}

function scene(t){let i=P.length-1;while(P[i][0]>t)i--;const p=P[i],a=p[0],e=t-a;g.save();
 // entrée de plan : coup de zoom + bascule, alternés
 if(i&&e<.14){const k=(1-e/.14)**2;g.translate(540,860);g.scale(1+.22*k,1+.22*k);g.rotate((i%2?1:-1)*.05*k);g.translate(-540+(i%3==0?160*k:0),-860+(i%3==1?160*k:0))}
 p[1](t);g.restore();if(i&&e<.07){g.fillStyle=`rgba(255,255,255,${.3*(1-e/.07)})`;g.fillRect(0,0,W,H)}
 caps(t)}
const SUB=4;function frame(f){for(let s=0;s<SUB;s++){const t0=f/30,t=Math.min(END,t0+s/SUB/30*.55);const c=P.some(p=>p[0]>t0&&p[0]<=t);g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;scene(c?t0:t);out.globalAlpha=1/(s+1);out.drawImage(buf,0,0)}}
const shot=f=>{frame(f);return cv.toDataURL('image/jpeg',.93)};
const I={logo:new Image()};I.logo.src=OUTIL+'logo.png';
const ready=(async()=>{await document.fonts.load('40px A');await document.fonts.load('40px C');await I.logo.decode();return 1})();
// ---------- accessoires ----------
// Faucheuse rigolote : origine aux pieds. o={m,aL,aR,hr,look,eye,bob,faux}
function faucheuse(o={}){const b=o.bob||0,N1='#2A2150',N2='#1A1438';el(0,8,210,26,'rgba(10,6,30,.35)');
 at(0,b,1,1,o.r||0,()=>{const aL=o.aL||[-200,-250],aR=o.aR||[200,-250];
 if(o.faux){at(aR[0],aR[1],1,1,o.fr||.12,()=>{rr(-12,-430,24,760,12,'#8A5A34');g.fillStyle='#E9EEF8';g.beginPath();g.moveTo(10,-430);g.bezierCurveTo(-120,-500,-300,-450,-360,-310);g.bezierCurveTo(-270,-390,-130,-400,10,-370);g.fill()})}
 limb(-110,-400,aL[0],aL[1],-40,78,N2);
 g.fillStyle=N1;g.beginPath();g.moveTo(-130,-430);g.bezierCurveTo(-190,-200,-220,-60,-230,0);for(let i=0;i<=6;i++)g.lineTo(-230+i*76.6,i%2?-26:4);g.bezierCurveTo(220,-60,190,-200,130,-430);g.fill();
 limb(110,-400,aR[0],aR[1],40,78,N2);
 for(const a of[aL,aR]){el(a[0],a[1],38,38,'#F3F1FA');for(let i=0;i<3;i++)rr(a[0]-26+i*18,a[1]+12,13,34,7,'#F3F1FA')}
 at(o.hx||0,-470,1,1,o.hr||0,()=>{g.fillStyle=N1;g.beginPath();g.moveTo(-190,60);g.bezierCurveTo(-230,-220,-130,-330,20,-350);g.bezierCurveTo(150,-330,230,-200,190,60);g.closePath();g.fill();el(0,-100,150,166,N2);
 rr(-122,-230,244,210,108,'#F3F1FA');rr(-78,-70,156,84,34,'#F3F1FA');const lk=o.look||[0,0],ey=o.eye??1;
 for(const s of[-1,1]){el(s*56,-122,44,50*ey,N2);if(ey>.3)el(s*56+lk[0]*14,-122+lk[1]*16,13,13,'#fff')}
 el(0,-62,10,14,N2);const m=(o.m||0)*46;rr(-54,-34,108,12+m,12,N2);for(let i=0;i<5;i++)rr(-46+i*20,-36,12,14,4,'#F3F1FA');rr(-60,-20+m,120,34,17,'#F3F1FA');for(let i=0;i<5;i++)rr(-46+i*20,-24+m,12,12,4,'#DAD6EA')});
 })}
function tombe(l1,l2,o={}){el(0,10,280,34,'rgba(10,6,30,.35)');rr(-238,-470,476,480,200,'#5E6480');rr(-218,-450,436,460,184,o.c||'#A9B0C9');rr(-190,-425,40,300,20,'rgba(255,255,255,.35)');tx('R.I.P.',0,-352,54,'#5E6480');tx(l1,0,-228,l1.length>3?150:170,C.k);tx(l2,0,-104,48,'#5E6480');for(let i=0;i<9;i++){const x=-250+i*62;g.fillStyle='#2FA45F';g.beginPath();g.moveTo(x-26,16);g.lineTo(x-8+S(i*3)*10,-46-rnd(i)*34);g.lineTo(x+22,16);g.fill()}}
function cimetiere(t){g.fillStyle='#2B1B6B';g.fillRect(-900,-900,2900,3800);el(810,430,190,190,'#FFE9A8');el(770,400,34,34,'#F3D583');el(860,480,22,22,'#F3D583');for(let i=0;i<22;i++)el(rnd(i)*1300-100,rnd(i+30)*900,4+2*S(t*4+i),4+2*S(t*4+i),'#fff');
 for(let i=0;i<4;i++)el(((i*420+t*60)%1900)-350,560+i*90,260,42,'rgba(140,110,230,.28)');
 g.fillStyle='#3A2590';g.beginPath();g.ellipse(200,1330,800,260,0,0,7);g.ellipse(980,1360,760,300,0,0,7);g.fill();
 for(const[x,h]of[[70,250],[1010,300]]){limb(x,1200,x+20,1200-h,20,34,'#1A1040');limb(x+10,1120-h*.4,x-70,1050-h*.7,20,18,'#1A1040');limb(x+14,1100-h*.4,x+110,1010-h*.7,-20,18,'#1A1040')}
 g.fillStyle='#1E7A4C';g.beginPath();g.ellipse(540,1960,1300,760,0,0,7);g.fill();g.fillStyle='#269158';g.beginPath();g.ellipse(540,2010,1300,760,0,0,7);g.fill()}
function telephone(fn){rr(-330,-600,660,1200,76,C.k);rr(-304,-574,608,1148,54,'#F4F5FF');g.save();g.beginPath();g.roundRect(-304,-574,608,1148,54);g.clip();fn();g.restore();rr(-80,-556,160,36,18,C.k)}
function recherche(s,t,o={}){rr(-262,-70,524,140,70,C.k);rr(-250,-58,500,116,58,'#fff');g.strokeStyle='#8E93B8';g.lineWidth=12;g.beginPath();g.arc(-196,-6,22,0,7);g.stroke();g.beginPath();g.moveTo(-180,12);g.lineTo(-162,30);g.stroke();const z=o.z||66;tx(s,-136,4,z,o.c||C.k,'A','left');g.font=z+'px A';if(t%.6<.35)rr(-130+g.measureText(s).width,-32,7,66,3,C.b)}
function eclair(x,y,s,a){g.save();g.globalAlpha=a;at(x,y,s,s,0,()=>{g.fillStyle='#FFF6B0';g.beginPath();for(const[a,b]of[[30,-520],[-90,-140],[-10,-150],[-80,180],[110,-220],[20,-210],[110,-520]])g.lineTo(a,b);g.fill()});g.restore()}
function poussiere(t,a,x,y,n=14,c='#D8CFF5'){const p=(t-a)/.6;if(p<0||p>1)return;for(let i=0;i<n;i++){const d=(i/n-.5)*2;el(x+d*420*eo(p),y-rnd(i)*120*p,70*(1-p)*(.6+rnd(i+9)),60*(1-p),c)}}
function confettis(t,a,n=40,x=540,y=700){const p=t-a;if(p<0||p>2.4)return;for(let i=0;i<n;i++){const an=rnd(i)*2*PI,v=500+rnd(i+50)*900;at(x+S(an)*v*(1-Math.exp(-p*2.4))/1.3,y+Math.cos(an)*v*(1-Math.exp(-p*2.4))/1.3+620*p*p,1,Math.cos(p*10+i),an+p*5,()=>rr(-16,-10,32,20,4,[C.y,C.r,C.g,C.p,C.w][i%5]))}}
function fin(t,a){g.fillStyle='#0B0716';g.fillRect(0,0,W,H);const gr=g.createRadialGradient(540,760,20,540,760,900);gr.addColorStop(0,'#7A3CFF');gr.addColorStop(1,'rgba(11,7,22,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);const l=I.logo,h=330,q=slam(t,a);if(q)at(540,640,q,q,0,()=>g.drawImage(l,-h*l.width/l.height/2,-h/2,h*l.width/l.height,h));if(t>a+.15)G('Alixo',540,930,210,C.w,{s:slam(t,a+.15),k:'#4A1FB8'});if(t>a+.3)tag('alixoapp.com',540,1110,64,C.w,'#4A1FB8',0,slam(t,a+.3,.1))}

// ---------- ajouts du 29/12/2026 ----------
const habit=(c,c2,fn)=>{const a=K.red,b=K.red2;K.red=c;K.red2=c2;fn();K.red=a;K.red2=b}; // change la couleur du pull de `eleve`
function sol(y,c){g.fillStyle=c;g.fillRect(-900,y,2900,2600)}
function etoile(x,y,r,c,a=0){at(x,y,1,1,a,()=>{g.fillStyle=c;g.beginPath();for(let k=0;k<10;k++){const q=k%2?r*.45:r;g.lineTo(S(k*PI/5)*q,-Math.cos(k*PI/5)*q)}g.fill()})}
// Texte d'accroche lisible dès l'image 0 : lignes = [[texte, couleur, taille], ...]
function accroche(lignes,y,t,o={}){let yy=y;for(const[s,c,z]of lignes){G(s,540,yy,z,c,{r:o.r??-.03,fit:o.fit||900,s:1+.02*S(t*9),k:o.k});yy+=z*1.05}}
// Dinosaure : origine entre les pieds, ~900 px de haut. o={m,look,hr,hx,hy,aL,aR,pan,big,sad,c}
function dino(o={}){const V=o.c||'#2FBF71',V2=o.c2||'#1E9A58',b=o.bob||0;el(0,8,330,34,'rgba(10,6,30,.3)');
 g.fillStyle=V2;g.beginPath();g.moveTo(-120,-330+b);g.quadraticCurveTo(-420,-60+b,-560+(o.q||0),-260+b);g.quadraticCurveTo(-470,40,-60,-30);g.fill();
 for(const s of[-1,1]){rr(s*130-75,-150,150,156,60,V2);for(let i=0;i<3;i++)el(s*130-46+i*46,0,20,16,'#FFF3D6')}
 g.fillStyle='#FF9F2E';for(let i=0;i<5;i++)at(-190+i*4,-150-i*110+b,1,1,-1.2+i*.12,()=>{g.beginPath();g.moveTo(-46,20);g.lineTo(0,-80);g.lineTo(46,20);g.fill()});
 g.fillStyle=V;g.beginPath();g.moveTo(-120,-640+b);g.bezierCurveTo(-300,-380+b,-270,-60,-150,-50);g.lineTo(160,-50);g.bezierCurveTo(290,-80,270,-420+b,120,-640+b);g.fill();
 el(20,-260+b,170,200,'#FFE9A8');
 if(o.pan)at(20,-270+b,1,1,.03*S(b*.1),()=>{rr(-236,-72,480,144,30,C.k);rr(-244,-82,480,144,30,C.b);tx(o.pan,-4,-6,o.pz||70,'#fff')});
 const aL=o.aL||[-190,-380],aR=o.aR||[230,-380];limb(-130,-500+b,aL[0],aL[1]+b,-20,56,V2);limb(130,-500+b,aR[0],aR[1]+b,20,56,V2);
 at(o.hx||0,-640+b+(o.hy||0),1,1,o.hr||0,()=>{const m=(o.m||0)*90,lk=o.look||[0,0],B=o.big||1;
  g.fillStyle='#FF9F2E';for(let i=0;i<3;i++)at(-70+i*70,-318+Math.abs(i-1)*20,1,1,(i-1)*.35,()=>{g.beginPath();g.moveTo(-34,20);g.lineTo(0,-64);g.lineTo(34,20);g.fill()});
  rr(-170,-40+m*.8,340,110,55,V2);if(m>4)rr(-150,-60,300,70+m,40,'#5A1230');if(m>24)el(0,-6+m*.8,80,m*.28,'#FF5C7A');
  rr(-210,-320,420,320,150,V);for(let i=0;i<6;i++){g.fillStyle='#fff';g.beginPath();g.moveTo(-140+i*50,-14);g.lineTo(-116+i*50,24);g.lineTo(-92+i*50,-14);g.fill()}
  for(const s of[-1,1]){el(s*92,-200,72*B,78*B,C.k);el(s*92,-200,62*B,68*B,'#fff');el(s*92+lk[0]*26,-200+lk[1]*30,o.pup||26,o.pup||26,C.k);limb(s*44,-300-(o.brow||0)*24-(o.sad||0)*22,s*140,-300-(o.brow||0)*24+(o.sad||0)*22,s*-8,18,V2);el(s*30,-74,10,13,V2);el(s*150,-96,34,20,'rgba(255,120,120,.4)')}})}
// Météorite en flammes : centre du rocher, a = direction de la traînée
function meteorite(t,s,txt){at(0,0,s,s,0,()=>{for(const[r,c,k]of[[190,'#FF5A1F',1],[150,'#FF9F2E',.8],[110,'#FFE46B',.6]]){g.fillStyle=c;g.beginPath();g.moveTo(-r*.7,r*.7);for(let i=0;i<=6;i++){const u=i/6;g.lineTo(L(-r*.7,r*.7,u)+(i%2?560*k+60*S(t*23+i):120),L(-r*.7,r*.7,u)-(i%2?560*k+60*S(t*19+i):120)+0)}g.lineTo(r*.7,r*.7);g.fill();el(0,0,r,r,c)}
 el(0,0,150,150,'#4A3142');el(-14,14,136,136,'#6B4A5E');el(-70,-50,28,24,'#4A3142');el(66,76,34,28,'#4A3142');el(70,-70,18,16,'#4A3142');if(txt)G(txt,0,6,110,'#fff')})}
// Boule de papier / feuille avec lignes
function papier(w,h,titre,o={}){rr(-w/2+8,-h/2+12,w,h,14,'rgba(17,13,34,.35)');rr(-w/2,-h/2,w,h,14,o.c||'#fff');let y=-h/2+(titre?h*.13:h*.05);if(titre)for(const s of titre.split('|')){tx(s,0,y,w*(o.z||.12),C.k);y+=w*(o.z||.12)*1.15}for(let i=0;y<h/2-24;i++){rr(-w*.4,y,w*(.8-(i%4==3?.35:0)),10,5,'#C9CCE3');y+=30}}
// Broyeur à papier vivant : origine milieu de la fente
function broyeur(t,o={}){el(0,640,360,40,'rgba(10,6,30,.3)');rr(-330,0,660,640,70,C.k);rr(-310,20,620,600,56,o.c||'#5E6BFF');rr(-280,330,560,260,34,'#2B2F6B');for(let i=0;i<13;i++){const u=(t*2.2+rnd(i))%1;g.save();g.beginPath();g.roundRect(-280,330,560,260,34);g.clip();at(-250+i*42,330+u*280,1,1,S(t*8+i)*.3,()=>rr(-8,-60,16,130,6,i%3?'#fff':'#DDE3F4'));g.restore()}
 rr(-370,-60,740,120,56,C.k);rr(-350,-44,700,88,42,'#8590FF');rr(-270,-20,540,40,20,C.k);
 const lk=o.look||[0,0];for(const s of[-1,1]){el(s*110,175,76,82,C.k);el(s*110,175,64,70,'#fff');el(s*110+lk[0]*24,175+lk[1]*26,26,26,C.k);limb(s*40,86+(o.ang||0)*30,s*180,86-(o.ang||0)*14,0,20,C.k)}}
// Calendrier mural
function calendrier(mois,jour,o={}){rr(-330,-380,700,820,40,C.k);rr(-350,-400,700,820,40,'#fff');g.save();g.beginPath();g.roundRect(-350,-400,700,820,40);g.clip();rr(-350,-400,700,200,0,o.c||C.r);g.restore();tx(mois,0,-300,104,'#fff');tx(jour,0,100,o.z||430,o.cj||o.c||C.r);for(const s of[-1,1])rr(s*200-18,-450,36,110,18,C.k)}
// Plateau repas (plat + 2 accompagnements) vu de face : origine sous le plateau
function plateau(o={}){rr(-330,-34,660,44,20,C.k);rr(-322,-40,644,38,18,o.c||'#FF7A1A');el(-20,-64,190,34,'#DDE3F4');el(-20,-72,190,30,'#fff');el(-70,-104,96,50,'#C96A2E');el(-78,-114,80,36,'#E08A45');for(let i=0;i<5;i++)limb(30+i*22,-80,46+i*24,-146-(i%2)*18,6,20,'#FFD04A');
 rr(-306,-130,96,88,18,'#12C46B');rr(-306,-130,96,28,14,'#E9FFF2');el(-258,-126,40,18,'#7BE0A8');
 rr(206,-140,90,100,20,'#FF4FA3');rr(206,-140,90,26,13,'#fff');el(251,-146,38,16,'#FFC2DE')}
function piece(r,txt,t=0,face){el(8,12,r,r,C.k);el(0,0,r,r,'#F5A913');el(0,0,r*.88,r*.88,C.y);el(-r*.3,-r*.42,r*.2,r*.1,'rgba(255,255,255,.7)',-.6);tx(txt,0,face?-r*.12:r*.05,r*(txt.length>3?.62:.95),C.k)}
function toque(x,y,s=1){at(x,y,s,s,0,()=>{for(const[a,b,r]of[[-90,-120,80],[0,-160,96],[90,-120,80]])el(a,b,r,r,'#fff');rr(-120,-120,240,130,20,'#fff');rr(-120,-30,240,40,10,'#DDE3F4')})}
// Bâtiment d'école vivant : origine au sol
function ecole(c,o={}){rr(-150,-420,308,424,16,C.k);rr(-158,-428,308,428,16,c);g.fillStyle=C.k;g.beginPath();g.moveTo(-190,-420);g.lineTo(-4,-560);g.lineTo(182,-420);g.fill();for(const s of[-1,1]){el(s*62-4,-300,44,48,'#fff');el(s*62-4+(o.look?.[0]||0)*16,-300+(o.look?.[1]||0)*18,18,18,C.k);rr(s*96-30,-90,52,60,8,'rgba(255,255,255,.55)')}const m=o.m||0;el(-4,-200,40+m*10,10+m*36,'#5A1230');rr(-40,-110,72,110,12,C.k)}
function enveloppeAvion(){g.fillStyle=C.k;g.beginPath();g.moveTo(-190,-20);g.lineTo(210,-180);g.lineTo(70,190);g.lineTo(-10,60);g.fill();g.fillStyle='#fff';g.beginPath();g.moveTo(-165,-22);g.lineTo(188,-162);g.lineTo(64,160);g.lineTo(0,44);g.fill();limb(0,44,170,-150,0,8,'#B9C2E6')}

// ---------- ajouts du 30/12/2026 ----------
// Calculatrice vivante : origine entre les pieds, ~760 px de haut. o={txt,look,m,big,sad,brow,aL,aR,hr,c,larme,fan,ferme}
function calculette(o={}){const V=o.c||'#5E6BFF',V2=o.c2||'#3B45C9',b=o.bob||0;if(!o.fan)el(0,8,230,26,'rgba(10,6,30,.3)');
 if(!o.fan)for(const s of[-1,1]){limb(s*90,-90+b,s*(96+(o.ec||0)),-18,s*8,40,V2);rr(s*(100+(o.ec||0))-52,-34,104,42,21,C.k)}
 at(0,b,1,1,o.hr||0,()=>{const aL=o.aL||[-300,-240],aR=o.aR||[300,-240];limb(-200,-420,aL[0],aL[1],-36,44,V2);limb(200,-420,aR[0],aR[1],36,44,V2);for(const a of[aL,aR])el(a[0],a[1],34,34,'#fff');
 rr(-226,-756,464,704,64,C.k);rr(-234,-768,464,704,64,V);rr(-212,-748,420,26,13,'rgba(255,255,255,.28)');
 rr(-200,-708,396,262,34,C.k);rr(-188,-696,372,238,26,'#CFF5C4');
 const lk=o.look||[0,0],B=o.big||1;for(const s of[-1,1]){if(o.ferme)limb(s*50,-618,s*122,-618,s*16,13,C.k);else{el(s*86-2,-622,48*B,54*B,C.k);el(s*86-2,-622,39*B,45*B,'#fff');el(s*86-2+lk[0]*17,-622+lk[1]*19,o.pup||18,o.pup||18,C.k)}
  limb(s*44-2,-684-(o.brow||0)*8-(o.sad||0)*14,s*132-2,-684-(o.brow||0)*8+(o.sad||0)*14,s*-6,13,C.k)}
 if(o.txt)tx(o.txt,-2,-512,72,C.k);else{const m=o.m||0;if(o.sad&&m<.15){g.strokeStyle=C.k;g.lineWidth=12;g.lineCap='round';g.beginPath();g.arc(-2,-486,34,PI*1.15,PI*1.85);g.stroke()}else el(-2,-520,30+m*14,8+m*34,C.k)}
 if(o.larme!=null)for(const s of[-1,1])for(let i=0;i<3;i++){const u=(o.larme*1.6+i/3)%1;el(s*(120+u*150),-600+u*u*420-u*90,15,21,'#7CD0FF')}
 const T=['7','8','9','÷','4','5','6','×','1','2','3','-','0','.','=','+'];T.forEach((k,i)=>{const x=-188+(i%4)*96,y=-420+(i/4|0)*88,p=o.touche===k?8:0;rr(x+4,y+9,84,72,18,V2);rr(x,y+p,84,72,18,i%4==3?C.o:k=='='?C.g:'#fff');tx(k,x+42,y+38+p,48,i%4==3||k=='='?'#fff':C.k)})})}
// Botte géante : origine au bout du pied, jambe vers la gauche
function botte(){rr(-900,-250,560,230,40,C.k);rr(-900,-262,560,230,40,'#2F45E6');rr(-470,-290,190,290,40,C.k);rr(-478,-302,190,290,40,'#8A4B24');g.fillStyle='#A65C2E';g.beginPath();g.moveTo(-380,-250);g.bezierCurveTo(-300,-330,-60,-330,10,-200);g.quadraticCurveTo(40,-60,-10,20);g.lineTo(-380,20);g.fill();rr(-410,6,430,44,20,C.k);for(let i=0;i<3;i++)limb(-280+i*70,-250,-240+i*70,-180,0,12,'#FFE46B')}
function carton(x,y,s,l){at(x,y,s,s,0,()=>{rr(-170,-190,348,200,12,C.k);rr(-178,-200,348,200,12,'#D79A5B');rr(-178,-200,348,34,12,'#B97C40');tx(l||'',-4,-82,54,'#6B4320')})}
function halteres(l1,l2){rr(-430,-14,860,28,14,'#C9D0E6');for(const s of[-1,1]){rr(s*330-46,-170,92,340,30,C.k);rr(s*330-54,-180,92,340,30,s<0?C.r:C.b);rr(s*418-30,-120,60,240,24,C.k);rr(s*418-36,-128,60,240,24,s<0?'#B81626':'#1C34D6');at(s*330-8,-10,1,1,-PI/2,()=>tx(s<0?l1:l2,0,4,100,'#fff'))}}
function reveil(t,h){const j=S(t*70)*.05;at(0,0,1,1,j,()=>{for(const s of[-1,1]){limb(s*150,230,s*220,320,0,44,C.k);el(s*170,-250,110,86,C.k,s*.6);el(s*170,-256,94,70,C.y,s*.6)}limb(0,-290,S(t*70)*80,-350,0,26,C.k);el(0,0,300,300,C.k);el(0,-6,280,280,C.r);el(0,-6,228,228,'#fff');tx(h,0,0,170,C.k)})}

// ---------- ajouts du 31/12/2026 ----------
// Cerveau vivant : origine entre les pieds, ~640 px de haut. o={m,look,big,brow,ang,sad,dort,aL,aR,hr,bob,lun,sweat}
function cerveauP(o={}){const b=o.bob||0,P1=o.c||'#FF7DB8',P2=o.c2||'#E0489A';if(!o.vol)el(0,8,210,26,'rgba(10,6,30,.3)');
 for(const s of[-1,1]){limb(s*80,-190+b,s*(92+(o.ec||0)),-20,s*8,40,P2);rr(s*(98+(o.ec||0))-54,-36,108,46,23,C.k)}
 at(0,-390+b,1,1,o.hr||0,()=>{const aL=o.aL||[-320,60],aR=o.aR||[320,60];limb(-210,40,aL[0],aL[1],-30,42,P2);limb(210,40,aR[0],aR[1],30,42,P2);for(const a of[aL,aR])el(a[0],a[1],36,36,'#fff');
 const LB=[[-150,-90,108],[-60,-160,116],[60,-160,116],[150,-90,108],[-190,20,98],[190,20,98],[-120,110,110],[120,110,110],[0,120,120],[0,-20,190]];
 for(const[x,y,r]of LB)el(x,y,r+13,r+13,C.k);for(const[x,y,r]of LB)el(x,y,r,r,P1);
 g.strokeStyle=P2;g.lineWidth=15;g.lineCap='round';for(const[x,y,r,a,z]of[[-120,-130,52,.2,3.2],[120,-130,52,0,3],[0,-190,46,.3,2.8],[-215,20,40,-1.2,1.3],[215,20,40,1.8,4.4],[-60,-215,30,3.3,5.8],[70,-222,30,3.5,6]]){g.beginPath();g.arc(x,y,r,a,z);g.stroke()}
 g.beginPath();g.moveTo(0,-262);g.quadraticCurveTo(16,-180,0,-110);g.stroke();
 const lk=o.look||[0,0],B=o.big||1;for(const s of[-1,1]){if(o.lun){}else if(o.dort)limb(s*48,-6,s*132,-6,s*-22,14,C.k);else{el(s*88,-10,64*B,72*B,C.k);el(s*88,-10,53*B,61*B,'#fff');el(s*88+lk[0]*24,-10+lk[1]*28,o.pup||24,o.pup||24,C.k)}
  limb(s*40,-104-(o.brow||0)*18+(o.ang||0)*22-(o.sad||0)*18,s*140,-104-(o.brow||0)*18-(o.ang||0)*14+(o.sad||0)*18,s*-8,17,C.k);el(s*165,74,34,20,'rgba(255,60,110,.4)')}
 if(o.lun){for(const s of[-1,1])rr(s*88-82,-62,164,104,34,C.k);rr(-40,-46,80,22,8,C.k);for(const s of[-1,1])at(s*88-34,-26,1,1,.5,()=>rr(-10,-24,20,54,8,'rgba(255,255,255,.55)'))}
 const m=o.m||0;if(o.sad&&m<.12){g.strokeStyle=C.k;g.lineWidth=14;g.beginPath();g.arc(0,150,42,PI*1.15,PI*1.85);g.stroke()}else if(m<.12&&!o.dort){g.strokeStyle=C.k;g.lineWidth=14;g.beginPath();g.arc(0,84,48,.4,PI-.4);g.stroke()}else{el(0,112,34+m*22,10+m*46,'#5A1230');if(m>.35)el(0,130+m*18,20+m*12,m*16,'#FF5C7A')}
 if(o.sweat!=null)for(const s of[-1,1]){const u=(o.sweat*1.8+(s>0?.4:0))%1;el(s*(230+u*60),-150+u*u*220-u*60,16,24,'#7CD0FF')}})}
// Poubelle à couvercle : origine au sol, o={ouv:0..1,plein}
function poubelle(o={}){el(0,8,190,24,'rgba(10,6,30,.3)');if(o.plein)for(let i=0;i<5;i++)at(-100+i*50,-372-(i%2)*24,1,1,i*.7,()=>rr(-44,-44,88,88,18,i%2?'#fff':'#E3E6F5'));
 g.fillStyle=C.k;g.beginPath();g.moveTo(-190,-372);g.lineTo(190,-372);g.lineTo(152,8);g.lineTo(-152,8);g.fill();g.fillStyle='#8E98B8';g.beginPath();g.moveTo(-174,-360);g.lineTo(174,-360);g.lineTo(140,-4);g.lineTo(-140,-4);g.fill();for(let i=-2;i<=2;i++)limb(i*58,-320,i*48,-40,0,14,'#6C7596');
 at(-190,-376,1,1,-1.5*(o.ouv||0),()=>{rr(-14,-44,408,56,24,C.k);rr(-4,-36,388,40,18,'#A9B3D0');rr(150,-74,80,36,16,C.k)})}
// Cahier fermé (origine au centre)
function cahier(w,h,l,c=C.b){rr(-w/2+8,-h/2+12,w,h,18,C.k);rr(-w/2,-h/2,w,h,18,c);rr(-w/2,-h/2,w*.13,h,14,'rgba(17,13,34,.35)');rr(-w*.26,-h*.3,w*.66,h*.25,12,'#fff');tx(l,w*.07,-h*.17,w*.17,C.k)}
// Livre ouvert vu de face, f = 0 ouvert, 1 refermé
function livre(f,c=C.r,l=''){for(const s of[-1,1]){const k=s>0?1-2*eio(f):1;at(0,0,s*(s>0?(Math.abs(k)<.03?.03:k):1),1,0,()=>{rr(0,-270,350,556,20,C.k);rr(0,-280,338,556,18,c);if(!(s>0&&k<0)){rr(0,-262,318,520,10,'#fff');for(let i=0;i<9;i++)rr(34,-216+i*52,i%4==3?160:250,14,7,'#C9CCE3')}if(l&&s>0&&k<0)at(170,0,-1,1,0,()=>{rr(-120,-180,240,110,12,'#fff');tx(l,0,-122,60,C.k)})})}}
// Bocal-cerveau : niveau p (0..1), couleur, texte
function bocal(t,p,c,o={}){const w=o.w||300,h=o.h||620;rr(-w-16,-h/2-16,2*w+32,h+32,96,C.k);rr(-w,-h/2,2*w,h,82,'#EAF0FF');g.save();g.beginPath();g.roundRect(-w,-h/2,2*w,h,82);g.clip();const y=h/2-h*p;g.fillStyle=c;g.beginPath();g.moveTo(-w,h);for(let i=0;i<=20;i++)g.lineTo(-w+i*w/10,y+S(t*8+i*.8)*10);g.lineTo(w,h);g.fill();for(let i=0;i<8;i++){const u=(t*.6+rnd(i))%1;el(-w+rnd(i+7)*2*w,h/2-u*h*p,10+rnd(i+3)*12,10+rnd(i+3)*12,'rgba(255,255,255,.35)')}rr(-w+34,-h/2+60,34,h-190,17,'rgba(255,255,255,.7)');g.restore();rr(-w*.72,-h/2-70,w*1.44,76,24,C.k);rr(-w*.72+12,-h/2-58,w*1.44-24,52,16,o.b||C.v)}
// Surligneur géant : pointe à l'origine, corps vers le haut à droite
function surligneur(){g.fillStyle=C.k;g.beginPath();g.moveTo(-40,14);g.lineTo(50,-10);g.lineTo(60,-110);g.lineTo(-56,-110);g.fill();g.fillStyle='#FFF04A';g.beginPath();g.moveTo(-28,2);g.lineTo(40,-16);g.lineTo(46,-100);g.lineTo(-42,-100);g.fill();rr(-84,-250,168,150,26,C.k);rr(-72,-238,144,130,18,'#3A3560');rr(-104,-700,208,470,40,C.k);rr(-90,-686,180,442,30,'#FFE100');rr(-66,-660,34,380,17,'rgba(255,255,255,.6)')}

// ---------- ajouts du 01/01/2027 ---------- (`eleve` accepte ch = couleur des cheveux)
// Élève en pied : origine aux pieds, ~1030 px de haut. o = options de `eleve` + run (phase de course), aL, aR (mains), pen (penché)
function marcheur(o={}){const r=o.run;el(0,8,200,24,'rgba(10,6,30,.3)');for(const s of[0,1]){const x=s?80:-80;if(r!=null){const p=r+s*PI,fx=x*.4+S(p)*150,fy=-Math.max(0,Math.cos(p))*90;limb(x,-230,fx,fy-24,-40*Math.cos(p)-16,70,s?'#2A2A5E':'#1D1D48');rr(fx-50,fy-40,130,48,24,C.k)}else{limb(x,-230,x*1.1,-24,0,70,'#2A2A5E');rr(x*1.1-60,-40,130,48,24,C.k)}}
 at(0,-330,1,1,o.pen||0,()=>{const aL=o.aL||[-300,60],aR=o.aR||[300,60];limb(-215,-120,aL[0],aL[1],-34,74,K.red2);el(aL[0],aL[1],42,42,K.skin);eleve({...o,bas:130});rr(-270,90,540,70,30,K.red2);limb(215,-110,aR[0],aR[1],34,74,K.red2);el(aR[0],aR[1],42,42,K.skin)})}
// Rocher vivant : origine au centre, rayon 300. o={rot,txt,m,rire,look,ang,brow,ferme,c,c2,cs (sourcils),sweat}
function rocher(o={}){const V=o.c||'#9AA3BF',V2=o.c2||'#737C9C',R=[300,286,304,290,308,284,302,292,306,286],f=(k,c,dx=0,dy=0)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<10;i++)g.lineTo(dx+S(i*PI/5)*R[i]*k,dy-Math.cos(i*PI/5)*R[i]*k);g.closePath();g.fill()};
 at(0,0,1,1,o.rot||0,()=>{f(1.05,C.k);f(1,V2);f(.9,V,-14,-16);for(const[x,y,a]of[[-190,-120,40],[200,90,46],[-120,210,36],[150,-200,30],[-230,70,24]])el(x,y,a,a*.7,V2,.4);g.strokeStyle=V2;g.lineWidth=12;g.lineCap='round';for(const[a,b,c,d,e,h]of[[60,-262,30,-214,70,-180],[-250,-20,-214,-6,-206,40],[70,250,90,214,60,190]]){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.lineTo(e,h);g.stroke()}});
 const lk=o.look||[0,0],B=o.big||1,an=o.ang||0;for(const s of[-1,1]){if(o.ferme){g.strokeStyle=C.k;g.lineWidth=17;g.lineCap='round';g.beginPath();if(o.ferme=='rire'){g.moveTo(s*145,-95);g.lineTo(s*60,-62);g.lineTo(s*145,-30)}else g.arc(s*100,-76,44,.3,PI-.3);g.stroke()}else{el(s*100,-62,72*B,80*B,C.k);el(s*100,-62,60*B,68*B,'#fff');el(s*100+lk[0]*26,-62+lk[1]*30,o.pup||26,o.pup||26,C.k)}
  limb(s*42,-158-(o.brow||0)*18+an*30,s*166,-158-(o.brow||0)*18-an*18,s*-8,o.cs?40:22,o.cs||C.k)}
 const m=o.m||0;if(m<.1){g.strokeStyle=C.k;g.lineWidth=17;g.lineCap='round';g.beginPath();if(an>0)g.arc(0,110,52,PI*1.15,PI*1.85);else g.arc(0,30,60,.5,PI-.5);g.stroke()}else{el(0,72,64+m*26,16+m*56,C.k);if(m>.3){rr(-46,40-m*18,92,20,8,'#fff');el(0,88+m*26,34+m*18,m*20,'#FF5C7A')}}
 if(o.txt)at(0,188,1,1,-.04,()=>{rr(-206,-46,420,96,16,C.k);rr(-214,-54,420,96,16,C.y);tx(o.txt,-4,-2,o.tz||66,C.k)})}
// Pente : le décor tourne de `a` ; dans fn, le sol est y=0 et x suit la pente
function pente(a,y,fn,c='#1FB25E',c2='#16914B'){at(540,y,1,1,a,()=>{g.fillStyle=c2;g.fillRect(-1900,0,3800,2600);g.fillStyle=c;g.fillRect(-1900,0,3800,46);for(let i=0;i<22;i++){const x=-1100+i*104+rnd(i)*40;g.fillStyle=c;g.beginPath();g.moveTo(x-26,6);g.lineTo(x-4,-34-rnd(i)*26);g.lineTo(x+22,6);g.fill();el(x+30,190+rnd(i+5)*700,26,14,'rgba(17,13,34,.18)')}fn()})}
function drapeau(s,c=C.r){rr(-9,-430,20,436,8,C.k);g.fillStyle=C.k;g.beginPath();g.moveTo(4,-440);g.lineTo(276,-350);g.lineTo(4,-252);g.fill();g.fillStyle=c;g.beginPath();g.moveTo(8,-424);g.lineTo(244,-350);g.lineTo(8,-270);g.fill();tx(s,88,-344,s.length>2?78:100,'#fff')}
// Case de jour : etat 0 vide, 1 coche verte, 2 croix rouge
function caseJour(x,y,z,l,e,q=1){at(x,y,z,z,0,()=>{rr(-62,-62,136,150,22,C.k);rr(-70,-70,136,150,22,'#fff');tx(l,-2,-34,44,'#6C7596');if(e)at(-2,30,q,q,0,()=>{g.lineCap='round';g.lineJoin='round';g.lineWidth=20;g.strokeStyle=e==1?C.g:C.r;g.beginPath();if(e==1){g.moveTo(-34,2);g.lineTo(-10,26);g.lineTo(38,-26)}else{g.moveTo(-28,-26);g.lineTo(28,26);g.moveTo(28,-26);g.lineTo(-28,26)}g.stroke()})})}
function canape(c=C.v,c2='#5B22D6'){rr(-470,-420,956,420,90,C.k);rr(-480,-432,956,420,90,c2);rr(-420,-190,836,200,50,C.k);rr(-428,-200,836,200,50,c);for(const s of[-1,1]){rr(s*440-85,-300,180,320,70,C.k);rr(s*440-93,-310,180,320,70,c)}}

// ---------- ajouts du 02/01/2027 ----------
// Lit vivant vu de côté : origine au sol, tête à gauche, ~860 px de large. o={tete:{options eleve}, c,c2, ailes, t, vide, ronfle}
function lit(o={}){const c=o.c||C.b,c2=o.c2||'#1C34D6',t=o.t||0;if(!o.ailes)el(0,10,470,30,'rgba(10,6,30,.3)');
 if(o.ailes){for(const s of[1]){g.fillStyle=C.k;g.beginPath();g.moveTo(-40,-130);g.lineTo(250,-130);g.lineTo(420,190);g.lineTo(250,190);g.fill();g.fillStyle='#DDE3F4';g.beginPath();g.moveTo(-10,-118);g.lineTo(236,-118);g.lineTo(390,172);g.lineTo(262,172);g.fill()}
  rr(70,30,230,110,55,C.k);rr(82,42,206,86,43,C.r);el(286,85,24,40,C.k);for(let i=0;i<3;i++)el(320+i*60+((t*300)%60),85,34-i*8,24-i*5,['#FFE46B','#FF9F2E','#FF5A1F'][i]);
  g.fillStyle=C.k;g.beginPath();g.moveTo(380,-260);g.lineTo(500,-480);g.lineTo(560,-480);g.lineTo(500,-180);g.fill();g.fillStyle=C.r;g.beginPath();g.moveTo(398,-256);g.lineTo(506,-464);g.lineTo(542,-464);g.lineTo(490,-196);g.fill()}
 else for(const x of[-400,360])rr(x,-110,50,118,14,C.k);
 rr(-440,-400,70,330,26,C.k);rr(-432,-392,54,314,22,'#A65C2E');rr(-430,-170,870,100,30,C.k);rr(-420,-160,850,80,24,'#C97B3F');
 rr(-380,-260,790,110,44,C.k);rr(-370,-250,770,92,38,'#fff');
 rr(-400,-320,330,120,56,C.k);rr(-390,-310,310,100,50,'#FFF3D6');
 if(!o.vide){at(-110+(o.hx||0),-255+(o.hy||0),.78,.78,-1.15+(o.hr||0),()=>{g.translate(0,190);tete(o.tete||{})})}
 const b=8*S(t*3.2);g.fillStyle=C.k;g.beginPath();g.moveTo(-70,-130);g.bezierCurveTo(-90,-420-b,60,-400-b,180,-370-b);g.bezierCurveTo(330,-360,430,-330,430,-130);g.fill();g.fillStyle=c;g.beginPath();g.moveTo(-58,-140);g.bezierCurveTo(-76,-404-b,64,-386-b,180,-356-b);g.bezierCurveTo(322,-346,416,-318,416,-140);g.fill();
 g.fillStyle=c2;for(const[x,y]of[[60,-280],[190,-230],[310,-270],[120,-190],[260,-170]])etoile(x,y-b*.6,24,c2,x);
 if(o.ronfle)for(let i=0;i<3;i++){const u=(t*.55+i/3)%1;g.globalAlpha=1-u;G('Z',-190+u*240+S(u*8)*30,-460-u*330,70+u*80,C.w);g.globalAlpha=1}}
// Tête seule de l'élève (sans buste) : origine au cou
function tete(o){g.save();g.beginPath();g.rect(-400,-1000,800,724);g.clip();eleve({...o,bas:0});g.restore()}
// Ligne d'immeubles : y = sol
function immeubles(y,c,c2,d=0,n=9){for(let i=0;i<n;i++){const h=260+rnd(i+d)*420,x=-120+i*150+rnd(i+d+4)*30;rr(x,y-h,138,h+900,8,c);if(i%3==1)rr(x+60,y-h-90,16,100,6,c);for(let a=0;a<3;a++)for(let b=0;b<Math.floor(h/80);b++)if(rnd(i*31+a*7+b*3+d)>.35)rr(x+18+a*38,y-h+26+b*74,24,38,4,c2)}}
// Statue à la torche (monument, domaine public) : origine au sol, ~1150 px. o={look,m,big,hr,t}
function statue(o={}){const V='#5FC9A8',V2='#3DA384',t=o.t||0,lk=o.look||[0,0];
 rr(-210,-190,428,200,14,C.k);rr(-200,-180,408,186,10,'#C9B79A');rr(-230,-200,464,46,10,C.k);rr(-222,-194,448,34,8,'#DCCBAE');
 limb(120,-720,250,-1010,30,84,C.k);limb(120,-720,250,-1010,30,62,V);
 g.fillStyle=C.k;g.beginPath();g.moveTo(-150,-760);g.bezierCurveTo(-240,-520,-210,-300,-190,-194);g.lineTo(200,-194);g.bezierCurveTo(220,-400,210,-600,150,-760);g.fill();
 g.fillStyle=V;g.beginPath();g.moveTo(-138,-750);g.bezierCurveTo(-222,-520,-196,-300,-176,-200);g.lineTo(186,-200);g.bezierCurveTo(204,-400,196,-600,138,-750);g.fill();
 for(let i=0;i<4;i++)limb(-90+i*60,-640+i*20,-110+i*74,-215,i%2?14:-14,12,V2);
 at(-190,-560,1,1,-.18,()=>{rr(-74,-100,140,196,12,C.k);rr(-66,-92,124,180,10,V2)});limb(-130,-700,-190,-500,-40,62,V);
 at(250,-1040,1,1,.08,()=>{rr(-30,-20,60,110,14,C.k);rr(-22,-14,44,98,10,V2);rr(-62,-50,124,44,18,C.k);rr(-54,-44,108,32,14,V);for(const[r,c]of[[74,'#FF7A1A'],[52,'#FFD21F']]){g.fillStyle=c;g.beginPath();g.moveTo(-r*.7,-50);g.quadraticCurveTo(-r,-60-r,S(t*14)*16,-60-r*2.3);g.quadraticCurveTo(r,-60-r,r*.7,-50);g.fill()}});
 at(0,-770,1,1,o.hr||0,()=>{g.fillStyle=C.k;for(let i=-3;i<=3;i++)at(0,-200,1,1,i*.36,()=>{g.fillStyle=C.k;g.beginPath();g.moveTo(-26,-90);g.lineTo(0,-270);g.lineTo(26,-90);g.fill();g.fillStyle=V;g.beginPath();g.moveTo(-15,-90);g.lineTo(0,-244);g.lineTo(15,-90);g.fill()});
  rr(-40,-40,80,90,30,V2);rr(-142,-292,284,284,124,C.k);rr(-132,-282,264,264,116,V);rr(-146,-286,292,54,26,C.k);rr(-138,-279,276,40,20,V2);
  for(const s of[-1,1]){const B=o.big||1;el(s*58,-168,42*B,48*B,C.k);el(s*58,-168,34*B,40*B,'#fff');el(s*58+lk[0]*14,-168+lk[1]*16,15,15,C.k);limb(s*26,-226-(o.brow||0)*12,s*92,-226-(o.brow||0)*12,s*-8,13,V2)}
  const m=o.m||0;el(0,-76,24+m*16,6+m*36,'#0E4A3A')})}
// Horloge vivante : h en heures décimales
function horloge(h,c=C.r,o={}){el(0,0,250,250,C.k);el(0,-6,236,236,c);el(0,-6,194,194,'#fff');for(let i=0;i<12;i++){const a=i*PI/6;el(S(a)*166,-6-Math.cos(a)*166,i%3?8:14,i%3?8:14,C.k)}
 const H=h*PI/6,M=h*2*PI;limb(0,-6,S(H)*94,-6-Math.cos(H)*94,0,26,C.k);limb(0,-6,S(M)*146,-6-Math.cos(M)*146,0,16,c);el(0,-6,20,20,C.k)}
function hotdog(o={}){const t=o.t||0;el(0,150,270,26,'rgba(10,6,30,.3)');rr(-280,-60,560,190,95,C.k);rr(-268,-50,536,168,84,'#D98B3F');rr(-320,-110,640,120,60,C.k);rr(-308,-100,616,98,49,'#D9402F');rr(-280,-10,560,140,70,'#F0AE62');
 g.strokeStyle=C.y;g.lineWidth=24;g.lineCap='round';g.beginPath();for(let i=0;i<=24;i++)g.lineTo(-250+i*21,-64+S(i*1.25)*20);g.stroke();
 for(const s of[-1,1]){el(s*76,28,42,46,C.k);el(s*76,28,34,38,'#fff');el(s*76,36,15,15,C.k);limb(s*34,-22-14,s*116,-22+8,s*-6,13,C.k);for(let i=0;i<3;i++){const u=(t*1.5+i/3)%1;el(s*(104+u*120),50+u*u*260-u*70,15,21,'#7CD0FF')}}g.strokeStyle=C.k;g.lineWidth=13;g.beginPath();g.arc(0,112,30,PI*1.15,PI*1.85);g.stroke()}
// Avion de profil, nez à gauche ; fn dessine dans le grand hublot (rayon 150)
function avion(t,fn){g.fillStyle=C.k;g.beginPath();g.moveTo(560,-120);g.lineTo(760,-480);g.lineTo(880,-480);g.lineTo(800,60);g.fill();g.fillStyle=C.r;g.beginPath();g.moveTo(590,-120);g.lineTo(770,-460);g.lineTo(858,-460);g.lineTo(780,40);g.fill();
 g.fillStyle=C.k;g.beginPath();g.moveTo(-640,40);g.bezierCurveTo(-600,-230,-380,-270,-200,-270);g.lineTo(560,-250);g.quadraticCurveTo(760,-180,830,20);g.quadraticCurveTo(620,260,300,270);g.lineTo(-300,270);g.bezierCurveTo(-520,260,-640,180,-640,40);g.fill();
 g.fillStyle='#fff';g.beginPath();g.moveTo(-620,40);g.bezierCurveTo(-580,-210,-370,-250,-200,-250);g.lineTo(556,-232);g.quadraticCurveTo(740,-164,804,22);g.quadraticCurveTo(606,240,300,250);g.lineTo(-300,250);g.bezierCurveTo(-506,240,-620,170,-620,40);g.fill();
 g.fillStyle='#2F45E6';g.beginPath();g.moveTo(-560,-70);g.quadraticCurveTo(-500,-190,-390,-214);g.lineTo(-390,-70);g.fill();rr(-600,150,1290,34,17,C.r);for(const x of[240,400,560]){rr(x-46,-116,92,130,42,C.k);rr(x-36,-106,72,110,34,'#9BE0FF')}
 el(-60,-10,196,196,C.k);g.save();g.beginPath();g.ellipse(-60,-10,174,174,0,0,7);g.clip();g.fillStyle='#FFE3A6';g.fillRect(-260,-210,400,400);at(-60,-10,1,1,0,fn);g.restore();
 g.fillStyle=C.k;g.beginPath();g.moveTo(180,110);g.lineTo(460,110);g.lineTo(700,430);g.lineTo(540,430);g.fill();g.fillStyle='#C9D0E6';g.beginPath();g.moveTo(210,124);g.lineTo(450,124);g.lineTo(668,414);g.lineTo(552,414);g.fill()}
// Soleil vivant, rayon 260
function soleil(t,o={}){for(let i=0;i<14;i++)at(0,0,1,1,i*PI/7+t*.5,()=>{g.fillStyle=C.o;g.beginPath();g.moveTo(-50,-270);g.lineTo(0,-400-30*S(t*8+i));g.lineTo(50,-270);g.fill()});el(0,0,272,272,C.k);el(0,0,258,258,C.y);const lk=o.look||[0,0];for(const s of[-1,1]){el(s*86,-36,46,54,C.k);el(s*86+lk[0]*12-10,-54,15,17,'#fff');el(s*168,40,34,22,'rgba(255,90,60,.5)')}const m=o.m||0;el(0,66,60+m*14,20+m*44,'#8A2A10');if(m<.15){el(0,48,66,24,C.y)}}

// ---------- ajouts du 02/01/2027 (après-midi) ----------
// Piscine de vacances : ligne d'eau à y
function piscine(t,y){g.fillStyle='#6FD6FF';g.fillRect(-900,-900,2900,3800);at(860,330,.5,.5,0,()=>soleil(t,{m:.2}));for(let i=0;i<3;i++)el(((i*520+t*40)%1700)-250,300+i*110,150,40,'#fff');
 for(const[x,s]of[[90,1],[1000,-1]])at(x,y+20,s,1,0,()=>{limb(0,0,50,-430,-50,60,C.k);limb(0,0,50,-430,-50,42,'#B9773F');for(let i=0;i<6;i++){const a=-2.9+i*.5+.06*S(t*3+i);limb(50,-430,50+Math.cos(a)*250,-430+S(a)*190,40,46,'#138A4C');limb(50,-430,50+Math.cos(a)*240,-430+S(a)*180,40,26,'#1FB866')}});
 g.fillStyle='#FFE3A6';g.fillRect(-900,y-10,2900,80);g.fillStyle='#22B8F0';g.fillRect(-900,y+60,2900,2400);for(let r=0;r<9;r++)for(let i=0;i<9;i++)limb(i*170-160+(r%2)*80+S(t*2+r)*24,y+120+r*110,i*170-80+(r%2)*80+S(t*2+r)*24,y+120+r*110,-16,11,'rgba(255,255,255,.5)')}
// Bouée : back = arrière, puis devant. origine au centre
function bouee(dev){g.lineCap='butt';for(const[w,c]of[[120,C.k],[96,'#FF4FA3']]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.ellipse(0,0,290,92,0,dev?0:PI,dev?PI:2*PI);g.stroke()}g.strokeStyle='#fff';g.lineWidth=96;for(let i=0;i<4;i++){const a=(dev?0:PI)+.35+i*.72;g.beginPath();g.ellipse(0,0,290,92,0,a,a+.26);g.stroke()}g.lineCap='round'}
// Salle de classe : tableau au fond, pupitre à dessiner par-dessus
function classe(t,l='INTERRO'){g.fillStyle='#FFD98A';g.fillRect(-900,-900,2900,3800);rr(70,300,940,560,30,C.k);rr(84,314,912,532,22,'#8A5A34');rr(112,342,856,476,12,'#17694A');tx(l,540,500,150,'#EFFFF6','C');for(let i=0;i<3;i++)rr(210,620+i*56,620-i*130,14,7,'rgba(239,255,246,.55)');sol(1290,'#E0A65A')}
function pupitre(y){rr(60,y,960,70,20,C.k);rr(70,y-10,940,66,18,'#C97B3F');rr(110,y+56,860,900,0,'#A65C2E')}
// Salle des archives du cerveau
function archives(t){g.fillStyle='#3B1F7A';g.fillRect(-900,-900,2900,3800);for(let r=0;r<7;r++)for(let c=0;c<5;c++){const x=-20+c*232,y=250+r*220,o=rnd(r*7+c)>.62?24+10*S(t*9+r+c):0;rr(x,y,212,196,16,C.k);rr(x+6-o*.2,y+6+o*.5,200+o*.4,184,14,['#FF7DB8','#7A3CFF','#FFB13D','#2B4BFF'][(r*3+c)%4]);rr(x+66-o*.1,y+64+o*.5,80,24,12,C.k);rr(x+40,y+112+o*.5,132,40,8,'#fff')}}
// Le « stagiaire » Alixo : téléphone vivant, origine entre les pieds, ~900 px. o={look,m,aL,aR,hr,bob,big,badge,ecran:fn (zone -215..215, -560..-150)}
function stagiaire(o={}){const b=o.bob||0;el(0,8,260,28,'rgba(10,6,30,.3)');for(const s of[-1,1]){limb(s*110,-100+b,s*120,-20,s*8,44,'#4A1FB8');rr(s*126-58,-38,116,46,23,C.k)}
 at(0,-470+b,1,1,o.hr||0,()=>{const aL=o.aL||[-360,60],aR=o.aR||[360,60];limb(-250,0,aL[0],aL[1],-36,46,'#4A1FB8');limb(250,0,aR[0],aR[1],36,46,'#4A1FB8');
 rr(-272,-430,552,832,92,C.k);rr(-280,-442,552,832,92,C.v);rr(-250,-412,492,772,70,'#F4F0FF');
 const lk=o.look||[0,0],B=o.big||1;for(const s of[-1,1]){el(s*86-4,-300,54*B,60*B,C.k);el(s*86-4,-300,44*B,50*B,'#fff');el(s*86-4+lk[0]*18,-300+lk[1]*20,21,21,C.k);el(s*168-4,-232,28,17,'rgba(255,79,163,.45)');limb(s*44-4,-376-(o.brow||0)*12,s*130-4,-380-(o.brow||0)*12,s*-9,14,C.k)}
 const m=o.m||0;if(m<.1){g.strokeStyle=C.k;g.lineWidth=13;g.lineCap='round';g.beginPath();g.arc(-4,-250,38,.4,PI-.4);g.stroke()}else el(-4,-214,28+m*16,8+m*28,'#5A1230');
 g.save();g.beginPath();g.roundRect(-228,-160,448,490,34);g.clip();rr(-228,-160,448,490,34,'#fff');if(o.ecran)o.ecran();g.restore();
 for(const a of[aL,aR])el(a[0],a[1],38,38,'#fff');
 if(o.badge)at(150,-430,1,1,.12,()=>{rr(-142,-48,300,96,18,C.k);rr(-150,-56,300,96,18,C.y);tx(o.badge,0,-6,42,C.k)})})}
// Signature Alixo discrète, à poser sur la dernière image du gag (remplace la carte noire `fin`)
function signature(t,a,y=1400){const q=slam(t,a,.12);if(!q)return;at(470,y,q,q,-.02,()=>{rr(-322,-72,660,150,75,C.k);rr(-330,-82,660,150,75,'#fff');const l=I.logo,h=92;g.drawImage(l,-290,-52,h*l.width/l.height,h);tx('alixoapp.com',52,-4,62,'#4A1FB8')})}

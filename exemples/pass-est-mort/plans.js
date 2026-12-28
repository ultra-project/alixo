// « Le PASS est mort » : instants des mots clés (secondes), w(phrase, fraction)
const w=(n,f)=>L(Q[n-1][0],Q[n-1][1],f);
const T={pass:.95,parc:1.2,arr:1.72,mort:2.55,las:2.96,morte:3.92,ent:4.75,deux:5.25,fac:6.1,tape:7.55,lic:8.09,port:8.81,san:9.35,pie:10.0,piege:10.62,mat:11.2,bio:13.28,dro:13.62,psy:13.96,rate:14.5,la:15.72,cont:15.95,donc:16.85,nimp:17.13,fre:17.82,voe:18.45,dix:19.25,env:20.28,pote:20.72,cher:21.02,p2:21.69,fin:22.2};
const END=T.fin+1.25;
const robe=(c,c2,fn)=>{const a=K.red,b=K.red2;K.red=c;K.red2=c2;fn();K.red=a;K.red2=b};
function tel1(t,s,o={}){telephone(()=>{g.fillStyle='#F4F5FF';g.fillRect(-400,-700,800,1400);rr(-304,-574,608,150,0,C.b);tx('Parcoursup',0,-480,62,'#fff');at(0,-330,1,1,0,()=>recherche(s,t,o));
 for(let i=0;i<4;i++){rr(-262,-210+i*180,524,150,24,'#fff');rr(-234,-180+i*180,90,90,20,['#C9D2FF','#FFE3A6','#FFC6C6','#C8F0DA'][i]);rr(-120,-172+i*180,300-i*30,24,12,'#C9CCE3');rr(-120,-130+i*180,220,18,9,'#E1E3F2')}
 if(o.vide){rr(-304,-240,608,900,0,'#F4F5FF');tx('0 résultat',0,60,92,C.r);tx('(repose en paix)',0,160,62,'#8E93B8','C')}})}
function balance(){limb(0,-90,0,80,0,16,C.k);limb(-90,-70,90,-70,0,14,C.k);for(const s of[-1,1]){limb(s*88,-68,s*88,0,0,6,C.k);g.fillStyle=C.y;g.beginPath();g.arc(s*88,0,42,0,PI);g.fill()}rr(-60,72,120,20,10,C.k)}
function feuille(){g.fillStyle=C.g;g.beginPath();g.moveTo(-80,80);g.bezierCurveTo(-120,-60,0,-130,110,-100);g.bezierCurveTo(120,10,50,110,-80,80);g.fill();limb(-90,95,70,-60,-10,12,'#0B7A42')}
function cerveau(){for(const[a,b,r]of[[-50,-30,56],[0,-60,56],[50,-30,56],[-60,25,50],[60,25,50],[0,20,64]])el(a,b,r,r,C.p);g.strokeStyle='#C92A78';g.lineWidth=9;g.lineCap='round';for(const[x,y,k]of[[-45,-30,1],[40,-40,-1],[-20,25,-1],[45,25,1]]){g.beginPath();g.arc(x,y,24,k>0?0:PI,k>0?PI:2*PI);g.stroke()}}
const CARTES=[['BIO',C.g,feuille],['DROIT',C.b,balance],['PSYCHO',C.o,cerveau]];
function carte(i,x,y,s,r=0){const[n,c,f]=CARTES[i];at(x,y,s,s,r,()=>{rr(-158,-208,332,444,34,C.k);rr(-170,-222,340,444,34,c);rr(-134,-186,268,250,26,'#fff');at(0,-60,1,1,0,f);tx(n,0,142,n.length>5?70:88,'#fff')})}
function piege(o){ // o: ouverture 1 -> 0
 for(const s of[-1,1])at(0,0,s,1,0,()=>{at(0,0,1,1,L(-1.18,0,o),()=>{g.strokeStyle=C.k;g.lineWidth=54;g.lineCap='round';g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(230,-10,330,-60);g.stroke();g.strokeStyle='#A9B0C9';g.lineWidth=34;g.stroke();for(let i=0;i<5;i++){const x=90+i*56,y=-6-i*i*3;g.fillStyle='#E9EEF8';g.strokeStyle=C.k;g.lineWidth=8;g.beginPath();g.moveTo(x-26,y-12);g.lineTo(x,y-92);g.lineTo(x+26,y-12);g.fill();g.stroke()}})});rr(-90,-22,180,60,22,C.k);el(0,4,22,22,C.r)}
function portail(t,o){at(540,900,1,1,0,()=>{el(0,560,470,60,'rgba(17,13,34,.35)');rr(-400,-620,800,1180,380,C.k);rr(-370,-590,740,1150,350,'#FFF6B0');g.save();g.beginPath();g.roundRect(-370,-590,740,1150,350);g.clip();g.fillStyle='#FFE46B';for(let i=0;i<12;i++){const a=i/12*2*PI+t*.8;g.beginPath();g.moveTo(0,0);g.lineTo(S(a)*1200,Math.cos(a)*1200);g.lineTo(S(a+.26)*1200,Math.cos(a+.26)*1200);g.fill()}
 rr(-60,-190,120,360,20,C.r);rr(-180,-70,360,120,20,C.r);
 for(const s of[-1,1])at(s*370,0,s*(1-.86*o),1,0,()=>{rr(-370,-620,370,1200,0,'#3D5BFF');rr(-330,-440,290,400,24,'#2B45D9');rr(-330,20,290,460,24,'#2B45D9');el(-330,0,26,26,C.y)});g.restore()})}
function cal(t){const jours=['28','4','9','13','16','17','18'],u=cl((t-T.voe)/(T.dix-T.voe)),i=Math.min(6,Math.floor(u*7));at(540,800,1,1,.02*S(t*20)*(1-u),()=>{rr(-330,-380,700,820,40,C.k);rr(-350,-400,700,820,40,'#fff');g.save();g.beginPath();g.roundRect(-350,-400,700,820,40);g.clip();rr(-350,-400,700,200,0,C.r);g.restore();tx(i?'JANVIER':'DÉCEMBRE',0,-300,104,'#fff');tx(jours[i],0,100,i==6?430:380,i==6?C.r:C.k);for(const s of[-1,1])rr(s*200-18,-450,36,110,18,C.k)});
 for(let k=0;k<=i&&k<6;k++){const p=(t-T.voe-(k+1)*(T.dix-T.voe)/7)/.55;if(p>0&&p<1)at(540+(k%2?1:-1)*900*p,800-300*S(p*PI)+500*p*p,1,1,(k%2?1:-1)*p*2.4,()=>{rr(-330,-200,660,560,20,'#fff');tx(jours[k],0,80,380,C.k)})}}
const P=[
[0,t=>{const s='PASS'.slice(0,Math.max(1,1+Math.floor(cl((t-.1)/(T.pass-.05))*3.99)));const z=1.12+.1*pr(t,0,T.arr);cam(z,-.03+.02*S(t*3),0,()=>{rays(C.v,'#6427E6',t);at(800,1230+S(t*6)*8,1.15,1.15,.2,()=>faucheuse({look:[-1,.2],m:.3+.4*Math.abs(S(t*15)),hr:.08*S(t*8),faux:1,aR:[215,-300],fr:.15}));at(430,960,1,1,-.04+.03*S(t*7),()=>tel1(t,s,{z:88}));
  at(L(720,540,eo(pr(t,.05,.4)))+S(t*34)*14,1180+Math.abs(S(t*17))*46,1,1,-.25,()=>{rr(-60,-300,120,900,60,K.skin2);rr(-54,-306,112,900,56,K.skin);rr(-30,-290,62,70,28,'#FFD9C2')})});
  tag('LE PASS EST MORT',540,420,100,C.r,C.w,-.04,1+.03*S(t*12))}],
[T.arr,t=>{const p=t-T.arr;cam(1.1+.35*eo(pr(t,T.arr,.5)),.03,sk(t,T.arr,50,.4),()=>{rays(C.r,'#D90F2B',t*2);at(540,1230,1.9,1.9,0,()=>eleve({mouth:'o',mo:.9,big:1.35,pup:11,brow:1.5,sad:.8,look:[0,.2],hr:.04*S(t*40)*(1-cl(p*2)),hair:-14}))});GS('ARRÊTE.',t,T.arr,540,1290,210,C.w,{r:-.05,fit:880})}],
[T.mort-.16,t=>{const a=T.mort,q=ei(pr(t,a-.16,.16));cam(1.12,0,sk(t,a,70,.5),()=>{cimetiere(t);poussiere(t,a,540,1330,16);at(540,L(-300,1330,q),1.45*(1+.12*Math.exp(-(t-a)*9)*(t>a)),1.45*(1-.12*Math.exp(-(t-a)*9)*(t>a)),0,()=>tombe('PASS','2020 – 2026'))});if(t>a&&t<a+.22){g.fillStyle='rgba(255,255,255,'+(.8*(1-(t-a)/.22))+')';g.fillRect(0,0,W,H)}
  if(t>a)eclair(190,900,1.1,cl(1-(t-a)/.5));GS('MORT',t,a,540,440,260,C.r,{k:C.w,r:-.05})}],
[T.las,t=>{const a=T.morte,q=ei(pr(t,a-.16,.16));const x=t<a-.16?0:0;cam(1.02+.05*pr(t,T.las,1.2),0,sk(t,a,56,.45),()=>{cimetiere(t);at(300,1330,1.02,1.02,-.03,()=>tombe('PASS','2020 – 2026'));poussiere(t,a,780,1330,12);if(t>a-.16)at(780,L(-300,1330,q),1.02,1.02,.03,()=>tombe('L.AS','2020 – 2026',{c:'#C3B4D9'}));
  at(540,L(2300,1660,eo(pr(t,T.las,.3))),.7,.7,0,()=>faucheuse({look:[t<a?0:.9,-.6],hr:t<a?-.1:.12,m:.2*env(t),aR:t<a?[200,-250]:[250,-560],bob:-10*Math.abs(S(t*9)),eye:t<a?1:1.1}))});
  if(t<a-.05)tag('ET LA L.AS ?',540,430,110,C.y,C.k,-.04,slam(t,T.las));GS('MORTE',t,a,540,440,240,C.r,{k:C.w,r:.05})}],
[T.ent,t=>{const p=t-T.ent,j=S(p*15);cam(1.03,0,0,()=>{cimetiere(t);at(210,1290,.8,.8,-.04+j*.05,()=>tombe('PASS','2020 – 2026'));at(870,1290,.8,.8,.04+j*.05,()=>tombe('L.AS','2020 – 2026',{c:'#C3B4D9'}));
  at(540,1540-Math.abs(S(p*15))*70,1.22,1.22,j*.13,()=>faucheuse({m:.35+.4*Math.abs(S(p*15)),aL:[-250,-470-j*150],aR:[250,-470+j*150],look:[j*.6,0],hr:-j*.14}));
  for(let i=0;i<10;i++){const u=(p*1.3+i/10)%1;at(rnd(i)*1000+40+S(u*9+i)*40,1500-u*1100,1,1,S(t*4+i)*.4,()=>{g.globalAlpha=1-u;tx('♪',0,0,90,[C.y,C.p,'#7CE0FF'][i%3],'sans-serif');g.globalAlpha=1})}});
  GS('TOUTES LES DEUX',t,T.deux,540,430,120,C.y,{r:-.03,fit:860})}],
[T.fac,t=>{const q=eo(pr(t,T.fac,.25));rays(C.b,'#1C34D6',t);cam(1+.08*(t-T.fac),0,0,()=>{at(540,L(2300,1590,q),1.7,1.7,.03*S(t*8),()=>robe('#FFFFFF','#DDE3F4',()=>{eleve({mouth:'parle',m:env(t),brow:.6+env(t)*.5,hr:.06*S(t*5),look:[S(t*2)*.4,0],hair:S(t*9)*4});g.strokeStyle=C.k;g.lineWidth=14;g.beginPath();g.moveTo(-90,-215);g.quadraticCurveTo(-90,-20,0,-10);g.quadraticCurveTo(90,-20,90,-215);g.stroke();el(0,8,32,32,C.k);el(0,8,18,18,'#C9D0E6')}))});tag('POUR FAIRE MÉDECINE',520,440,82,C.y,C.k,-.03,slam(t,T.fac+.08))}],
[T.tape,t=>{const s='licence portail santé',n=Math.floor(s.length*cl((t-T.tape-.05)/(T.san-T.tape-.1)));const z=1.35;cam(1+.1*pr(t,T.tape,1.6),0,0,()=>{rays('#0DBFA5','#0AA892',t);at(540,1490,z,z,.015*S(t*5),()=>telephone(()=>{g.fillStyle='#F4F5FF';g.fillRect(-400,-700,800,1400);rr(-304,-574,608,150,0,C.b);tx('Parcoursup',0,-480,62,'#fff');recherche2(s.slice(0,n),t)}))});
  [['LICENCE',T.lic,C.w,400],['PORTAIL',T.port,C.y,0],['SANTÉ',T.san,C.w,0]].forEach(([m,a,c],i)=>GS(m,t,a,540,330+i*0+[80,250,420][i]-0,170,c,{r:[-.03,.02,-.02][i]}))}],
[T.san,t=>{const a=T.san;cam(1+.5*ei(pr(t,a,.9)),0,0,()=>{rays('#0DBFA5','#0AA892',t);portail(t,eio(pr(t,a+.04,.3)))});confettis(t,a+.12,36);GS('SANTÉ',t,a,540,440,230,C.w,{r:-.03})}],
[T.pie,t=>{const c=T.piege,o=t<c?1:1-spr(t,c,5,12);cam(1.02+.12*pr(t,T.pie,1),0,sk(t,c,60,.45),()=>{rays(C.o,'#F05E00',t);at(540,1130,1.45,1.45,0,()=>piege(cl(o,-.1,1.1)));const x=540,y=t<c?L(500,900,ei(pr(t,T.pie,c-T.pie))):900-280*S(pr(t,c,.5)*PI*.5);at(x,t<c?870+S(t*10)*10:y-60,1,1,t<c?.05*S(t*9):S(t*30)*.1,()=>{rr(-190,-62,380,136,30,C.k);rr(-200,-74,400,136,30,'#0DBFA5');tx('TON VŒU',0,-2,66,'#fff')})});if(t<c)tag('ATTENTION',540,440,130,C.w,C.r,.03*S(t*30),1);GS('PIÈGE !',t,c,540,440,230,C.r,{k:C.w,r:-.05})}],
[T.mat,t=>{const a=T.mat;rays('#FFB800',C.y,t*.7);cam(1,0,0,()=>{const c=[T.bio,T.dro,T.psy];
  at(540,L(1900,1500,eo(pr(t,a,.25))),1.12,1.12,0,()=>eleve({look:[t<T.bio?0:t<T.dro?-1:t<T.psy?0:1,-.9],mouth:'o',mo:.55+.3*env(t),brow:1,hr:.05*S(t*6),big:1.12}));
  c.forEach((k,i)=>{if(t<k)return;const q=spr(t,k,3,8);carte(i,[220,540,860][i],[850,760,850][i]+S(t*6+i)*10,q*.94,[-.09,0,.09][i])});
  if(t<T.bio)for(let i=0;i<3;i++){const q=spr(t,a+.12+i*.08,3,9);at([220,540,860][i],[850,760,850][i]+S(t*9+i)*12,q*.94,q*.94,[-.09,0,.09][i],()=>{rr(-158,-208,332,444,34,C.k);rr(-170,-222,340,444,34,C.v);tx('?',0,10,250,'#fff')})}});
  GS('+ UNE 2e MATIÈRE',t,a+.02,540,440,130,C.w,{r:-.03,fit:880})}],
[T.rate,t=>{const c=T.rate+(T.la-T.rate)*.62,v=Math.max(0,t-c),y=1010+Math.max(0,v)**2*5200;cam(1,0,sk(t,c,26,.3),()=>{g.translate(0,130);g.fillStyle='#8FD3FF';g.fillRect(-900,-1100,2900,3800);for(let i=0;i<5;i++)el(((i*300+t*50)%1500)-200,300+rnd(i)*500,150,44,'#fff');
  for(let i=0;i<14;i++)if(v>0)rr(rnd(i)*1080,((rnd(i+20)*2200-v*5200)%2200+2200)%2200,10,220,5,'rgba(255,255,255,.7)');
  rr(-200,1130+v*0,520,1100,0,'#5E6480');rr(760,1130,520,1100,0,'#5E6480');for(const s of[-1,1])at(540+s*222,1130,1,1,s*1.45*eo(pr(t,c,.14)),()=>rr(s>0?-222:0,0,222,34,8,C.r));
  at(540,y-20,1,1,v*2.2,()=>robe('#fff','#DDE3F4',()=>eleve({mouth:v?'o':'smile',mo:1.4,big:v?1.4:1,pup:v?9:20,brow:v?1.6:.6,hair:v?-40:S(t*8)*3,look:[0,v?.9:0],bas:200})));
  at(200,1270,1,1,0,()=>{rr(-150,-60,340,130,20,'#fff');tx('MÉDECINE',20,8,50,C.r)})});
  tag('SI TU RATES MÉDECINE',520,430,78,C.w,C.k,-.03,slam(t,T.rate+.03))}],
[T.la-.1,t=>{const a=T.la,q=ei(pr(t,a-.1,.12)),b=t>a?Math.exp(-(t-a)*6)*Math.cos((t-a)*26):0;cam(1.03+.05*(t-a),0,sk(t,a,54,.4),()=>{rays(C.b,'#1C34D6',t*.7);
  el(540,1420,470,120,'rgba(17,13,34,.35)');at(540,1330,1+.12*b,1-.3*b,0,()=>{rr(-430,-120,880,260,110,C.k);rr(-440,-134,880,260,110,C.p);tx('DROIT',0,4,150,'#fff')});
  at(540,L(-500,1230,q)-(t>a?Math.abs(S((t-a)*7))*90*Math.exp(-(t-a)*2.4):0),1.2,1.2*(1-.12*b),0,()=>robe('#2A2150','#1A1438',()=>{eleve({mouth:t<a+.35?'w':'parle',m:env(t),mw:t*30,big:1.15,brow:.9,hr:.05*S(t*9),look:[S(t*5)*.6,0],bas:200});rr(-46,-226,92,170,16,'#fff')}));
  if(t>a+.12)tag('DROIT',540,1400,120,C.p,C.w,-.03,slam(t,a+.12));
  if(t>a+.25)for(let i=0;i<4;i++)at(540+Math.cos(t*6+i*PI/2)*230,720+S(t*6+i*PI/2)*46,1,1,t*4,()=>{g.fillStyle=C.y;g.beginPath();for(let k=0;k<10;k++){const r=k%2?18:42;g.lineTo(S(k*PI/5)*r,-Math.cos(k*PI/5)*r)}g.fill()})});
  if(t<T.cont)GS("C'EST LÀ",t,a,540,440,210,C.y,{r:-.04,fit:860});else GS('QUE TU CONTINUES',t,T.cont,540,440,130,C.w,{r:-.03,fit:880})}],
[T.donc,t=>{const n=T.nimp,s=t<T.fre;cam(1+.1*pr(t,T.donc,1.6),0,t>n?[S(t*70)*12,S(t*83)*9]:0,()=>{rays(C.r,'#D90F2B',t*1.8);const k=t>n?S(t*34)*60:S(t*9)*14;
  at(290+k*.5,1600,1.15,1.15,.1,()=>faucheuse({m:env(t)*1.1,look:[1,-.1],aR:[330+k,-330],aL:[-160,-190],hr:.12+env(t)*.08,eye:1.15}));
  at(760+k,1440,1,1,k*.0035,()=>eleve({mouth:'w',mw:t*40,big:1.45,pup:8,brow:1.5,sad:1.2,look:[-1,-.2],hair:-k*.5,hr:-k*.004}));at(665+k,1290,1,1,0,()=>{el(0,0,46,46,'#F3F1FA');for(let i=0;i<3;i++)rr(-40+i*22,-6,16,50,8,'#F3F1FA')})});
  if(t<n)GS('DONC…',t,T.donc,540,440,190,C.w,{r:-.04});else if(s){GS('PRENDS PAS',t,n,540,400,130,C.w,{r:-.03,fit:820});GS("N'IMPORTE QUOI",t,n+.22,540,550,140,C.y,{r:.02,fit:880})}else GS('FRÉROT !',t,T.fre,540,440,220,C.y,{r:-.05,fit:880})}],
[T.voe,t=>{cam(1+.06*(t-T.voe),0,sk(t,T.dix,50,.4),()=>{rays(C.g,'#0DA557',t);cal(t)});if(t>T.dix)at(890,1170,.62*slam(t,T.dix+.12),.62*slam(t,T.dix+.12),.12,()=>{el(0,0,150,150,'#fff');el(0,0,134,134,C.r);tx('GO',0,6,130,'#fff')});tag('OUVERTURE DES VŒUX',510,1370,76,C.w,C.k,-.03,slam(t,T.voe+.05))}],
[T.env,t=>{const p=t-T.env;rays(C.p,'#F02D88',t);const q=eo(pr(t,T.env,.2)),f=ei(pr(t,T.env+.38,.4));
  at(250,L(2300,1470,q),1.15,1.15,0,()=>eleve({look:[1,-.5],mouth:'smile',brow:.7,hr:.08}));const x=L(700,930,f),y=L(1250,560,f)-260*S(f*PI);at(x,y,1-.35*f,1-.35*f,-.2+f*1.2,()=>{g.fillStyle=C.k;g.beginPath();g.moveTo(-190,-20);g.lineTo(210,-180);g.lineTo(70,190);g.lineTo(-10,60);g.fill();g.fillStyle='#fff';g.beginPath();g.moveTo(-165,-22);g.lineTo(188,-162);g.lineTo(64,160);g.lineTo(0,44);g.fill();limb(0,44,170,-150,0,8,'#B9C2E6')});
  GS('ENVOIE ÇA',t,T.env,540,440,180,C.w,{r:-.04,fit:860});if(t>T.pote-.02)tag('À TON POTE',620,1240,110,C.y,C.k,.04,slam(t,T.pote-.02))}],
[T.cher,t=>{const u=pr(t,T.cher,T.fin-T.cher),q=eo(pr(t,T.cher+.12,.4));cam(1.02+.12*u,0,0,()=>{g.fillStyle='#322A66';g.fillRect(-900,-900,2900,3800);for(let i=0;i<9;i++)rr(-600+i*260,-600,8,2600,0,'rgba(255,255,255,.05)');el(700,1050,520,520,'rgba(124,196,255,.16)');
  at(L(1500,800,q),1500,1.15,1.15,L(.2,-.1,q),()=>faucheuse({m:.3+.5*Math.abs(S(t*22)),look:[-1,.3],aL:[-250,-420],aR:[190,-200],hr:-.1+.05*S(t*22),faux:1,fr:.1}));
  at(330,1420,1.25,1.25,0,()=>eleve({look:[.2,1],lid:.45,mouth:'smile',hr:.05,brow:.2}));at(420,1480,.52,.52,.06+.02*S(t*4),()=>tel1(t,'PASS',{z:110,vide:t>T.p2-.05}))});
  GS('IL CHERCHE ENCORE',t,T.cher,540,410,120,C.w,{r:-.02,fit:860});GS('« PASS »',t,T.p2-.1,540,570,190,C.r,{k:C.w,r:-.04})}],
[T.fin,t=>fin(t,T.fin+.02)]];
function recherche2(s,t){rr(-280,-400,560,250,40,C.k);rr(-268,-388,536,226,34,'#fff');const l=[s.slice(0,16),s.slice(16)];tx(l[0],-240,-322,62,C.k,'A','left');if(l[1])tx(l[1],-240,-232,62,C.k,'A','left');g.font='62px A';const k=l[1]?1:0;if(t%.5<.3)rr(-234+g.measureText(l[k]).width,-352+k*90,7,60,3,C.b);for(let i=0;i<4;i++){rr(-262,-110+i*180,524,150,24,'#fff');rr(-234,-80+i*180,90,90,20,'#C8F0DA');rr(-120,-72+i*180,280,24,12,'#C9CCE3');rr(-120,-30+i*180,200,18,9,'#E1E3F2')}}
const CAP=[];

(()=>{
"use strict";
const cv=document.querySelector('canvas'),wrap=document.getElementById('stage');
let ctx=cv.getContext('2d',{alpha:false});
const TAU=Math.PI*2,pi=Math.PI,{sin,cos,abs,sqrt,hypot,min,max,pow,floor,round}=Math;
const clamp=(v,l=0,h=1)=>min(h,max(l,v)),mix=(x,y,t)=>x+(y-x)*t,ease=t=>(t=clamp(t),t*t*(3-2*t)),smo=(a,b,x)=>ease((x-a)/(b-a)),mod=(a,b)=>(a%b+b)%b;
const W=1600,H=900,CX=800,CY=420,ink='#382136',gold='#ffcc66',cream='#fff3d3',cyan='#8df7ef',rose='#ff8e94',dark='#111932';
const sans='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",system-ui,sans-serif',song='"STZhongsong","Songti SC","SimSun","Microsoft YaHei",serif',latin='"Georgia","Book Antiqua",serif';
const pad=i=>String(i).padStart(2,'0'),fmt=n=>Math.round(n).toLocaleString('en-US'),dist=(p,q)=>hypot(p.x-q.x,p.y-q.y);
const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),rand=rng(67504);
let assets={},mode="loading",clock=0,dt=0,buttons=[],hover={x:-400,y:-400},control="mouse",keys={},touchID=null,lastInput=null,portrait=false;
let screenAge=0,flash=0,fx=[],banner=null,roundRect=true,shake=0,menuTime=0,infoBack="home",message="",messageUntil=0;
let data={open:1,stars:[0,0,0,0,0],best:[0,0,0,0,0],audio:true,easy:false,letters:[false,false,false,false,false]},persist=true;
try{
const o=JSON.parse(localStorage.getItem('PV2_sugarorbit_1')||'null');
if(o&&Array.isArray(o.stars)&&o.stars.length===5&&Array.isArray(o.best))data={...data,...o};
}catch(e){persist=false}
function save(){try{localStorage.setItem('PV2_sugarorbit_1',JSON.stringify(data))}catch(e){persist=false}}
if(!Array.isArray(data.letters)||data.letters.length!==5)data.letters=[false,false,false,false,false];
function fit(){
 portrait=innerHeight>innerWidth;
 const w=portrait?min(innerHeight,innerWidth*16/9):min(innerWidth,innerHeight*16/9);
 const d=Math.max(.65,Math.min(1.5,w*devicePixelRatio/1600));
 const pixels=round(d*100)*16;
 if(cv.width!==pixels){cv.width=pixels;cv.height=pixels*9/16}
}
addEventListener('resize',fit);fit();
function point(e){
 let r=cv.getBoundingClientRect();
 return portrait?{x:(e.clientY-r.top)*W/r.height,y:(r.right-e.clientX)*H/r.width}:{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}
}
const track=new Audio(MUSIC);
track.preload='auto';track.volume=0;
let ac=null,mixBus=null,songBus=null,musicReady=false,drift=0,fadeJob=0,transport=0,waiting=false,tail=false;
const loudness=()=>data.audio?.68:0;
function soundOn(){
 try{
   if(!ac){
      ac=new (window.AudioContext||window.webkitAudioContext)();
      mixBus=ac.createGain();mixBus.gain.value=data.audio?.39:0;mixBus.connect(ac.destination);
      // Local files can be opaque origins. Keep direct audio playback on file://.
      if(location.protocol!=='file:')try{
        const input=ac.createMediaElementSource(track),bus=ac.createGain();
        bus.gain.value=0;input.connect(bus);bus.connect(ac.destination);songBus=bus;track.volume=1
      }catch(e){songBus=null}
   }
   if(ac.state==='suspended')ac.resume().catch(()=>{})
 }catch(e){}
}
function glide(param,value,seconds){
 const t=ac.currentTime;
 if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(t);
 else{const now=param.value;param.cancelScheduledValues(t);param.setValueAtTime(now,t)}
 param.linearRampToValueAtTime(value,t+max(.002,seconds))
}
function fadeTo(value,seconds){
 clearInterval(fadeJob);
 if(songBus){glide(songBus.gain,value,seconds);return}
 const t=performance.now(),vol=track.volume;
 fadeJob=setInterval(()=>{
   const u=clamp((performance.now()-t)/max(1,1000*seconds));
   track.volume=clamp(mix(vol,value,ease(u)));
   if(u>=1)clearInterval(fadeJob)
 },12)
}
function ding(f=660,d=.25,v=.14,delay=0,wave='sine',end=null){
 if(!ac||!mixBus||!data.audio)return;
 const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();
 o.type=wave;o.frequency.setValueAtTime(f,t);if(end)o.frequency.exponentialRampToValueAtTime(end,t+d);
 g.gain.setValueAtTime(.000001,t);g.gain.exponentialRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(.00001,t+d);
 o.connect(g);g.connect(mixBus);o.start(t);o.stop(t+d+.01)
}
function arpeggio(last=false){(last?[523,659,784,1046,1318,1568]:[659,988,1318]).forEach((n,i)=>ding(n,.69,.095,i*(last?.121:.077)))}
// Accelerating the game clock must never restart a cue from an old page.
function playMusic(t,seconds=t<.05?.68:1.02){
 const id=++transport;
 waiting=true;musicReady=false;tail=false;
 const start=()=>{
   if(id!==transport)return;
   try{
     if(songBus){songBus.gain.cancelScheduledValues(ac.currentTime);songBus.gain.setValueAtTime(0,ac.currentTime)}
     else track.volume=0;
     track.currentTime=t;
     Promise.resolve(track.play()).then(()=>{
        if(id!==transport)return;
        waiting=false;musicReady=true;fadeTo(loudness(),seconds)
     },()=>{if(id===transport){waiting=false;notice('暂时无法播放音乐，轻点右上角音符重试')}})
   }catch(e){waiting=false}
 };
 if(!track.paused&&!track.ended){fadeTo(0,.115);setTimeout(start,125)}
 else start()
}
function restMusic(seconds=.48){
 const id=++transport;
 waiting=false;
 fadeTo(0,seconds);
 setTimeout(()=>{if(id===transport){track.pause();musicReady=false}},seconds*1000+8)
}
function mute(){
 data.audio=!data.audio;save();soundOn();
 if(mixBus)glide(mixBus.gain,data.audio?.39:0,.1);
 if(!data.audio){fadeTo(0,.14);return}
 if(['play','won'].includes(mode)){
   if(track.paused&&tm<244.85)playMusic(tm,.35);
   else if(!tail)fadeTo(loudness(),.32)
 }
 ding(880,.29,.064)
}

// Interface choreography. The system's reduced-motion setting disables
// decorative travel while keeping timing markers and contact cues visible.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const tweenValues=new Map(),pulses={},trails=[];
let scoreValue=0,flipTime=-20,flipDir=1,transition=null,hitIndex=-1;
const soft=()=>reduced.matches;
const pulse=(key)=>pulses[key]=clock;
function bump(key,d=.4){if(soft())return 0;let k=(clock-(pulses[key]??-100))/d;return k<0||k>=1?0:sin(k*pi)*pow(1-k,1.45)*2.1}
function ramp(delay=.0,length=.45){return soft()?1:clamp((screenAge-delay)/length)}
function settle(u){u=clamp(u);return 1-(1-u)**3*cos(5.45*u)}
function tween(key,target,rate=14){
 let k=mode+key,prev=tweenValues.get(k)??0;
 let val=soft()?target:mix(prev,target,1-Math.exp(-min(.07,dt)*rate));
 tweenValues.set(k,val);return val
}
function tickUI(d){
 scoreValue=mix(scoreValue,run,1-Math.exp(-d*16));
 if(soft()||abs(scoreValue-run)<.55)scoreValue=run;
 for(let p of trails)p.age+=d;
 while(trails.length&&trails[0].age>1)trails.shift()
}
function arrive(x,y,u=.0,span=.44,travel=32,scale=.12){
 const k=ramp(u,span),s=settle(k);
 ctx.save();ctx.globalAlpha*=smo(0,.42,k);
 ctx.translate(x,y+travel*(1-s));ctx.scale(1-scale*(1-s),1-scale*(1-s));ctx.translate(-x,-y)
}
function glimmer(x,y,w,h,phase,intensity=.38){
 if(soft()||phase<0||phase>1)return;
 const p=mix(x-w*.78,x+w*.78,phase);
 ctx.save();ctx.globalAlpha*=intensity;
 rect(x-w*.5,y-h*.5,w,h,h*.5,null);ctx.clip();
 const sh=gradient(p-52,y+20,p+50,y-20,['#fff9df00','#fffadc5c','#fffdf2ed','#ffffff00']);
 ctx.fillStyle=sh;ctx.fillRect(x-w*.5,y-h*.5,w,h);ctx.restore()
}
function ribbon(x,y,w,h,title,subtitle='',a=1,teal=false){
 if(a<.003)return;
 ctx.save();ctx.globalAlpha*=clamp(a);ctx.translate(x,y);
 const angle=.018*sin(clock*2.35),d=soft()?0:angle;
 for(let i of [-1,1]){
   ctx.save();ctx.scale(i,1);ctx.translate(w/2-20,4);ctx.rotate(.08+d*i);
   ctx.beginPath();ctx.moveTo(0,-h*.34);ctx.lineTo(67,-h*.35+6);ctx.lineTo(48,6);ctx.lineTo(67,h*.35+6);ctx.lineTo(8,h*.37+9);ctx.closePath();
   ctx.fillStyle=teal?'#226571':'#812a4a';ctx.fill();ctx.lineWidth=1.65;ctx.strokeStyle='#ffda94';ctx.stroke();ctx.restore()
 }
 ctx.shadowColor='#110a25a8';ctx.shadowBlur=13;ctx.shadowOffsetY=6;
 rect(-w/2,-h/2,w,h,16,gradient(0,-h/2,0,h/2,teal?['#255166','#16314b']:['#503153','#221f45']),'#ffd689',2.7);
 ctx.shadowBlur=ctx.shadowOffsetY=0;
 rect(6-w/2,6-h/2,w-12,h-12,11,null,'#ffdf9182',1.1);
 for(let i of [-1,1]){
   star(i*(w/2-29),0,11,teal?cyan:gold,0);
   disk(i*(w/2-29),-17,1.65,cream);disk(i*(w/2-29),17,1.65,cream)
 }
 text(title,0,subtitle?-19:1,subtitle?31:24,subtitle?gold:cream,700,'center',subtitle?song:sans);
 if(subtitle)text(subtitle,0,19,21,cream,500);
 ctx.restore()
}
function navigate(next){
 const old=mode;
 if(old!=='loading'&&old!==next&&!soft()&&!['pause','lost'].includes(next)&&!(old==='pause'&&next==='play')){
   const buffer=document.createElement('canvas');
   buffer.width=min(1456,cv.width);buffer.height=round(buffer.width*9/16);
   buffer.getContext('2d').drawImage(cv,0,0,buffer.width,buffer.height);
   transition={old:buffer,start:clock,len:next==='play'?.50:.31,launch:next==='play'||next==='won'}
 }else transition=null;
 tweenValues.clear();messageUntil=0;
 if(next==='mail'){flipTime=clock;flipDir=1}
}
function reveal(){
 if(!transition)return;
 let f=clamp((clock-transition.start)/transition.len);
 if(f>=1||soft()){transition=null;return}
 const k=ease(f),r=mix(-20,1050,k);
 ctx.save();
 if(transition.launch){
   ctx.beginPath();ctx.rect(-2,-2,1604,904);ctx.moveTo(CX+max(0,r),CY);ctx.arc(CX,CY,max(0,r),0,TAU);
   ctx.clip('evenodd');ctx.globalAlpha=1-smo(.51,1,f);ctx.drawImage(transition.old,-12*k,-7*k,W+24*k,H+14*k);
   ctx.restore();ctx.save();
   ctx.globalAlpha=sin(f*pi);
   if(r>10){
      ctx.shadowBlur=19;ctx.shadowColor='#ffdf7a';halo(CX,CY,r,gold,0,6);ctx.shadowBlur=0;
      halo(CX,CY,r-8,cream,0,2);
      for(let i=0;i<21;i++){let a=i*TAU/21+k*.75;star(CX+cos(a)*r,CY+sin(a)*r,5+i%3*6,cream,a)}
   }
 }else{
    ctx.globalAlpha=1-smo(0,.90,f);ctx.drawImage(transition.old,0,-15*k,W,H)
 }
 ctx.restore()
}
function sendToHud(e,p,key){
 pulse(key);
 if(soft())return;
 let n=e.kind==='gate'?2:1;
 for(let i=0;i<n;i++)trails.push({age:-i*.048,tint:e.letter?cyan:gold,x:p.x,y:p.y,tx:key==='gate'?437:key==='heart'?191:1036,ty:key==='heart'?94:66})
}
function shineHUD(){
 if(soft())return;
 for(const p of trails){
  if(p.age<0||p.age>.56)continue;
  const k=clamp(p.age/.56),s=ease(k),x=mix(p.x,p.tx,s)+sin(pi*k)*32,y=mix(p.y,p.ty,s)-sin(pi*k)*75;
  ctx.save();ctx.globalAlpha=sin(k*pi)*.58;glow(x,y,24,p.tint,.57);star(x,y,8+6*k,cream,clock*3);
  for(let j=1;j<4;j++){let t=clamp(k-.027*j),a=ease(t);disk(mix(p.x,p.tx,a)+32*sin(t*pi),mix(p.y,p.ty,a)-75*sin(t*pi),3.4-.61*j,p.tint)}
  ctx.restore()
 }
}

function screen(m){navigate(m);mode=m;screenAge=0;buttons=[];hover={x:-200,y:-200};touchID=null;keys={};lastInput=null;cv.style.cursor='default'}
function notice(s,d=1.6){message=s;messageUntil=clock+d}
function gradient(x,y,a,b,cols){const g=ctx.createLinearGradient(x,y,a,b);cols.forEach((c,i)=>g.addColorStop(i/(cols.length-1),c));return g}
function rect(x,y,w,h,r,c,edge=null,l=1){
 ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);
 if(c){ctx.fillStyle=c;ctx.fill()}if(edge){ctx.lineWidth=l;ctx.strokeStyle=edge;ctx.stroke()}
}
function disk(x,y,r,fc,sc='',l=1){if(!(r>0))return;ctx.beginPath();ctx.arc(x,y,r,0,TAU);if(fc){ctx.fillStyle=fc;ctx.fill()}if(sc){ctx.strokeStyle=sc;ctx.lineWidth=l;ctx.stroke()}}
function line(x,y,x1,y1,color,w=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()}
function glow(x,y,r,col,a=.4){
 if(r<1||a<=0)return;ctx.save();ctx.globalAlpha*=min(1,a);
 let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore()
}
function text(s,x,y,sz,c=cream,weight=600,align='center',font=sans,stroke='',lines=4){
 ctx.font=weight+' '+sz+'px '+font;ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';
 if(stroke){ctx.lineWidth=lines;ctx.strokeStyle=stroke;ctx.strokeText(s,x,y)}
 ctx.fillStyle=c;ctx.fillText(s,x,y)
}
function spaced(s,x,y,sz,gap,c,weight=600,font=latin){
 ctx.font=weight+' '+sz+'px '+font;let chars=Array.from(s),t=chars.map(ch=>ctx.measureText(ch).width);
 let r=x-(t.reduce((a,b)=>a+b,0)+gap*(chars.length-1))*.5;
 chars.forEach((ch,i)=>{text(ch,r,y,sz,c,weight,'left',font);r+=t[i]+gap})
}
function stamp(a,x,y,w,rot=0,alpha=1,h=w){
 if(alpha<=.002||w<=.2)return;
 const img=assets[a];if(!img)return;
 ctx.save();ctx.globalAlpha*=clamp(alpha);ctx.translate(x,y);if(rot)ctx.rotate(rot);
 ctx.drawImage(img,-w/2,-h/2,w,h);ctx.restore()
}
function star(x,y,r,c=gold,theta=0,n=4,f=.23,outer=null,lineWidth=2){
 if(r<.1)return;
 ctx.beginPath();
 for(let i=0;i<2*n;i++){let a=theta+pi*i/n,k=r*(i%2===0?1:f);ctx.lineTo(x+sin(a)*k,y-cos(a)*k)}
 ctx.closePath();if(c){ctx.fillStyle=c;ctx.fill()}
 if(outer){ctx.strokeStyle=outer;ctx.lineWidth=lineWidth;ctx.stroke()}
}
function halo(x,y,r,col,ang=0,width=2,begin=0,end=TAU,flatten=1){
 ctx.beginPath();ctx.ellipse(x,y,r,r*flatten,ang,begin,end);ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke()
}
function uiIcon(name,x,y,k,c){
 ctx.save();ctx.translate(x,y);ctx.scale(k,k);ctx.strokeStyle=c;ctx.lineWidth=2.6;ctx.fillStyle=c;ctx.lineCap='round';ctx.lineJoin='round';
 const path=(...p)=>{ctx.beginPath();for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.stroke()};
 if(name==='music'||name==='off'){
 path(-4,6,-4,-9,10,-12,10,4);line(-3,-5,10,-8,c,3);disk(-8,7,4.9,c);disk(6,5,4.9,c);if(name==='off')line(-14,-13,13,13,c,3.6)
 }else if(name==='help'){text('?',0,1,33,c,700,'center',latin)}
 else if(name==='pause'){rect(-9,-11,6,22,2,c);rect(3,-11,6,22,2,c)}
 else if(name==='full'){for(let a of [-1,1])for(let b of [-1,1])path(a*6,b*12,a*13,b*12,a*13,b*5)}
 else if(name==='back'){path(3,-10,-8,0,3,10);path(-6,0,12,0)}
 else if(name==='map'){path(-13,-8,-4,-12,4,-8,13,-12,13,8,4,12,-4,8,-13,12,-13,-8);path(-4,-12,-4,8);path(4,-8,4,12)}
 else if(name==='go'){ctx.beginPath();ctx.moveTo(-8,-12);ctx.lineTo(12,0);ctx.lineTo(-8,12);ctx.closePath();ctx.fill()}
 else if(name==='home'){path(-13,-1,0,-12,13,-1);path(-9,-3,-9,12,-2,12,-2,3,3,3,3,12,9,12,9,-3)}
 else if(name==='lock'){rect(-9,-2,18,15,3,c);halo(0,-2,6,c,0,3,pi,TAU)}
 else if(name==='retry'){halo(0,1,10,c,0,3,-1,4.05);path(6,-11,9,-5,2,-4)}
 else if(name==='shield'){path(0,-13,12,-9,10,3,6,9,0,13,-6,9,-10,3,-12,-9,0,-13);star(0,-1,7,c)}
 ctx.restore()
}
function target(x,y,w,h,act){let b={x:x-w*.5,y:y-h*.5,w,h,act};buttons.push(b);return over(b,hover)}
function over(b,p){return abs(p.x-b.x-b.w/2)<=b.w/2&&abs(p.y-b.y-b.h/2)<=b.h/2}
function find(p){for(let j=buttons.length-1;j>=0;j--)if(over(buttons[j],p))return buttons[j];return null}
function circleButton(type,x,y,act,r=33){
 let on=target(x,y,2*r+11,2*r+11,act),k=tween('circle'+x+'-'+y,on?1:0);
 ctx.save();ctx.translate(x,y);ctx.scale(1+k*.09,1+k*.09);ctx.translate(-x,-y);
 if(k>.01){ctx.save();ctx.globalAlpha*=k;halo(x,y,r+5,gold,clock*1.7,2,0,pi*1.24);
 star(x+(r+5)*cos(clock*1.7),y+(r+5)*sin(clock*1.7),7,cream,clock*1.7);ctx.restore()}
 disk(x,y,r,on?'#655576':'#191b38dc',on?cream:'#f5d4a37d',2);
 uiIcon(type,x,y,r/32,on?'#fff':cream);ctx.restore()
}
function pill(x,y,w,h,label,act,primary=false,icon=''){
 const on=target(x,y,w,h+5,act);let ff=primary?(on?'#fff2b5':'#ffe797'):'#2d2747ed';
 const k=tween('pill'+x+'-'+y,on?1:0,18);
 const lag=mode==='home'?(primary?.28:.36):mode==='result'?(primary?.47:.55):mode==='map'?.26:0;
 const f=settle(ramp(lag,.39)),z=1+k*.043-(1-f)*.105;
 ctx.save();ctx.globalAlpha*=clamp(f*1.8);ctx.translate(x,y-5*k+17*(1-f));ctx.scale(z,z);
 if(primary){ctx.shadowColor='#fe9c3f70';ctx.shadowBlur=24;ctx.shadowOffsetY=6}
 rect(-w/2,-h/2+6,w,h,h/2,primary?'#903e2f':'#0b1027');
 ctx.shadowBlur=ctx.shadowOffsetY=0;
 const fill=primary?gradient(0,-h/2,0,h/2,[ff,on?'#ffd27a':'#fcb65c']):on?'#514061':ff;
 rect(-w/2,-h/2,w,h,h*.5,fill,primary?'#fff2bc':'#ecc897a1',2.4);
 if(primary)rect(-w*.5+6,-h*.5+6,w-12,h-12,(h-12)/2,null,'#a13b233b',1.5);
 if(primary)glimmer(0,0,w-6,h-4,mod(screenAge+2.65,3.4)*1.17,.55);
 if(k>.035){
   ctx.save();ctx.globalAlpha*=k;
   for(const s of [-1,1]){let x=s*(w*.5+16+6*k),y=6*sin(clock*3)*s;
    star(x,y,12,cream,s*clock*.7);star(x+9*s,y-15*s,5,gold,s*clock)}
   ctx.restore()
 }
 let sz=h>=80?32:h>=66?27:23;
 if(icon)uiIcon(icon,-sz*label.length/2-10,0,sz/29,primary?'#652b25':gold);
 text(label,icon?20:0,0,sz,primary?'#5f2622':cream,700);
 ctx.restore()
}
function tools(top=true){
 circleButton(data.audio?'music':'off',top?1363:1444,63,mute);
 if(top){circleButton('full',1444,63,fullscreen);circleButton('help',1525,63,()=>help('home'))}
 else circleButton('pause',1525,63,pause)
}
function fullscreen(){
 if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return}
 if(!document.documentElement.requestFullscreen){notice('请使用浏览器全屏模式');return}
 document.documentElement.requestFullscreen().catch(()=>notice('可在浏览器菜单中开启全屏'))
}
const flares=Array.from({length:164},()=>[rand()*1700-65,rand()*940,rand()*4+1,rand()*6.28,rand()]);
function sky(name,x=0,y=0,a=1){
 ctx.save();ctx.globalAlpha*=clamp(a);ctx.drawImage(assets[name],-70+x,-41+y,1740,980);ctx.restore()
}
function stars(t,amount=1){
 ctx.save();for(let [x,y,r,ang,seed] of flares){
 const k=.59+.4*sin(t*(.94+seed)+ang*6.1);
 ctx.globalAlpha=amount*k;star(mod(x+t*(seed*3+2),1640)-20,y+7*cos(t*.42+ang),r*(.8+k),seed>.59?'#fff1be':'#cfefef',ang+t*.14)
 }ctx.restore()
}
function comet(t,seed=0){
 let u=mod(t+seed*5.1,7.1)*.62;if(u>1)return;
 ctx.save();ctx.globalAlpha=sin(pi*u);ctx.translate(1470-u*1360,32+u*520+seed*90);ctx.rotate(-.37);
 line(0,0,251,0,gradient(0,0,251,0,['#fff5ba','#fff6bf00']),3);
 star(0,0,12,cream,t);glow(0,0,42,'#ffbf74',.41);ctx.restore()
}
function vapor(x,y,r,t,intense=false){
 let a=1+.11*sin(t*21);ctx.save();ctx.translate(x,y);ctx.scale(r,r);
 glow(0,10,94,intense?'#41fff6':'#ff922c',.78);
 let g=gradient(0,0,0,129,[intense?'#dbfff7':'#fff5ad',intense?'#27d5ffbe':'#ffaf33da','#ffc83000']);
 ctx.beginPath();ctx.moveTo(-25,-8);ctx.quadraticCurveTo(-18,61,0,116*a);ctx.quadraticCurveTo(18,61,25,-8);ctx.fillStyle=g;ctx.fill();
 ctx.beginPath();ctx.ellipse(0,15,12,35*a,0,0,TAU);ctx.fillStyle='#fffbd3';ctx.fill();ctx.restore()
}
function logo(){
 ctx.save();ctx.translate(456,328);
 const word='星糖航线';
 for(let i=0;i<4;i++){
    let f=settle(ramp(.01+i*.065,.54)),bob=soft()?0:2.6*sin(clock*1.91+i*.79);
    ctx.save();ctx.globalAlpha*=clamp(f*1.35);
    ctx.translate((i-1.5)*155,[5,-6,-9,-3][i]+bob-(1-f)*65);ctx.rotate([-.109,-.037,.036,.09][i]+.12*(1-f));
    ctx.scale(.80+.2*f,.80+.2*f);
    let glyph=word[i];ctx.shadowColor='#150b32bb';ctx.shadowBlur=17;ctx.shadowOffsetY=12;
    text(glyph,0,9,143,'#522d43',600,'center',song,'#361a38',15);
    ctx.shadowBlur=ctx.shadowOffsetY=0;
    text(glyph,0,6,143,'#eb8f3a',600,'center',song,'#c87731',8);
    text(glyph,0,1,143,gradient(0,-62,0,61,['#fffef1','#fff3c9','#ffcf74']),600,'center',song,'#ffedbb',1.4);
    ctx.restore()
 }
 const spark=soft()?1:1+.19*cos(clock*3.3);
 star(-322,-87,22*spark,'#ffe19c',-.21+.18*sin(clock*1.9));star(-293,-111,7,'#fff');star(330,49,23*(2-spark),'#ffe5af',-.2+.18*cos(clock*1.9));star(316,80,8,'#fff');
 ctx.restore();
}
function home(){
 let t=clock;
 sky('sky',sin(t*.13)*19,9*cos(t*.031));
 glow(1122,436,632,'#7654ac',.45);
 ctx.fillStyle=gradient(0,0,1260,0,['#1215368c','#10133498','#13193400']);ctx.fillRect(0,0,W,H);
 stamp('saturn',1480,278+8*sin(t*.47),293,.09*sin(t*.21),.88);
 stars(t);comet(t);comet(t,1);
 const x=1161+18*sin(t*.6),y=443+19*sin(t*1.47);
 ctx.save();ctx.translate(x,y);ctx.rotate(-.244);
 for(let i=0;i<3;i++){let r=449+31*i;halo(0,0,r,i==1?'#ffde9d7b':'#ffdfb838',0,i===1?2:1.5,0,TAU,.538)}
 for(let i=0;i<12;i++){let a=i*2.43+t*.24,r=449+(i%3)*31;star(cos(a)*r,sin(a)*r*.538,5+9*(i%2),cream,a)}
 ctx.restore();
 for(let j=0;j<2;j++)for(let i=0;i<6;i++){
 let x=-153+i*423+sin(.14*t+i)*41,y=940+sin(i*5.91)*75+j*79;
 stamp('cloud'+(j?i%2:2+i%2),x,y,737,.04*sin(i*3),j?.63:.48)
 }
 stamp('c7',95,641+10*cos(t*1.1),114,.46+.09*sin(t*.92));
 stamp('c2',817,159+11*cos(t*.95),85,.33+.21*cos(t*.4));
 stamp('c1',762,721+12*cos(t),124,t*.19);
 for(let i of [-1,1])vapor(x+i*141,y+258-i*10,1.55,t+2*i);
 stamp(mod(t,5.3)<.17?'blink':'duo',x,y,730,.05*sin(t*.88));
 stamp('gold'+floor(mod(t*9,12)),1454,683+9*cos(t),100,-.13);
 stamp('c6',1508,562+17*sin(t*1.32),63,.4);
 star(837,355+12*cos(t),24,'#fff0b9',.31);star(862,378,8,cream);
 let titleX=456;
 spaced("SUGAR  ORBIT",titleX,201,29,10,'#ffdd92',700);
 for(let i of [-1,1]){star(titleX+i*205,201,10,gold);line(titleX+i*225,201,titleX+i*286,201,'#ffdb9788',1.4)}
 logo();
 arrive(titleX,461,.23,.39,23,.03);
 text('驾驶苹果派飞船，接小黑猫回家。',titleX,461,28,'#fff3d9',500);ctx.restore();
 let cont=data.open>1&&data.stars[4]===0;
 pill(titleX,580,367,86,cont?'继续飞行':'开始飞行',()=>start(cont?data.open-1:0),true,'go');
 pill(320,687,186,62,'航线图',goMap,false,'map');
 pill(556,687,245,62,'弯道试飞 · 30秒',tryFlight);
 stamp('c0',438,664+(soft()?0:4*sin(clock*2.5)),49,-.15,clamp(ramp(.46,.27)));
 text('Mili   ·   Unidentified Flavourful Object',titleX,798,21,'#fff1d7dd','italic 500','center',latin,'#34244491',4);

 tools(true);if(mailCount()>0)mailButton(54,69,'home')
}


let albumBack='map',albumIndex=0;
const mailIndex=[3,6,5,7,7];
const letters=[
 ['第一枚樱桃','今天的布丁上，多放了一颗樱桃。','你来的时候，就把那颗给你。'],
 ['合奏','你踩黑键，我踩白键。','弹错的那一小节，我们又跳了一遍。'],
 ['橘子味的风','风把那片橘子转成了夕阳。','再转一圈，又把你送到我面前。'],
 ['出发','飞船的引擎有一点苦。','还好，一想起你，整条银河就甜了。'],
 ['两只茶杯','你问我，在小小的星球上等了多久。','恰好够把一杯茶，泡成两杯。'],
 ['留给你的那杯茶','从前，我把回家的路画在食谱背面。','后来才发现，你在的地方就是家。']
];
const mailCount=()=>data.letters.filter(Boolean).length;
const routes=[
 {name:'布丁起飞坪',en:'CARAMEL DEPARTURE',start:0,end:42,goal:4,icon:'pudding',tip:'沿着星糖的弧线，飞过金环',weather:'dawn',color:'#ffd17e',
 way:[[6,1.46,-.4],[10,-2,.3],[14,-3,-1.2],[18,-1,-1.1],[22,1.2,.4],[26,3,1],[30,2,-.65],[34,0,-1.3],[38,-2,.4]]},
 {name:'云上钢琴',en:'CLOUD SONATA',start:42,end:90,goal:7,icon:'cakes',tip:'跟着音符飞，红色刺球会损伤飞船',weather:'dawn',color:'#9cfff3',
 way:[[46,0,.3],[49,2,1],[52,3,-.5],[55,1,-1.25],[58,-1,-.6],[61,-3,.8],[64,-1,.5],[67,1.5,-1],[70,3,.4],[73,1,1.3],[76,-1.4,-.6],[79,-3,-1],[82,-2,1],[85,1,1],[87.5,2,-.4]]},
 {name:'蜜橙回旋曲',en:'CITRUS WALTZ',start:90,end:130,goal:7,icon:'c0',tip:'贴着星糖飞，顺着弯道转向',weather:'ocean',color:'#ffbb78',
 way:[[94,-1.5,.5],[97,-2,-.7],[100,-.5,-1.4],[103,1.8,-.8],[106,2.6,.6],[109,.5,1.2],[112,-2,.4],[115,-2.5,-1],[118,.4,-1],[120.5,2,0],[123,1,1.3],[125,0,0],[127.5,-1.8,-.6]]},
 {name:'银河烘焙坊',en:'THE MILKY WAY',start:130,end:176,goal:9,icon:'cafe',tip:'穿越刺球阵时，记得开启糖霜护盾',weather:'ice',color:'#a4f8ff',
 way:[[134,0,0],[137,-1.5,-1.2],[140,-2.8,1],[143,-.6,0],[146,2,-1],[149,2.7,.8],[152,.4,1.25],[155,-2,0],[158,-.5,-1.1],[160,1,.33],[162,2.5,-.8],[164,.5,-1.2],[166,-1.5,.5],[168,-2.9,-.7],[170,-1,1],[172,1,.7],[174,2,-.6]]},
 {name:'红移与蓝移',en:'CHERRY REDSHIFT',start:176,end:208,goal:8,icon:'violet',tip:'跟紧红蓝星轨，穿过最后一道光',weather:'ocean',color:'#ff9ab1',
 way:[[180,1,-.6],[183,-1.5,.7],[186,-2.5,-1],[188.5,0,-.6],[191,1.5,.8],[193,2.6,.24],[195,1,-1.3],[197,-1.5,-.7],[199,-2.55,.76],[201,.15,1.35],[203,2.4,-.6],[205.5,0,0]]}
];
const pilot={x:800,y:420,roll:0,vx:0,vy:0,angle:0,goal:null};
let tm=0,level=0,seq=[],run=0,runPoints=0,health=3,through=0,pickups=0,chain=0,maxChain=0,bonus=0,stageHits=0,medals=[],shield=0,charge=0,invul=0,shieldGlow=0,why='',resumeMode='play',ideal=0,count=0,firstLevel=0,mouseAway=false,mutedByGame=false;
const gain=(num)=>{run+=num;runPoints+=num;pulse('score')};
let trial=false;
const demoRoute={...routes[2],name:'蜜橙试飞',end:120,goal:9,way:routes[2].way.slice(0,9),tip:'沿着糖丝飞过弯道，试飞不影响存档'};
const route=k=>trial?demoRoute:routes[k];
function course(k){
 const L=route(k),events=[],random=rng(452+k);
 let prev=[L.start,CX,CY];
 L.way.forEach(([t,gx,gy],i)=>{
   const x=CX+gx*160;let y=CY+gy*160;
   const item={kind:'gate',t,x,y,id:i,letter:!trial&&mailIndex[k]===i,swing:(k===2||k===4)?(k===2?90:68):0,spin:random()*TAU};
   // Keep the entire arrival rim clear of the HUD, including moving rings.
   const landingY=locationAt(item,t).y;
   y+=clamp(landingY,294,635)-landingY;
   item.y=y;events.push(item);
   let pts=k===1?4:3;
   for(let n=1;n<=pts;n++){
     let q=n/(pts+1),v=prev[0]+(t-prev[0])*q;
     if(v-L.start<1.95||v<prev[0]+.34)continue;
     events.push({kind:k===1?'note':'gold',t:v,x:mix(prev[1],x,q),y:mix(prev[2],y,q)+28*sin(pi*q)*(i%2?1:-1),spin:random()*TAU})
   }
   if(k===0&&i>=5||k>0&&i>0){
     let a=i%2===0?-1:1,f=.49;
     let tx=mix(prev[1],x,f),ty=mix(prev[2],y,f),off=k<2?262:221;
     let ox=tx+off*a,oy=ty+(random()-.5)*124;
     if(k===3||k===4){
       oy=ty+(i%2?174:-174);ox=tx+91*(random()-.5);
       if(oy<125||oy>705)oy=ty-(oy-ty)
     }
     if(ox<137||ox>1450)ox=tx-off*a;
     let time=mix(prev[0],t,f);
     events.push({kind:'burn',x:clamp(ox,110,1490),y:clamp(oy,138,710),t:time,spin:i*1.392,sway:k>1?53:0});
     if((k===2&&i%3===0)||k>2)events.push({kind:'burn',x:clamp(x+(i%2?-1:1)*314,100,1490),y:clamp(y+129*(i%3-1),147,710),t:t-.12,spin:4.68*i,sway:27});
     if(k===3&&i%4===2){
       for(let v=-2;v<=2;v++){
         let bx=tx+v*236;if(v===0||bx<100||bx>1510)continue;
         events.push({kind:'burn',x:bx,y:ty-24,t:time,spin:v,sway:0})
       }
     }
   }
   if(k>=1&&(i===4||i===9||i===14))events.push({kind:'cup',t:t+.44,x,y,spin:i*3});
   prev=[t,x,y]
 });
 return chartRoute(events.sort((a,b)=>a.t-b.t),L)
}
// All coordinates below are in the flight plane at the moment of contact.
// A single focal length determines the sprite size AND the displacement.
const CONTACT={gate:{early:.185,late:.143,r:153},gold:{early:.113,late:.090,r:103},
 note:{early:.113,late:.090,r:103},cup:{early:.136,late:.108,r:111},burn:{early:0,late:0,r:89}};
function radiusAt(e,protectedNow=shield>0){
 let r=CONTACT[e.kind].r;
 if(e.kind==='gate')return r+(data.easy?58:0)+(protectedNow?67:0);
 if(e.kind==='burn')return r;
 return protectedNow?273:data.easy?162:r
}
// The visible strand, pickups and ideal route share the same curve in flight space.
let pathNodes=[];
function pathAt(t,nodes=pathNodes){
 let i=0;
 while(i+2<nodes.length && nodes[i+1].t<=t)i++;
 const a=nodes[max(0,i-1)],b=nodes[i],c=nodes[i+1],d=nodes[min(i+2,nodes.length-1)];
 const dt=c.t-b.t,u=clamp((t-b.t)/dt),v=1-u;
 function coord(key){
   const mb=(c[key]-a[key])*dt/(c.t-a.t),mc=(d[key]-b[key])*dt/(d.t-b.t);
   return b[key]*v*v*(1+2*u)+c[key]*u*u*(3-2*u)+.90*u*v*(mb*v-mc*u)
 }
 return {x:coord('x'),y:coord('y')}
}
function chartRoute(events,L){
 const nodes=[{x:CX,y:CY,t:L.start}];
 for(const e of events)if(e.kind==='gate')nodes.push({...locationAt(e,e.t),t:e.t,gate:e});
 for(const e of events)if(e.kind!=='gate'&&e.kind!=='burn')Object.assign(e,pathAt(e.t,nodes));
 pathNodes=nodes;
 return separateCourse(events)
}
function locationAt(e,t){
 const h=e.t-t,s=e.spin;
 const a=h*(.065+.935*h*h/(1.7+h*h));
 let x=e.x,y=e.y;
 if(e.swing){x+=sin(a*1.91+s)*e.swing;y+=cos(a*1.91+s)*e.swing*.55}
 if(e.sway){y+=sin(a*2.14+s)*e.sway;x+=cos(a*1.92+s)*e.sway*.50}
 return {x,y}
}
function focus(){
 return {x:CX+(pilot.x-CX)*.093,y:274+(pilot.y-CY)*.064}
}
// Far objects travel from the horizon. At contact, the pilot becomes the
// centre of perspective. A ring keeps expanding on the same tangent on exit.
function project(e,t){
 const d=e.t-t,{x,y}=locationAt(e,t),m=max(-.74,d);
 const z=1/max(.19,1+.77*m+(m>0?.049:-.53)*m*m);
 const eye=focus(),anchor=e.anchor||pilot;
 const tilt=m<=0?0:m*m/(m*m+1.72);
 const cx=mix(anchor.x,eye.x,tilt),cy=mix(anchor.y,eye.y,tilt);
 return {x:cx+(x-cx)*z,y:cy+(y-cy)*z,z,time:d}
}
function separateCourse(events){
 // Preserve note times and ring centres. Leave the collecting lane open even
 // for an oblique approach to a gate, including the routes with moving hazards.
 const treats=events.filter(e=>e.kind!=='burn'),placed=[];
 for(const b of events.filter(e=>e.kind==='burn')){
   const p=locationAt(b,b.t);
   const neighbours=treats.filter(e=>abs(e.t-b.t)<.36).map(e=>({...locationAt(e,e.t),gap:e.kind==='gate'?244:182}));
   neighbours.push({...pathAt(b.t),gap:157});
   for(const a of placed)if(abs(b.t-a.t)<.24)neighbours.push({...locationAt(a,a.t),gap:168});
   let chosen=null,cost=Infinity;
   for(let ring=0;ring<=22;ring++){
     for(let k=0;k<(ring?32:1);k++){
       const a=k*TAU/32,dx=ring*16*cos(a),dy=ring*16*sin(a);
       let x=p.x+dx,y=p.y+dy;
       if(x<100||x>1500||y<155||y>718)continue;
       let penalty=ring*16;
       for(const n of neighbours)penalty+=max(0,n.gap-hypot(x-n.x,y-n.y))*24;
       if(penalty<cost){cost=penalty;chosen={dx,dy}}
     }
     if(cost<=ring*16+.001)break
   }
   if(chosen){b.x+=chosen.dx;b.y+=chosen.dy}
   placed.push(b)
 }
 return events
}
// Test the whole segment, clipped to the object's depth window. Spike balls
// are tested only on their beat, even when a video frame straddles it.
function crossSection(e,from,to,px,py,s0,v0){
 const rule=CONTACT[e.kind],start=e.t-rule.early,end=e.t+rule.late;
 if(e.done||to+1e-8<start)return;
 const p=locationAt(e,e.t),dur=to-from;
 if(e.kind==='burn'){
   let u=dur>0?clamp((e.t-from)/dur):1;
   const distance=hypot(mix(px,pilot.x,u)-p.x,mix(py,pilot.y,u)-p.y);
   getItem(e,distance,p,s0>max(0,e.t-from),v0>max(0,e.t-from));return
 }
 const u0=dur>0?clamp((start-from)/dur):0,u1=dur>0?clamp((end-from)/dur):1;
 const vx=pilot.x-px,vy=pilot.y-py,norm=vx*vx+vy*vy;
 const u=norm>.000001?clamp(((p.x-px)*vx+(p.y-py)*vy)/norm,u0,u1):u0;
 const delta=hypot(px+u*vx-p.x,py+u*vy-p.y);
 const covered=s0>max(0,dur*u);
 if(delta<=radiusAt(e,covered)){
   if(!e.contact||delta<e.contact.dist)e.contact={dist:delta,protected:covered};
 }
 if(to+1e-8>=e.t&&e.contact){
   getItem(e,e.contact.dist,p,e.contact.protected,false)
 }else if(to+1e-8>=end){
   getItem(e,Infinity,p,false,false)
 }
}

function enter(k,first=false){
 level=k;seq=course(k);trails.length=0;hitIndex=-1;scoreValue=run;shake=0;
 for(let key of Object.keys(pulses))delete pulses[key];through=pickups=chain=stageHits=bonus=maxChain=runPoints=0;
 health=data.easy?5:3;shield=charge=invul=0;fx=[];banner=null;
 if(first){resetSteering();Object.assign(pilot,{x:CX,y:CY,vx:0,vy:0,roll:0,goal:null});tm=route(k).start;playMusic(tm)}
 else {flash=.68;arpeggio()}
}
function tryFlight(){
 trial=true;run=0;medals=[];firstLevel=2;screen('play');soundOn();enter(2,true);flash=.3
}
function beginTrip(){start(data.open>1&&!data.stars[4]?data.open-1:0)}
function start(k){
 trial=false;
 k=clamp(k,0,data.open-1);run=0;medals=[];firstLevel=k;screen('play');soundOn();enter(k,true);flash=.45;drift=0
}
function leave(){trial=false;restMusic(.36);screen('home');flash=0;fx=[];shake=0}
function goMap(){trial=false;restMusic(.42);screen('map');flash=.25;fx=[];shake=0}
function help(from){infoBack=from;screen('help')}
function pause(){
 if(!['play','won'].includes(mode))return;
 resumeMode=mode;restMusic(.14);pilot.goal=null;thrustX=thrustY=0;screen('pause')
}
function resume(){
 if(mode!=='pause')return;screen(resumeMode);
 drift=0;lastAudioPosition=-1;if(tm<244.99)playMusic(tm,.28);
}
function lose(reason){
 why=reason;restMusic(.73);screen('lost');
 ding(415,.51,.113,0,'sine',277);ding(277,.76,.112,.14,'sine',185)
}
function retry(){
 run=max(0,run-runPoints);if(medals.length&&medals[medals.length-1].level===level)medals.pop();screen('play');enter(level,true);flash=.24;drift=0
}
function finish(){
 if(trial){restMusic(.085);arpeggio();screen('debrief');return}
 let L=routes[level],goal=L.goal;
 if(through<goal&&!data.easy){lose('还差 '+(goal-through)+' 枚星环，才能点亮下一段航线。');return}
 let grade=1+Number(through>=Math.ceil(L.way.length*.8))+Number(through===L.way.length&&stageHits===0);
 data.stars[level]=max(grade,data.stars[level]);data.best[level]=max(data.best[level],runPoints);data.open=max(data.open,min(5,level+2));save();
 medals.push({level,through,grade,score:runPoints});
 if(level<4)enter(level+1);
 else {chimed.clear();screen('won');flash=.58;arpeggio(true);fx=[];charge=shield=invul=shake=0;pilot.goal=null}
}
function guard(){
 if(mode!=='play'||charge>0)return;
 pulse('cast');shield=1.52;charge=5;ding(523,.45,.134,.0,'sine',1046);ding(784,.48,.127,.08);spray(pilot.x,pilot.y,cyan,17,180)
}
function pop(x,y,str,c=cream){fx.push({x:clamp(x,132,1468),y:clamp(y,195,745),text:str,c,vx:0,vy:-68,life:.79,d:.79})}
function spray(x,y,c=gold,n=22,speed=270){
 for(let i=0;i<n;i++){
   let a=Math.random()*TAU,v=(.2+Math.random())*speed,d=.38+Math.random()*.58;
   fx.push({x,y,c:i%3===0?cream:c,vx:cos(a)*v,vy:sin(a)*v,life:d,d,r:4+9*Math.random(),angle:Math.random()*6})
 }
}
function getItem(e,delta,p,protectedNow=shield>0,immune=invul>0){
 if(e.done)return;
 e.done=true;e.resolved=tm;e.anchor={x:pilot.x,y:pilot.y};
 if(e.kind==='gate'){
   const r=radiusAt(e,protectedNow);
   if(delta<=r){
     if(e.letter){
        if(!data.letters[level]){data.letters[level]=true;save()}
        gain(500);arpeggio(true);banner={start:tm,letter:true};
     }
     e.got=true;through++;chain++;sendToHud(e,p,'gate');pulse('chain');if(through===route(level).goal)pulse('goal');maxChain=max(chain,maxChain);
     let perfect=delta<=70,val=(perfect?180:110)+min(chain-1,8)*20;
     gain(val);spray(p.x,p.y,perfect?cyan:gold,30,310);
     pop(p.x,p.y-108,(perfect?'正中  +':'穿环  +')+val,perfect?cyan:cream);
     ding([523,659,784,988,1046,1318][min(5,chain-1)],.33,.16);ding(1568,.24,.048,.047);
     if(chain%4===0&&health<(data.easy?5:3)){health++;hitIndex=health-1;pulse('heart');pop(pilot.x,pilot.y+79,'甜茶修复  +1',cyan)}
   }else{chain=0;pop(p.x,p.y,'错过了',cream)}
 }else if(e.kind==='burn'){
   if(delta<radiusAt(e)&&!immune){
     if(protectedNow){spray(p.x,p.y,cyan,25);e.got=true;gain(80);ding(932,.3,.164)}
     else {e.got=true;shake=soft()?0:.22;hitIndex=health-1;pulse('hurt');chain=0;stageHits++;invul=1.53;health=max(0,health-1);spray(p.x,p.y,rose,25);
       ding(163,.36,.193,0,'triangle',58);pop(pilot.x,pilot.y-86,'飞船受损',rose);
       if(health<=0){if(!data.easy&&!trial)lose('飞船需要补充糖霜，喝杯热茶再出发吧。');else health=data.easy?5:3}
     }
   }
 }else if(delta<=radiusAt(e,protectedNow)){
   e.got=true;
   if(e.kind==='cup'){
     health=min(health+1,data.easy?5:3);charge=0;hitIndex=health-1;sendToHud(e,p,'heart');pulse('ready');gain(150);spray(p.x,p.y,cyan,21);pop(p.x,p.y-71,'热茶补给',cyan);arpeggio()
   }else{pickups++;sendToHud(e,p,'score');gain(25);spray(p.x,p.y,gold,7,143);ding([784,988,1046,1174,1318,1568][pickups%6],.16,.070)}
 }
}
let lastAudioPosition=-1,thrustX=0,thrustY=0;
const wake=[];
function resetSteering(){
 thrustX=thrustY=0;wake.length=0;drift=0;lastAudioPosition=-1
}
function stepPlane(d){
 if(!(d>0))return;
 let ax=Number(!!(keys.ArrowRight||keys.KeyD))-Number(!!(keys.ArrowLeft||keys.KeyA)),ay=Number(!!(keys.ArrowDown||keys.KeyS))-Number(!!(keys.ArrowUp||keys.KeyW));
 const fine=keys.ShiftLeft||keys.ShiftRight,s=fine?421:911,px=pilot.x,py=pilot.y;
 if(ax||ay)pilot.goal=null;
 if(pilot.goal){
   // The mouse stays absolute. A continuous soft limit takes out the jerk
   // when the pointer changes direction, without dragging the aim past it.
   thrustX=thrustY=0;
   const dx=pilot.goal.x-px,dy=pilot.goal.y-py,rate=control==='touch'?33:32;
   const response=rate/hypot(1,hypot(dx,dy)*rate/2590);
   const k=1-Math.exp(-d*response);
   pilot.x+=dx*k;pilot.y+=dy*k
 }else{
   let n=max(1,hypot(ax,ay)),tx=s*ax/n,ty=s*ay/n;
   // Integrate the exponential response analytically. Brake faster on
   // release and reversal so small keyboard nudges still work.
   let kx=tx===0?48:tx*thrustX<0?39:23,ky=ty===0?48:ty*thrustY<0?39:23;
   const vx=mix(tx,thrustX,Math.exp(-d*kx)),vy=mix(ty,thrustY,Math.exp(-d*ky));
   pilot.x+=tx*d+(thrustX-vx)/kx;pilot.y+=ty*d+(thrustY-vy)/ky;
   thrustX=abs(vx)<.04?0:vx;thrustY=abs(vy)<.04?0:vy
 }
 pilot.x=clamp(pilot.x,105,1495);pilot.y=clamp(pilot.y,146,715);
 if(pilot.x===105||pilot.x===1495)thrustX=0;
 if(pilot.y===146||pilot.y===715)thrustY=0;
 pilot.vx=mix(pilot.vx,(pilot.x-px)/d,1-Math.exp(-d*16));
 pilot.vy=mix(pilot.vy,(pilot.y-py)/d,1-Math.exp(-d*15));
 pilot.roll=mix(pilot.roll,Math.tanh(pilot.vx/1090)*.45,1-Math.exp(-d*13));
 if(!soft()){
   if(!wake.length||tm-wake[wake.length-1].t>.011)wake.push({t:tm,x:pilot.x,y:pilot.y,r:pilot.roll});
   while(wake.length&&tm-wake[0].t>.235)wake.shift()
 }
}
function advanceMusic(d){
 if(waiting)return tm;
 if(trial&&tm>=118.67&&!tail){tail=true;fadeTo(0,1.30/(track.playbackRate||1))}
 if(tm>=245.0||track.ended)return tm+d;
 if(!musicReady||track.paused||track.seeking){
   if(!musicReady&&!track.seeking&&track.paused)return tm+d;
   return tm
 }
 const pos=track.currentTime;
 if(pos-tm>1.2){playMusic(tm);return tm}
 if(pos===lastAudioPosition)drift+=d;else drift=0;
 lastAudioPosition=pos;
 if(drift>.15&&tm<244.85)return tm;
 // Follow a continuous display clock. Audio arrives in packets and may
 // report the exact same time across multiple high refresh rate frames.
 const rate=track.playbackRate||1;
 let step=d*rate,err=pos-(tm+step);
 if(abs(err)>.13*rate)return max(tm,pos);
 const correction=clamp(err*(1-Math.exp(-7*d)),-step*.13,step*.13);
 return tm+step+correction
}
function update(d){
 screenAge+=d;clock+=d;flash=max(0,flash-d*1.67);shake=max(0,shake-d);
 tickUI(d);
 if(mode!=='play'&&mode!=='won')return;
 const at=advanceMusic(d),old=tm;
 const n=max(1,Math.ceil(max(at-old,d)*120));
 for(let i=0;i<n;i++){
   const inc=(at-old)/n;tm=old+(i+1)*inc;
   if(mode==='won'){if(tm>=245.01){showResult();break}continue}
   if(mode!=='play')break;
   const px=pilot.x,py=pilot.y,s0=shield,v0=invul,cd=charge;
   stepPlane(d/n);
   shield=max(0,shield-inc);charge=max(0,charge-inc);invul=max(0,invul-inc);
   if(cd>0&&!charge)pulse('ready');
   if(inc>0)for(let e of seq){
     if(e.done)continue;
     if(e.t>tm+.19)break;
     crossSection(e,tm-inc,tm,px,py,s0,v0);
     if(mode!=='play')break
   }
   if(mode==='play'&&tm>=route(level).end-.012)finish();
 }
 for(let p of fx){p.x+=p.vx*d;p.y+=p.vy*d;if(!p.text)p.vy+=146*d;p.life-=d}
 fx=fx.filter(f=>f.life>0)
}


const sidings=Array.from({length:44},(_,i)=>({f:rand(),a:rand()*TAU,k:rand(),side:i%2?1:-1,j:i%8}));
const puff=Array.from({length:28},(_,i)=>({f:rand(),a:rand()*TAU,k:rand(),side:i%2?1:-1,j:i%4}));
function scenery(t,L){
 const px=(pilot.x-800)/705,py=(pilot.y-CY)/285,dx=-px*58,dy=-py*35,sec=t-L.start;
 const blue=smo(195.67,196.39,t),swing=.29*sin(t*.6);
 sky('sky',dx*.68,dy*.75);
 sky('dawn',dx,dy,.79*(1-smo(78,98,t)));
 sky('ocean',dx*.78,dy*.48,.78*smo(80,102,t)*(1-smo(124,139,t)));
 sky('ice',dx*.81,dy*.7,.5*smo(126,143,t));
 if(t<100){ctx.save();ctx.globalAlpha=1-smo(86,100,t);ctx.fillStyle=gradient(0,0,0,H,['#21174343','#4c316711','#4c285578']);ctx.fillRect(0,0,W,H);ctx.restore()}
 if(t>154&&t<176){glow(800,420,1080,'#5b34d4',.61*sin(pi*(t-154)/22))}
 if(t>191&&t<201){
   ctx.save();ctx.globalAlpha=(smo(191,192,t)*(1-smo(199.89,201,t)))*.79;
   ctx.fillStyle=gradient(0,0,W,H,['rgb('+round(mix(196,17,blue))+','+round(mix(27,85,blue))+','+round(mix(76,211,blue))+')','rgb('+round(mix(128,44,blue))+','+round(mix(24,46,blue))+','+round(mix(65,147,blue))+')']);ctx.fillRect(0,0,W,H);ctx.restore()
 }
 stars(t+18,.96);comet(t+.91);
 // A moving horizon and banks of velvety clouds on three planes.
 if(t<100){
   stamp('moon',1165+dx-(t*.84),165+dy,264,.042*t,.74*(1-smo(85,100,t)));
   stamp('cafe',229+dx*1.14-3.1*t,380+dy+22*sin(t*.31),524+.76*t,.12*cos(t*.28),1-smo(29,42,t));
   stamp('saturn',1467+dx,383+dy,567,.33*sin(t*.16),.92*smo(32,47,t)*(1-smo(88,100,t)));
   for(let i=0;i<15;i++){
     const u=mod(t*.062+i*.427,1),z=1/(1.04-u);
     stamp('cloud'+i%2,800+(i%2?1:-1)*(254+91*sin(i*16))*z+dx*.95,505+159*z+62*sin(i*2.206+t*.37)+dy,316*z,.14*sin(i),.89*(1-smo(83,100,t))*smo(0,.14,u))
   }
 }
 if(t>41&&t<91){
  ctx.save();ctx.globalAlpha=smo(41,45,t)*(1-smo(86,91,t));
  for(let i=30;i>=0;i--){
    let z=1/(1+(i-mod(t*3.28,1))*.169),a=i-floor(t*3.28),x=800+dx*.88+470*sin(1.5-z*4.6+t*.52)*z,y=446+415*z+33*cos(t*.86+z*14)*z;
    let w=954*z,h=18+84*z*z;
    ctx.save();ctx.translate(x,y);ctx.rotate(.048*sin(z*7+t*.35));
    rect(-w*.5,0,w,h,6,'#ac7c6d');rect(-w*.5,0,w,h*.77,6,gradient(0,0,0,h,['#fbe9d5','#efdcc2']), '#52363d',1.4);
    if(![2,6].includes(mod(a,7)))rect(-w*.5,-h*.18,w*.41,h*.48,4,'#252037');
    star(w*.36,h*.35,10*z,'#dba858',.42);ctx.restore()
  }ctx.restore()
 }
 if(t>87&&t<144){
   const a=smo(87,94,t)*(1-smo(131,144,t));
   stamp('c0',1317+dx*1.03+77*sin(t*.226),343+dy,694,.13*t,a);
   stamp('c0',115+dx*1.7,663+dy,567,-.235*t,a*.93);
   stamp('saturn',315+dx*.63,179+dy,267,.14*sin(t),a*.94)
 }
 if(t>124&&t<186){
   stamp('cafe',218+dx,315+dy+51*sin(t*.38),511,.17*sin(t*.45),smo(124,138,t)*(1-smo(144,154,t)));
   stamp('saturn',1453+dx*.97,284+dy,678,t*.066,.89*smo(141,154,t)*(1-smo(168,178,t)));
   stamp('moon',322+dx*.57,182+dy,249,0,smo(142,157,t)*(1-smo(171,186,t)))
 }
 if(t>172){
   stamp('moon',1242+dx*.73,164+dy,211,0,smo(172,178,t));
   stamp('violet',mix(1095,799,smo(178,204,t))+dx*.9,411+dy+31*sin(.51*t)+smo(198,207,t)*238,162+206*smo(175,193,t)+570*smo(199,208,t),-.03,smo(172,179,t)*(.99-.62*smo(188,192,t)+.58*smo(200,204,t)))
 }
 const {x:ox,y:oy}=focus();
 if(t>141){
   let brightness=smo(141,149,t)*(1-smo(202,206,t)),tint=t<192?'#ffe3ae':t<196?'#ff7491':'#65ddff';
   ctx.save();ctx.globalAlpha=brightness;
   for(let i=0;i<7;i++){
     let u=mod(t*.257+i/7,1),r=150*pow(8.5,u);
     ctx.globalAlpha=brightness*(.14+.19*sin(pi*u));halo(ox,oy,r,tint,t*.15,.85+3*u,0,TAU,.78+.12*sin(i*.4+t*.54))
   }
   for(let i=0;i<94;i++){
     let u=mod(t*.501+i*.4191,1),r=101+920*u*u,a=i*4.513+t*.087;
     let len=(30+87*u)*(t>=160&&t<176?2:1);
     ctx.globalAlpha=brightness*sin(u*pi)*.62;line(ox+r*cos(a),oy+r*sin(a),ox+(r+len)*cos(a),oy+(r+len)*sin(a),i%3?tint:'#ffffff',.56+1.44*u)
   }
   ctx.restore()
 }
 for(const p of sidings){
    let u=mod(t*.156+p.f,1),z=1/(1.06-u),a=p.a+t*.104;
    let x=ox+p.side*z*(386+p.k*244),y=oy+sin(a)*z*416;
    if(abs(x-800)>1104||abs(y-450)>702)continue;
    let art=t>191&&t<200?(blue>.5?'c6':'cherry'):t>=42&&t<90?'note':'c'+p.j;
    stamp(art,x,y,(74+74*p.k)*z,.28*t+p.a,smo(.03,.37,u)*.76)
 }
 // Ribbons of sugar dust bend with the camera. The two colour shifts exchange sides.
 if(t>87){
   const strength=smo(87,96,t)*.23+smo(148,163,t)*.29;
   ctx.save();ctx.globalAlpha=strength;
   for(let i=0;i<5;i++){
      let hue=t>191&&t<196?'#ffc284':t>=196&&t<200?'#83ffff':i%2?'#ffcb8a':'#89efff';
      let an=i*TAU/5+.33*t;ctx.beginPath();
      for(let j=0;j<52;j++){
         let p=j/51,r=158+p*p*1021,a=an+p*2.45;
         ctx.lineTo(ox+cos(a)*r,oy+.81*sin(a)*r)
      }
      ctx.strokeStyle=hue;ctx.lineWidth=1.4;ctx.stroke();
      for(let j=0;j<18;j++){
         let p=(j+mod(t*.98,1))/18,r=158+p*p*1021,a=an+p*2.45;
         star(ox+cos(a)*r,oy+.81*sin(a)*r,2+6*p,hue,a)
      }
   }
   ctx.restore()
 }
 for(let p of puff){
    let u=mod(t*.366+p.f,1),a=p.a+t*.03,z=112+u*u*997;
    star(ox+cos(a)*z,oy+sin(a)*z*.73,2.2+9*u,p.j%2?'#ffda9b9c':'#fffce6c4',t+p.k)
 }
 const g=ctx.createRadialGradient(810,410,147,800,420,976);g.addColorStop(.0,'#11122300');g.addColorStop(.78,'#21173726');g.addColorStop(1,'#1f132454');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)
}
function gateArt(x,y,r,e,active,aligned){
 const d=e.t-tm,mail=e.letter,a=.43*tm+e.spin;
 const rim=mail?cyan:gold;
 ctx.save();ctx.translate(x,y);ctx.scale(r/153,r/153);
 if(active){
   const g=ctx.createRadialGradient(0,0,36,0,0,190);
   const base=aligned||mail?'#7cffff':'#ffe273';
   g.addColorStop(0,base+'00');g.addColorStop(.61,base+'29');g.addColorStop(.745,base+(aligned?'bf':'70'));g.addColorStop(1,base+'00');
   ctx.fillStyle=g;ctx.fillRect(-190,-190,380,380);
 }
 const tint=gradient(-110,-120,92,133,mail?['#ebfffb','#46dbc8','#dbfff9','#32c7dd']:['#fff7ac','#ffa442','#fff3ad','#e68134']);
 halo(0,0,150,mail?'#114f63':'#6d3232',0,16);halo(0,0,150,tint,0,12);
 halo(0,0,154,'#fffdd8',0,2.5);halo(0,0,142,mail?'#81fff2':'#ffda82',0,2);
 for(let i=0;i<12;i++){
    let u=TAU*i/12+a,x1=150*cos(u),y1=150*sin(u);
    if(i%3===0){star(x1,y1,19,rim,u,4,.4,mail?'#395a73':'#984329',3);star(x1,y1,12,cream,u,4,.37)}
    else disk(x1,y1,4,'#fffdde')
 }
 if(active){
   let u=clamp(1-d/2.56),theta=-pi*.5+u*TAU;
   halo(0,0,167,'#fff1af8a',0,2);
   if(u>0){
     halo(0,0,167,aligned?'#e5fff8':cream,0,aligned?4.8:3.2,-pi*.5,theta);
     star(167*cos(theta),167*sin(theta),12,cream,theta)
   }
   if(aligned){
      for(let j=0;j<4;j++){
         let b=j*pi*.5+a;
         halo(0,0,138,cyan,0,5,b-.43,b+.43);
      }
   }
   if(mail)envelope(0,0,1.22);
   else if(d>.19)star(0,0,16*smo(.19,.66,d),'#fffbd7',.11,4,.41,'#bb5a2f',2.7)
 }
 ctx.restore()
}
// The little lights have fixed song times, just like the sugar and piano notes.
// They flow towards the cockpit instead of blinking on a countdown.
function sugarThread(){
 const end=pathNodes[pathNodes.length-1].t;
 const len=min(end-tm,4.6);
 if(len<.04)return;
 const nodes=pathNodes.map((p,i)=>{
   const e=p.gate;
   return e&&e.swing&&!e.done?{...locationAt(e,tm),t:p.t}:p
 });
 const at=t=>project({...pathAt(t,nodes),t},tm);
 let pts=[],n=Math.ceil(len*16);
 for(let i=0;i<=n;i++)pts.push(at(tm+i/n*len));
 let endFade=smo(0,.46,len);
 ctx.save();ctx.lineJoin='round';
 for(let i=0;i<n;i++){
   const a=pts[i],b=pts[i+1],z=a.z;
   ctx.globalAlpha=endFade*smo(4.6,2.28,a.time)*(.18+.68*z);
   line(a.x,a.y,b.x,b.y,'#ffb64458',7*z);
   line(a.x,a.y,b.x,b.y,'#fff2bd',2.3*z)
 }
 const step=.175;
 for(let t=Math.ceil(tm/step)*step;t<tm+len;t+=step){
    let p=at(t),u=p.time;
    ctx.globalAlpha=endFade*smo(.01,.24,u)*smo(4.4,2.83,u);
    let m=p.z;
    if(round(t/step)%3)disk(p.x,p.y,3.6*m,cream);
    else{glow(p.x,p.y,24*m,'#ffbe41',.56);star(p.x,p.y,m*10,cream,.31)}
 }
 ctx.restore()
}
function showObjects(){
 const nearby=seq.filter(e=>e.t-tm<4.95&&e.t-tm>-.7);
 const portal=nearby.find(e=>e.kind==='gate'&&e.t-tm<1.6&&e.t-tm>-.54);
 const rim=portal&&project(portal,tm);
 let first=nearby.find(e=>e.kind==='gate'&&!e.done);
 sugarThread();
 for(let i=nearby.length-1;i>=0;i--){
   let e=nearby[i],p=project(e,tm),{x,y,z,time:d}=p;
   if(e.done&&(e.got||tm-e.resolved>.26))continue;
   ctx.save();
   ctx.globalAlpha=smo(4.95,3.71,d)*(e.done?1-smo(0,e.kind==='burn'?.16:.24,tm-e.resolved):1);
   if(e.kind==='gate'){
     const active=e===first;
     if(!active&&!e.done)ctx.globalAlpha*=.48;
     const aligned=active&&d<1.12&&(!!e.contact||dist(p,pilot)<=z*radiusAt(e,shield>max(0,d-CONTACT.gate.early)));
     gateArt(x,y,153*z,e,active,aligned)
   }else if(e.kind==='burn'){
     ctx.globalAlpha*=smo(3.68,1.24,d);
     // Keep far spikes from looking like a collision in the current opening.
     if(rim&&e.t>portal.t+.52){
       const overlap=1-smo(126*rim.z,198*rim.z+60*z,dist(p,rim));
       ctx.globalAlpha*=1-.88*overlap*smo(-.54,-.055,rim.time)*smo(1.6,.84,rim.time)*smo(.61,1.28,d)
     }
     glow(x,y,142*z,'#ff2152',.68);
     stamp('burn'+floor(mod(18*(tm*.73+e.spin),18)),x,y,193*z);
     if(!e.done&&d<1.42){
       ctx.globalAlpha*=smo(1.42,1,d);
       halo(x,y,89*z,'#7b1b3d',0,5);halo(x,y,89*z,'#ffada2',0,2.6);
       halo(x,y,97*z,'#ffedcc',0,4,-pi/2,-pi/2+TAU*clamp(1-d/1.19))
     }
   }else if(e.kind==='cup'){
     glow(x,y,104*z,'#46ffef',.9);stamp('cup',x,y,127*z);star(x+34*z,y-34*z,14*z,cyan,tm*3)
   }else{
     glow(x,y,64*z,'#ffcb48',.82);stamp(e.kind==='note'?'note':'gold'+floor(mod(tm*13+e.spin*7,12)),x,y,(e.kind==='note'?74:73)*z,.23*sin(tm*3+e.spin))
   }
   ctx.restore()
 }
}
function engineTrail(){
 if(soft()||wake.length<2)return;
 for(const s of [-1,1]){
   ctx.save();
   let x0,y0;
   for(const a of wake){
     let u=clamp((tm-a.t)/.235),r=a.r;
     let x=mix(a.x,pilot.x,.39)+33*s*cos(r)-54*sin(r),y=a.y+53*cos(r)+33*s*sin(r)+162*u;
     if(x0!==undefined){
       ctx.globalAlpha=(1-u)**2*.28;
       line(x0,y0,x,y,shield>0?'#82f6ff':'#ffbb58',14-11*u);
       line(x0,y0,x,y,'#fff7bf',5-4*u)
     }
     x0=x;y0=y
   }
   ctx.restore()
 }
}
function plane(){
 engineTrail();
 let x=pilot.x,y=pilot.y,r=pilot.roll,k=1;
 ctx.save();if(invul>0)ctx.globalAlpha=.72+.24*cos(tm*17);
 ctx.translate(x,y);ctx.rotate(r);
 let f=mod(18+round(.67*sin(tm*1.9)+pilot.roll*5.8),36);
 if(shield>0){
    let a=120+8*sin(tm*9);
    glow(0,0,a+36,'#38f9fe',.62);halo(0,0,a,cyan,tm,4);halo(0,0,a*.93,'#defdffb3',0,1.6);
    for(let i=0;i<5;i++){let b=i*TAU/5+tm*3.2;star(a*cos(b),a*sin(b),10,cream,b)}
 }
 if(level===4&&tm>=191&&tm<200){
    ctx.save();ctx.rotate(-r);
    let c=tm<196?'#ff5c88':'#47edff';glow(0,0,115,c,.79);ctx.restore()
 }
 for(let s of [-1,1]){
  let xoff=33*s;
  vapor(xoff,57,.47+(shield>0?.28:0),tm+s,shield>0);
  for(let i=0;i<7;i++){let u=mod(tm*1.24+i/7,1);star(xoff+u*17*sin(tm*3+s+i*51),70+128*u,6*(1-u),shield>0?cyan:gold,tm+4*i)}
 }
 stamp('ship'+f,0,0,158);

 ctx.restore();
 // This jewel is the exact control point, independent of ship roll.
 disk(x,y,10,'#583149dc','#ffdfa5',1.75);star(x,y,9,shield>0?cyan:'#fff4b7',0,4,.35)
}
function foreground(){
 for(const e of seq){
   let d=e.t-tm;
   if(d>.86)break;
   if(e.kind==='gate'&&e.got&&tm-e.t<.68){
      const p=project(e,tm),k=clamp((tm-e.t)/.68),r=p.z*153;
      ctx.save();ctx.globalAlpha=(soft()?.42:1)*(1-smo(.03,.76,k));
      halo(p.x,p.y,r,'#fff4bd',0,8+2*p.z);halo(p.x,p.y,r+10*p.z,cyan,0,2*p.z);
      for(let i=0;i<12;i++){
        let a=i*pi/6+e.spin+tm*.43;
        star(p.x+r*cos(a),p.y+r*sin(a),(i%3?7:18)*p.z,i%3?gold:cream,a)
      }
      ctx.restore()
   }else if(e.kind==='burn'&&!e.done&&d>=0&&d>max(shield,invul)){
      let gap=dist(pilot,locationAt(e,e.t));
      if(gap>135)continue;
      let a=1-smo(89,135,gap),r=80+max(0,d)*37;
      ctx.save();ctx.globalAlpha*=a*smo(.86,.54,d);
      ctx.translate(pilot.x,pilot.y);
      for(let j of [-1,1]){
        let theta=j>0?0:pi;
        halo(0,0,r,'#651c43',0,9,theta-.64,theta+.64);
        halo(0,0,r,'#ff786f',0,6,theta-.64,theta+.64);
        star(j*r,0,11,cream,0,4,.52)
      }
      glow(0,0,83,'#ff6381',.19);
      ctx.restore()
   }
 }
}
function effects(){
 for(let p of fx){
   ctx.save();ctx.globalAlpha=clamp(p.life/p.d*1.8);
   if(p.text)text(p.text,p.x,p.y,29,p.c,800,'center',sans,'#2e1b3dde',7);
   else star(p.x,p.y,p.r*(.54+.46*p.life/p.d),p.c,p.angle+tm*3);
   ctx.restore()
 }
}
function hearts(x,y){
 for(let i=0;i<(data.easy?5:3);i++){
  const k=soft()||i!==hitIndex?0:bump('heart')-.56*bump('hurt',.48);
  ctx.save();ctx.translate(x+i*38,y-k*5);ctx.scale(1.14+.36*k,1.14+.36*k);ctx.beginPath();ctx.moveTo(0,12);
  ctx.bezierCurveTo(-25,-2,-10,-16,0,-6);ctx.bezierCurveTo(10,-16,25,-2,0,12);
  ctx.fillStyle=i<health?'#ff7583':'#794566';ctx.fill();ctx.strokeStyle=i<health?'#ffb393':'#906786';ctx.lineWidth=1.1;ctx.stroke();
  if(i<health)disk(-6,-4,2.2,'#ffdeda');ctx.restore()
 }
}
function progressBar(){
 const L=route(level),age=tm-L.start,gate=seq.find(e=>e.kind==='gate'&&!e.done);
 const top=soft()?1:settle(clamp(age/.48));
 ctx.save();ctx.translate(0,-(1-top)*115);
 rect(38,31,299,91,35,'#181935cc','#ffdc9c65',1.7);
 stamp(L.icon,92,78,69,.05*sin(clock*1.43));
 text(trial?'试飞  ·  '+Math.ceil(max(0,L.end-tm))+' 秒':pad(level+1)+'  '+L.name,141,60,22,cream,700,'left');
 hearts(155,94);
 rect(399,39,771,54,27,'#171738db','#fff7b93d',1.5);
 let hit=bump('gate',.5),done=through>=L.goal;
 if(done&&bump('goal',1.06)>0)glow(464,65,102,'#65fffc',.72*bump('goal',1.06));
 halo(437,66,13+5*hit,done?cyan:gold,0,5);star(447+hit*4,56-hit*5,7+hit*4,cream,.3+hit);
 text(done?'✓ '+through:through+' / '+L.goal,463,66,24+3*hit,done?cyan:cream,800,'left');
 const vx=568,w=410,u=clamp(age/(L.end-L.start));
 rect(vx,62,w,8,4,'#ffffff3d');if(u>.01)rect(vx,62,w*u,8,4,gradient(vx,0,vx+w,0,[gold,'#fff6c8',cyan]));
 for(let e of seq)if(e.kind==='gate'){
   let p=vx+w*(e.t-L.start)/(L.end-L.start),tint=e.done?e.got?'#e7fff6':'#ff9085':e.letter?cyan:'#ffdc8b';
   if(e.letter)star(p,66,10,tint,0,4,.54,'#32223d',1.75);
   else disk(p,66,e===gate||e.got?5:3.75,tint,'#54395c',1.5);
 }
 star(vx+w*u,66,14,cream,tm*.7);
 let score=bump('score');stamp('gold0',1036,66,38+score*10,.2*score);
 text(fmt(scoreValue),1146,66,24,score>.35?'#ffeb93':cream,700,'right',sans);
 if(chain>1){
   let k=bump('chain',.55);
   ctx.save();ctx.translate(1268,66-3*k);
   const w=chain<10?124:141;
   rect(-w/2,-23,w,46,23,'#361e43ca','#ffd39186',1.65);
   glimmer(0,0,w,46,(clock-pulses.chain)/.57,.33);
   text(chain+' 连环',0,1,23+4*k,'#ffe494',800);
   if(k>0)for(const s of [-1,1])star(s*(w/2+8*k),-2,11*k,cream,tm);
   ctx.restore()
 }
 tools(false);ctx.restore();
 shineHUD();
 const x=1482,y=782,ready=charge===0;
 target(x,y,157,157,guard);
 const cast=bump('cast',.42),charged=bump('ready',.65);
 ctx.save();ctx.translate(x,y);
 if(ready&&!soft()){
    glow(0,0,97,'#62fbff',.22+.11*sin(tm*3.5));
    let a=tm*1.43;star(67*cos(a),67*sin(a),9,cream,a);
 }
 if(cast+charged>.01){
    let k=charged||cast;
    ctx.save();ctx.globalAlpha*=k;halo(0,0,70+22*k,cyan,0,3);ctx.restore()
 }
 ctx.scale(1+.065*charged-.074*cast,1+.065*charged-.074*cast);
 disk(0,0,65,shield>0?'#147c89e8':'#102242e8',ready?'#8ff6fc':'#8e92becc',3);
 halo(0,0,57,ready?'#56d8da':'#8af7fd',0,5,-pi*.5,-pi*.5+(1-charge/5)*TAU);
 if(ready||shield>0)uiIcon('shield',0,-13,1.53,cyan);
 else text(charge.toFixed(1),0,-12,29,cream);
 text(shield>0?'保护中':ready?'护盾':'充能中',0,23,19,cream,700);
 if(control!=='touch')text('SPACE',0,84,16,cream,700,'center',latin,'#221e43',4);
 ctx.restore();
 if(age<2.65){
  let a=smo(.07,.39,age)*smo(2.65,2.15,age);
  ribbon(800,171-(soft()?0:27*(1-a)),490,90,(trial?'30 秒   ':level>firstLevel?'抵达  ':'第 '+(level+1)+' 关    ')+L.name,L.tip,a)
 }
 const cue=(str,width,a,teal=false,mail=false)=>{
   let y=839+(soft()?0:26*(1-a));ribbon(800,y,width,58,mail?'       '+str:str,'',a,teal);
   if(mail){ctx.save();ctx.globalAlpha*=a;envelope(800-width*.5+88,y,.72);ctx.restore()}
 };
 if(banner&&tm-banner.start<1.95){
   let a=tm-banner.start;
   cue('收到了回忆来信  +500',426,smo(0,.19,a)*smo(1.95,1.59,a),true,true)
 }else if(gate&&gate.letter&&gate.t-tm<3.5&&gate.t-tm>.12){
   let a=gate.t-tm;
   cue('穿过薄荷色星环，收下回忆来信',516,smo(3.5,3.21,a)*smo(.12,.44,a),true,true)
 }else if(level===0&&age<6.36){
   cue(control==='touch'?'拖动画面驾驶  ·  轻点右下角开盾':'鼠标移动  /  方向键驾驶      ·      空格开启护盾',635,smo(.46,.82,age)*smo(6.36,5.96,age))

 }else if(level===0&&age>=19.5&&age<=24){
   cue('小心红色刺球   ·   躲开它，或开启护盾',562,smo(19.5,19.81,age)*smo(24,23.63,age))
 }else if(L.end-tm<2.25){
   cue(trial?'试飞即将结束   ✦   '+through+' 枚星环':done||data.easy?'航线已点亮   ✦   '+through+' 枚星环':'需要 '+L.goal+' 枚星环',420,smo(2.25,1.96,L.end-tm)*smo(0,.3,L.end-tm))
 }else if(done&&clock-pulses.goal<2.22){
   let k=clock-pulses.goal;cue('本关目标达成',300,smo(0,.28,k)*smo(2.22,1.91,k),true)
 }
}
function playScene(withUI=true){
 ctx.save();
 if(shake>0)ctx.translate(13*sin(104*clock)*shake/.35,12*cos(119*clock)*shake/.35);
 scenery(tm,route(level));showObjects();plane();foreground();effects();ctx.restore();
 if(shake>0){ctx.fillStyle='rgba(238,45,58,'+shake*.58+')';ctx.fillRect(0,0,W,H)}
 if(withUI)progressBar()
}


function scoreStars(x,y,n,size=33){
 for(let i=0;i<3;i++){
    let a=x+size*2.26*(i-1),b=y+abs(i-1)*size*.36;
    const v=ramp(.22+x*.00023+.087*i,.39);
    ctx.save();
    if(i<n){
      let z=1+.26*sin(v*pi);ctx.translate(a,b);ctx.scale(z,z);ctx.translate(-a,-b);
      if(v>0&&v<1)glow(a,b,size*2.12,'#ffd370',sin(v*pi)*.87);
    }
    star(a,b+3,size,'#321e33',.06*(i-1),5,.55);
    star(a,b,size,i<n&&v>0?'#ffd070':'#554968',.06*(i-1),5,.55,i<n&&v>0?'#fff4b8':'#8e7f9d',1.5);
    if(i<n&&v>0)star(a-5,b-5,size*.36,cream);ctx.restore()
 }
}
function menuMap(){
 sky('sky',0,0);stars(clock);comet(clock);
 ctx.fillStyle='#11162f4d';ctx.fillRect(0,0,W,H);
 circleButton('back',77,69,leave);mailButton(142,70,'map');
 spaced('THE  STAR  MAP',800,77,20,6,gold);
 text('航 线 图',800,148,52,cream,800,'center',song);
 circleButton(data.audio?'music':'off',1525,63,mute);
 const pos=routes.map((e,i)=>[204+298*i,374+57*cos(i*2.734+1.07)+8*sin(clock*1.61+i)]);
 ctx.save();ctx.setLineDash([3,12]);ctx.lineCap='round';ctx.lineDashOffset=soft()?0:-clock*22;
 for(let i=1;i<5;i++){
  ctx.globalAlpha=smo(0,1,ramp(.075*i,.34));ctx.beginPath();let [x,y]=pos[i-1],[a,b]=pos[i];
  ctx.moveTo(x,y);ctx.bezierCurveTo(x+139,y-92,a-140,b+87,a,b);ctx.lineWidth=4;ctx.strokeStyle=i<data.open?'#ffdc91':'#88839e';ctx.stroke();
  if(i<data.open&&!soft()){
    let t=mod(clock*.38-i*.35,1),q=1-t;
    const sx=x*q**3+3*t*q*q*(x+139)+3*q*t*t*(a-140)+a*t**3;
    const sy=y*q**3+3*t*q*q*(y-92)+3*q*t*t*(b+87)+b*t**3;
    glow(sx,sy,32,'#ffcd64',.9);star(sx,sy,11,cream,clock)
  }
 }ctx.restore()
 for(let i=0;i<5;i++){
   let [x,y]=pos[i],open=i<data.open,L=routes[i];
   let on=target(x,y+36,273,375,open?()=>start(i):()=>notice('先点亮上一段航线'));
   let k=tween('route'+i,on?1:0);
   arrive(x,y,.04+.066*i,.43,54,.27);if(!open)ctx.globalAlpha*=.53;
   glow(x,y,167,L.color,.25+.24*k);halo(x,y,116+k*8,open?'#fcd988a1':'#7c7997',-.29,2,0,TAU,.73);
   stamp(L.icon,x,y,176+25*k+(i===4?29:0),.12*sin(.9*clock+i));
   if(open){
      const a=(soft()?1:clock*.88)+2*i,dx=cos(a)*(116+8*k),dy=sin(a)*(116+8*k)*.73;
      star(x+dx*cos(.29)+dy*sin(.29),y-dx*sin(.29)+dy*cos(.29),9+6*k,cream,a)
   }
   if(!open){disk(x,y,31,'#141534e6','#ffeed67c',1.8);uiIcon('lock',x,y,1.31,cream)}
   text('0'+(i+1)+'   '+L.name,x,y+139,25,open?cream:'#d7d2f7',700);
   scoreStars(x,y+194,data.stars[i],16);
   if(data.letters[i])envelope(x+87,y-68-(soft()?0:4*sin(clock*2.8+i)),.73);
   if(open&&data.best[i]>0)text('最佳   '+fmt(data.best[i]),x,y+243,20,gold,500);
   ctx.restore()
 }
 pill(800,748,350,68,data.easy?'轻松模式  ·  开':'轻松模式  ·  关',()=>{data.easy=!data.easy;save()},false);
 text(data.easy?'自动补充爱心，穿环不限数量，适合慢慢欣赏。':'选择已点亮的星球出发。穿过指定数量的星环，解锁下一关。',800,831,22,'#ffedcf',500);
 if(!persist)text('此浏览器只保存本次进度',1300,826,20,gold)
}
function tutorial(){
 sky('ocean');stars(clock);ctx.fillStyle='#1817306b';ctx.fillRect(0,0,W,H);
 arrive(800,452,0,.4,51,.08);
 rect(203,65,1194,772,57,'#151832e9','#d2a8749c',2.8);
 spaced('FLIGHT  NOTES',800,138,20,6,gold);
 text('小兔飞行手册',800,201,48,cream,800,'center',song);
 let list=[
 ['ship16','操控飞船','移动鼠标、按方向键或 WASD。在触屏上，按住并拖动。'],
 ['gold3','穿过金环','船心的小星从环里穿过就好。贴近中心掠过，还能多拿分。'],
 ['burn2','躲开刺球','船两旁泛红时记得闪开。按空格、右键或轻点护盾防护。'],
 ['cup','补充甜茶','捡到热茶或每连穿四环，恢复一颗心。热茶还能立即充满护盾。'],
 ['c1','点亮航线','过关得一星，穿过八成星环得两星，全穿且无伤得三星。']
 ];
 list.forEach(([im,name,body],i)=>{
    let y=300+i*85;arrive(800,y,.05+i*.038,.38,17,.025);
    stamp(im,310,y,68,.087*sin(clock+i));text(name,379,y,26,gold,700,'left');
    text(body,530,y,23,cream,500,'left');
    if(i<4)line(365,y+42,1305,y+42,'#ffdf991f',1.5);ctx.restore()
 });
 pill(800,734,292,70,'知道了',()=>screen(infoBack),true);
 text('Mili《UFO》非官方同人游戏    ·    含 AI 生成内容',800,803,17,'#ebc3a5',500);
 ctx.restore();
}
function panel(lost){
 if(mode==='pause'&&resumeMode==='won')ending(false);else playScene(false);
 ctx.save();ctx.globalAlpha*=smo(0,.6,ramp(0,.32));ctx.fillStyle='#0b11279f';ctx.fillRect(0,0,W,H);ctx.restore();
 arrive(800,450,0,.35,32,.1);
 rect(406,99,788,705,62,'#1e1c3ced','#f3cf9b9a',2.7);
 rect(417,110,766,683,52,null,'#ebd3a337',1.1);
 const done=mode==='debrief';
 if(done)stamp('c0',800,199,148,clock*.24);
 else if(lost)stamp('cup',800,194,131,.09*sin(clock));
 else stamp('ship1',800,207+8*sin(clock*2),164,.096*sin(clock));
 text(done?'蜜橙试飞完成':lost?'歇一会儿，再出发':'飞行暂停',800,318,47,cream,700,'center',song);
 text(done?'穿环  '+through+' / 9     ·     最长连环  '+maxChain+'     ·     碰撞  '+stageHits+' 次':lost?why:(trial?'试飞':pad(level+1))+'  '+route(level).name+'   ·   '+through+' 枚星环   ·   '+fmt(run)+' 分',800,391,25,gold,600);
 pill(800,493,393,80,done?(data.open>1&&!data.stars[4]?'继续航程':'开始飞行'):lost?'重试本关':'继续飞行',done?beginTrip:lost?retry:resume,true,lost?'retry':'go');
 pill(645,605,259,65,trial?'重新试飞':lost?'轻松重试':'重试本关',lost?()=>{data.easy=true;save();retry()}:retry,false,lost?'shield':'retry');
 pill(955,605,259,65,'航线图',goMap,false,'map');
 circleButton('home',700,723,leave);circleButton(data.audio?'music':'off',800,723,mute);
 circleButton('help',900,723,()=>help(mode));ctx.restore()
}
// From the last gate to the two cups of tea. The five stations double as chimes.
const chimed=new Set();
function strike(i,x,y){
 if(mode!=='won')return;
 pulse('key'+i);
 const hz=[392,440,493.883,587.33,659.26][i];
 ding(hz,.97,.128);ding(hz*2.008,.55,.024,.008);
 if(!soft())spray(x,y,routes[i].color,18,160);
 if(chimed.has(i))return;
 chimed.add(i);
 if(chimed.size===5){
   pulse('duet');
   if(!soft()){spray(805,292,gold,41,348);spray(802,290,cyan,36,258)}
   for(let j=0;j<4;j++)ding(hz*[.5,1,1.5,2][j],1.3,.05,.096*(j+1))
 }
}
function showResult(){
 restMusic(tm<243?.95:.09);screen('result');
 if(tm<243)ding(659,.91,.044,.53)
}
function encore(){
 chimed.clear();screen('won');tm=208;drift=0;lastAudioPosition=-1;fx=[];flash=0;playMusic(tm,.93)
}
function twilight(t){
 sky('sky',sin(t*.17)*17,6*cos(t*.23));
 glow(823,450,905,'#884387',.48);
 glow(92,728,658,'#2f9dc4',.42);stars(t,.69);
 for(let i=0;i<7;i++){
   const a=i*2.394+t*.083;
   stamp('cloud'+(2+i%2),-79+i*306+55*sin(a),932+64*sin(a*2),733,.09*cos(a),.4)
 }
}
function firework(x,y,r,k,tint,idx){
 if(k<=0||k>=1||soft())return;
 let v=1-(1-k)**3;
 ctx.save();ctx.globalAlpha*=smo(1,.39,k);
 glow(x,y,r*1.25,tint,.39*(1-v));
 for(let j=0;j<32;j++){
   const angle=TAU*j/32+idx,rad=r*(.74+.26*sin(j*43+idx)),h=rad*v,tail=rad*max(0,v-.19*(1-k)),dx=cos(angle),dy=sin(angle),fall=113*k*k;
   const c=j%3===0?cream:tint;
   line(x+dx*tail,y+dy*tail+fall*.82,x+dx*h,y+dy*h+fall,c,1.4+.7*(j%2));
   star(x+dx*h,y+dy*h+fall,(j%3===0?11:4)*(1-.58*k),c,angle+2*k)
 }
 ctx.restore()
}
function finaleLights(u){
 if(soft())return;
 for(let i=0;i<60;i++){
    const k=mod(u*.12+i*.419,1),x=mod(i*519.14+54*sin(u*1.27+i),1680)-40;
    let y=-38+970*k,theta=i*1.133+u*3;
    ctx.save();ctx.translate(x,y);ctx.rotate(.53*sin(theta));
    ctx.globalAlpha*=min(1,4*k,5-5*k)*.77;
    rect(-3,-7,6,15*abs(cos(theta))+.6,1.5,[gold,'#ed8193',cream,cyan][i%4]);
    ctx.restore()
 }
}
// Generated from the 14 world-space lyric cues. Use song seconds, even on replay.
const LA_CUES=[224.0,225.495,225.995,227.0,227.995,228.99,229.995,232.005,233.5,234.0,235.0,235.995,236.995,237.99];
function codaPose(at,actor){
 let delta=99;
 for(let i=actor;i<LA_CUES.length;i+=2){
   let dt=at-LA_CUES[i];
   if(abs(delta)>abs(dt))delta=dt
 }
 const leap=smo(-.118,.075,delta)*smo(.406,.075,delta);
 const note=smo(-.015,.031,delta)*smo(.413,.091,delta);
 const phase=clamp(round((delta+.15)*40),0,23);
 return {phase:phase+24*actor,leap,note}
}
function concert(u,withUI){
 const t=u-16,join=smo(30.66,32.48,u),go=smo(34.3,37,u);
 const x=800+338*go,y=433+12*go,scale=639+42*join+49*go;
 ctx.save();ctx.globalAlpha*=smo(13.9,16,u);
 glow(x,y,573,'#c16571',.32);
 for(let i=0;i<7;i++){
    if(i===3)continue;const h=69+54*(i%2)+sin(t*1.44+i)*9;
    let px=65+245*i;
    line(px,-6,px,h,'#ffdf934e',1.4);
    stamp(i%3?'gold0':'cherry',px,h,52,.19*sin(t+i))
 }
 for(let i=0;i<LA_CUES.length;i++){
   const k=(208+u-LA_CUES[i])/2.21;
   if(k>0&&k<1)firework(i%2?1270+76*sin(i*51):295+91*cos(i*5.8),283+108*sin(i*3.68),157+53*sin(i),k,[gold,cyan,rose,'#e3bfff'][i%4],i)
 }
 if(join<1){
  ctx.save();ctx.globalAlpha*=1-join;
  stamp('carousel',x,y,scale);
   // Minimal motion keeps the mouth and the note, suppressing the jump.
   const quiet=soft();
   for(let j=0;j<2;j++){
     const s=j?1:-1,{phase,leap,note}=codaPose(208+u,j);
     const lift=quiet?0:leap;
     const px=800+s*(118-29*join+7*sin(.5*pi*t)),fy=556;
     ctx.save();ctx.translate(px,fy);ctx.scale(1,.235);disk(0,0,84-15*lift,'#12274172');ctx.restore();
     const tilt=quiet?0:.028*s*sin(pi*t)-.037*s*lift;
     stamp('jump'+phase,px,438-lift*72+(quiet?0:3.9*sin(t*TAU+j)),307,tilt);
     if(note>.005){
       const nx=800+s*245,ny=281-lift*72;
       glow(nx,ny,57,j?cyan:gold,.56*note);
       stamp('note',nx,ny,58,.22*s*sin(t*3.6),note)
     }
   }
  ctx.restore()
 }
 if(join>0){
    stamp('curtain'+mod(floor(clock*8),30),x,y,scale,0,join);
    if(!soft())finaleLights(t)
 }
 ctx.save();ctx.globalAlpha*=1-go;
 let label=chimed.size===5?'听，是我们一起写的和弦':join>.5?'茶刚好，够两个人喝。':'欢迎回家';
 text(label,800,81,40,cream,700,'center',song,'#2a1b4c',6);
 for(let j=0;j<5;j++){
    const px=800+(j-2)*147,py=770+10*cos(j*1.51);
    const k=bump('key'+j,.6),lit=chimed.has(j);
    if(lit||k)glow(px,py,83,routes[j].color,.52+.23*k);
    disk(px,py,45+4*k,'#181934e4',lit?gold:'#ffdda897',lit?3:1.8);
    stamp(routes[j].icon,px,py-9*k,(j===4?87:69)+13*k);
    disk(px+32,py+31,14,lit?gold:'#483955',cream,1);
    text(String(j+1),px+32,py+31,16,lit?ink:cream,700,'center',latin)
 }
 text(chimed.size===5?'五颗星球都响过了。':'轻点星球，或按 1 – 5 为它们伴奏',800,862,21,cream,500,'center',sans,ink,4);
 ctx.restore();ctx.restore()
}
function ending(withUI=true){
 const u=max(0,tm-208);
 twilight(clock);
 if(u<7.6){
   let k=ease(u/6.4);
   ctx.save();ctx.globalAlpha*=1-smo(5.32,7.53,u);
   stamp('empty',824,860+258*k,1084,-.08);
   for(let i=0;i<5;i++){
     const a=i*pi/4-.53+.27*u,px=800+575*cos(a),py=436+231*sin(a);
     if(sin(a)<.76)stamp(i===4?'moon':routes[i].icon,px,py,108+.13*py,.16*sin(u+i),smo(.76,.32,sin(a))*.66)
   }
   const x=800+sin(u*1.4)*76,y=421+53*cos(1.63*u);
   vapor(x-79,y+144,1.15,clock);vapor(x+79,y+144,1.15,clock+.5);
   const turn=mod(round(9+9*ease(u/3)),18);
   if(u<3.6)stamp('both'+turn,x,y,412+199*k,.158*sin(u*1.66),smo(3.6,2.94,u));
   stamp('duo',x,y,445+199*k,.087*sin(u*1.68),smo(2.94,3.6,u));
   for(let i=0;i<6;i++)firework(i%2?1226:344,271+119*sin(i*11.2),191,(u-.71-i*.81)/2,i%2?gold:cyan,i);
   text('接到你啦！',800,123,52,cream,700,'center',song,ink,7);
   ctx.restore()
 }
 if(u>=5.35&&u<16.2){
   ctx.save();const a=smo(5.35,7.36,u)*smo(16.15,13.86,u);
   const k=1+.076*smo(6,15,u);
   ctx.globalAlpha=a;ctx.drawImage(assets.tea,800-800*k,448-450*k,W*k,H*k);
   ctx.globalAlpha=a*smo(9.63,10.84,u);
   ctx.drawImage(assets.final,800-800*k,448-450*k,W*k,H*k);
   ctx.globalAlpha=a;
   ctx.fillStyle=gradient(0,510,0,900,['#22133300','#20132cca']);ctx.fillRect(0,510,W,390);
   for(let i=0;i<5;i++){
      const t=smo(6.6+i*.42,7.34+i*.42,u),q=i-2;
      ctx.save();ctx.globalAlpha*=t;
      ctx.translate(800+163*q,705+sin(q*1.7+u*1.8)*5+77*(1-t));ctx.rotate(q*.061);
      rect(-83,-57,166,114,5,'#fff1d1','#bf894c',2);
      ctx.drawImage(assets['letter'+i],-76,-50,152,87);
      star(0,46,7,data.letters[i]?'#d13c4e':'#cc9442',0);
      ctx.restore()
   }
   text(u<10.4?'一共飞过了五片天空。':'原来，你也给我留了一颗樱桃。',800,828,32,cream,700,'center',song,ink,5);
   ctx.restore()
 }
 if(u>13.9)concert(u,withUI);
 effects();if(withUI){
   circleButton(data.audio?'music':'off',1444,63,mute);
   circleButton('pause',1525,63,pause);
   pill(1393,816,242,61,'查看成绩',showResult,false,'go')
 }
}
function ticket(printed=false){
 const starsWon=medals.reduce((n,m)=>n+m.grade,0),gates=medals.reduce((n,m)=>n+m.through,0);
 const total=medals.reduce((n,m)=>n+routes[m.level].way.length,0);
 const tint='#8d3343',pen='#49263b';
 const full=mailCount()===5,all=medals.length===5;
 ctx.save();ctx.translate(423,394);ctx.rotate(-.016);
 ctx.shadowColor='#0b051fe8';ctx.shadowBlur=27;ctx.shadowOffsetY=12;
 rect(-339,-313,678,626,29,gradient(-311,-250,291,329,['#fff1c8','#fff9df','#ffe1ad']),'#ffc775',3);
 ctx.shadowColor='transparent';ctx.shadowBlur=ctx.shadowOffsetY=0;
 rect(-328,-302,656,604,23,null,'#b26b45',1.8);
 rect(-322,-296,644,592,18,null,'#cc9855',.95);
 for(let side of [-1,1]){
   star(285*side,-260,13,'#a95537',0,4,.45);
   star(285*side,257,13,'#a95537',0,4,.45);
   line(130*side,-253,250*side,-253,'#a96a47',1.7)
 }
 spaced('SUGAR  ORBIT',0,-253,20,4,tint,700);
 text('星 糖 航 线',0,-178,63,pen,800,'center',song);
 text(all?'布丁起飞坪     ✦     两个人的家':routes[firstLevel].name+'     ✦     两个人的家',0,-108,24,tint,700);
 ctx.setLineDash([4,8]);line(-314,-67,314,-67,'#c79768',2);ctx.setLineDash([]);
 const seal=printed?1:ramp(1.17,.41);
 if(seal>0){
   const z=1+.8*(1-settle(seal));
   ctx.save();ctx.translate(236,-24);ctx.rotate(.209);ctx.scale(z,z);ctx.globalAlpha*=.88*smo(.08,.65,seal);
   let c='#c4463c';
   halo(0,0,55,c,0,4);halo(0,0,48,c,0,1.6);
   text('到家',0,-1,32,c,800,'center',song);
   for(let j=-1;j<=1;j++){
     star(j*19,-28+3*abs(j),j===0?8:4,c,0,5,.5);
     star(j*19,27-3*abs(j),j===0?8:4,c,0,5,.5)
   }
   ctx.restore()
 }
 const score=printed?run:run*ease(ramp(.09,1.22));
 text(fmt(score),0,-9,63,tint,700,'center',latin);
 text((all?'全程':'本次')+'穿环  '+gates+' / '+total+'    ·    星级  '+starsWon+' / '+(medals.length*3)+'    ·    来信  '+mailCount()+' / 5',0,51,22,pen,600);
 for(let i=0;i<5;i++){
   const m=medals.find(m=>m.level===i);
   const x=(i-2)*112,y=128;
   if(!printed)arrive(x,y,.13+.08*i,.49,30,.29);else ctx.save();
   if(!m)ctx.globalAlpha*=.39;
   if(i>0){ctx.setLineDash([3,6]);line(x-77,y,x-46,y,'#b88955',2.6);ctx.setLineDash([])}
   stamp(routes[i].icon,x,y,i===4?100:83);
   for(let j=0;j<3;j++){
     const r=printed?1:settle(ramp(.29+.076*i+.067*j,.37)),got=m&&j<m.grade;
     star(x+(j-1)*24,185+abs(j-1)*3,11*r,got?'#ee9e26':'#e3c79a',0,5,.52,got?'#b3662b':'#cba278',1.25);
   }
   ctx.restore()
 }
 text(full?'「你在的地方，就是家。」':'「下次也一起，去星星上喝茶吧。」',0,254,25,tint,700,'center',song);
 ctx.restore()
}
function award(printed=false){
 const t=printed?3:clock;
 twilight(t);if(!printed)comet(clock);
 const x=1143,y=433+(printed?0:6*sin(clock*1.51));
 glow(x,y-66,538,'#bf725b',.46);
 for(let i=0;i<58;i++){
    let a=i*2.3999+t*.089,r=341+86*sin(i*12.272);
    const px=x+r*cos(a),py=y+r*.91*sin(a);
    star(px,py,4+3.2*(i%4),i%3===0?gold:cream,2*a,4,.3)
 }
 if(!printed)for(let i=0;i<5;i++)firework(970+i*99,181+109*cos(i*3.1),129,(screenAge-.1-i*.32)/2.18,[gold,cyan,rose][i%3],i);
 stamp(printed?'keepsake':'curtain'+mod(floor(clock*8),30),x,y,754);
 if(printed)ctx.save();else arrive(424,396,.02,.77,96,.12);
 ticket(printed);ctx.restore();
 if(printed){
   ctx.fillStyle=gradient(0,729,0,900,['#10112b00','#10112bc2']);ctx.fillRect(0,729,1600,180);
   spaced('TICKET   N°   '+String(run).padStart(6,'0')+'    /    '+(data.easy?'PICNIC':'STARRY')+'   CLASS',420,792,18,2,cream);
   text('小兔和黑猫都到家了',1142,807,33,cream,700,'center',song);
   text('Mili   ·   Unidentified Flavourful Object     /     非官方同人作品',420,839,17,'#ffe3ba',500)
 }
}
function souvenir(){
 const c=document.createElement('canvas');c.width=2560;c.height=1440;
 const prev=ctx;
 try{
   ctx=c.getContext('2d',{alpha:false});ctx.scale(1.6,1.6);award(true)
 }finally{ctx=prev}
 try { c.toBlob(blob=>{
   if(!blob){notice('浏览器未能生成纪念票');return}
   const a=document.createElement('a');
   a.href=URL.createObjectURL(blob);a.download='星糖航线-回家纪念票-'+run+'.png';
   document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(a.href),60000);
   notice('纪念票已生成   ✦   请查看浏览器下载',2.25);arpeggio()
 },'image/png') } catch (error) {
   if(error.name!=='SecurityError')throw error;
   notice('请用本地服务器或原单文件版保存纪念票',4)
 }
}
function result(){
 award();
 pill(232,795,302,74,'保存纪念票',souvenir,true);
 pill(502,795,188,63,'再飞一次',()=>start(0),false,'retry');
 pill(691,795,157,63,'航线图',goMap,false,'map');
 pill(992,817,226,61,'重温尾声',encore,false,'go');
 mailButton(1142,817,'result');
 circleButton('home',1525,64,leave);
 circleButton(data.audio?'music':'off',1444,64,mute)
}

function envelope(x,y,k){
 ctx.save();ctx.translate(x,y);ctx.scale(k,k);
 rect(-29,-19,58,38,5,'#fff1bf','#5a3350',2.8);
 line(-28,18,0,-4,'#ca8a60',2);line(28,18,0,-4,'#ca8a60',2);
 line(-28,-17,0,5,'#b65b46',3.6);line(28,-17,0,5,'#b65b46',3.6);
 disk(0,3,9,'#ba354d','#f9bb82');star(0,3,6,'#ffd992',.0,5,.52);ctx.restore()
}
function openMail(back){
 albumBack=back;albumIndex=data.letters.findIndex(x=>x);
 if(albumIndex===-1)albumIndex=0;
 if(mailCount()===5)albumIndex=5;
 screen("mail")
}
function mailbox(){
 sky('sky');stars(clock);comet(clock);
 circleButton('back',79,70,()=>screen(albumBack));
 spaced('LETTERS  FROM  ORBIT',800,70,21,5,gold);
 text('回忆信箱    '+mailCount()+' / 5',800,130,41,cream,700,'center',song);
 let i=albumIndex,m=letters[i],opened=data.letters[i]||(i===5&&mailCount()===5);
 const u=soft()?1:clamp((clock-flipTime)/.45),f=settle(u);
 ctx.save();ctx.globalAlpha*=smo(0,.27,u);
 ctx.translate(800+flipDir*113*(1-f),455+31*(1-f));ctx.rotate(-.014+.065*(1-f)*flipDir);
 ctx.scale(.83+.17*f,.94+.06*f);
 ctx.shadowColor='#080a2577';ctx.shadowBlur=26;ctx.shadowOffsetY=20;
 rect(-555,-253,1110,506,14,'#fff2d0');ctx.shadowColor='transparent';
 rect(-542,-240,1084,480,9,null,'#c6905b',2);
 ctx.save();rect(-506,-189,566,319,7,'#372848');ctx.clip();
 if(opened){ctx.drawImage(assets[i===5?'tea':'letter'+i],-506,-189,566,319)}
 else{
   ctx.drawImage(assets.sky,-506,-189,566,319);
   stamp(routes[i].icon,-224,-26,261,-.094,.58);
   disk(-222,-21,39,'#101530bc','#fff3be');uiIcon('lock',-222,-21,1.27,cream)
 }
 ctx.restore();
 spaced(i===5?'THE  SECRET  RECIPE':'POSTCARD   N°  0'+(i+1),-224,180,19,4,'#9c5a3b');
 line(98,-182,98,182,'#bd886b85',2);
 for(let j=0;j<4;j++)line(138,22+52*j,504,22+52*j,'#ba765136',1.5);
 if(u<1){ctx.save();ctx.globalAlpha*=sin(u*pi)*.34;const v=mix(-610,620,u);
   ctx.fillStyle=gradient(v-85,3,v+29,-27,['#fffefa00','#fffcf399','#fffff200']);
   ctx.fillRect(-541,-241,1082,482);ctx.restore()}
 envelope(452,-155,1.03);star(159,-150,16,'#d48e43');
 text(opened?m[0]:routes[i].name,139,-89,34,'#742c32',700,'left',song);
 let msg=opened?m.slice(1):['穿过第 '+(i+1)+' 关的薄荷色星环，','就能拿到这封信。'];
 for(let j=0;j<2;j++)text(msg[j],139,-1+j*52,21,'#602e34',600,'left',song);
 text(opened?(i===5?'小黑猫和小兔':'小兔寄给你'):'等你来拆',488,151,24,'#a5514a',600,'right',song);
 ctx.restore();
 let n=mailCount()===5?6:5;
 for(let j=0;j<n;j++){
    let x=800+(j-(n-1)/2)*110;let on=target(x,795,93,90,()=>{if(albumIndex!==j){flipDir=j>albumIndex?1:-1;flipTime=clock;albumIndex=j;ding(660+j*82)}});
    let k=tween('stamp'+j,on||j===i?1:0);ctx.save();ctx.translate(0,-7*k);
    disk(x,795,40,j===i?'#684663':on?'#534867':'#171c3cbc',j===i?gold:'#8c7894',2);
    stamp(j===5?'twotea':routes[j].icon,x,795,61,0,data.letters[j]||j===5?1:.43);
    if(data.letters[j]||j===5)star(x+24,771,10,cream);ctx.restore()
 }
 text(mailCount()===5?'五封来信已收齐，最后一张是给你的。':'收齐五封信，会多出一张特别的明信片。',800,868,19,cream,500)
}
function mailButton(left,y,back){
 let on=target(left+127,y,239,62,()=>openMail(back));
 rect(left,y-30,250,60,30,on?'#5b4460':'#191934db','#efcd937d',2);
 let k=tween('mail'+left,on?1:0);
 ctx.save();ctx.translate(left+40,y);ctx.rotate(soft()?0:(.06+.14*k)*sin(clock*3.5));envelope(0,0,.70+k*.13);ctx.restore();text('回忆信箱  '+mailCount()+'/5',left+148,y,21,cream,600)
}


function drag(e,p){
 if(mode!=='play')return;
 if(e.pointerType==='touch'){
    if(e.pointerId!==touchID)return;
    if(lastInput){let g=pilot.goal||pilot;pilot.goal={x:clamp(g.x+(p.x-lastInput.x)*1.12,105,1495),y:clamp(g.y+(p.y-lastInput.y)*1.12,146,715)}}
    lastInput=p
 }else {pilot.goal={x:clamp(p.x,105,1495),y:clamp(p.y,146,715)}}
}
function back(){
 if(mode==='mail')screen(albumBack);else if(mode==='map'||mode==='debrief')leave();else if(mode==='help')screen(infoBack);else if(mode==='pause')resume();else if(mode==='lost'||mode==='result')goMap();else pause()
}
cv.addEventListener('pointerdown',e=>{
 e.preventDefault();if(mode==='loading')return;let p=point(e);control=e.pointerType==='touch'?'touch':'mouse';soundOn();
 if(e.button===2){guard();return}
 let b=find(p);
 if(b){ding(710,.13,.088);b.act();return}
 if(mode==='won'){strike(clamp(p.y>668?round((p.x-800)/147)+2:floor(p.x/320),0,4),p.x,p.y);return}
 if(mode==='play'){
  if(e.pointerType==='touch'){
   if(touchID!==null){guard();return}
   touchID=e.pointerId;lastInput=p;cv.setPointerCapture(e.pointerId);
  }else drag(e,p)
 }
});
cv.addEventListener('pointermove',e=>{
 let p=point(e);hover=p;
 if(e.pointerType!=='touch'&&find(p)){cv.style.cursor='pointer';if(mode==='play'&&p.y>127&&p.y<745)drag(e,p);return}
 cv.style.cursor=mode==='play'?'none':'default';drag(e,p)
});
for(let ev of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(ev,e=>{
 if(e.pointerId===touchID){touchID=null;lastInput=null;if(e.type==='pointercancel')pilot.goal=null}
});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerleave',()=>hover={x:-1000,y:-1000});
addEventListener('keydown',e=>{
 if(mode==='loading'||e.ctrlKey||e.altKey||e.metaKey)return;
 if(['Space','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Enter','KeyP','Escape'].includes(e.code))e.preventDefault();
 keys[e.code]=true;if(e.repeat)return;soundOn();
 if(e.code==='KeyM'){mute();return}
 if(e.code==='KeyF'){fullscreen();return}
 if(e.code==='Escape'){back();return}
 if(e.code==='KeyP'){mode==='pause'?resume():pause();return}
 if(mode==='home'&&e.code==='KeyT'){tryFlight();return}
 if(e.code==='KeyR'&&['play','pause','lost','debrief'].includes(mode)){retry();return}
 if(e.code==='KeyH'&&mode==='home')help('home');
 if(e.code==='KeyL'&&mode==='home')goMap();
 if(mode==='won'&&/^Digit[1-5]$/.test(e.code)){
   const i=Number(e.code.slice(-1))-1;strike(i,800+(i-2)*147,756);return
 }
 if(mode==='map'&&/^Digit[1-5]$/.test(e.code)){
   const k=Number(e.code.slice(-1))-1;
   if(k<data.open)start(k);else notice('先点亮上一段航线');return
 }
 if(e.code==='Space'||e.code==='Enter'){
    if(mode==='home'||mode==='debrief')beginTrip();
    else if(mode==='play')guard();
    else if(mode==='mail')screen(albumBack);
    else if(mode==='map')start(data.open-1);
    else if(mode==='help')screen(infoBack);
    else if(mode==='lost')retry();
    else if(mode==='pause')resume();
    else if(mode==='won')showResult();
    else if(mode==='result')goMap()
 }
});
addEventListener('keyup',e=>{delete keys[e.code]});
addEventListener('blur',()=>{keys={};pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
let last=0;
function render(){
 buttons=[];ctx.setTransform(cv.width/1600,0,0,cv.width/1600,0,0);
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.imageSmoothingEnabled=true;ctx.lineCap='round';ctx.lineJoin='round';
 if(mode==='home')home();
 else if(mode==='map')menuMap();
 else if(mode==='mail')mailbox();
 else if(mode==='play')playScene();
 else if(mode==='help')tutorial();
 else if(mode==='won')ending();
 else if(mode==='result')result();
 else panel(mode==='lost');
 if(flash>0&&!soft()){ctx.save();ctx.globalAlpha=clamp(flash*.63);const g=ctx.createRadialGradient(800,420,180,800,420,1010);g.addColorStop(0,'#ffe69c00');g.addColorStop(1,'#ffd278cc');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.restore()}
 reveal();
 if(messageUntil>clock){
   let k=min(1,(messageUntil-clock)*3);
   ctx.save();ctx.globalAlpha=k;rect(480,221,640,67,30,'#261e40ef','#ffd194aa',2);text(message,800,255,24,gold);ctx.restore()
 }
}
function frame(t){
 dt=clamp((t-last)/1000,0,.115);last=t;update(dt);render();requestAnimationFrame(frame)
}


async function boot(){
 let done=0;const bar=document.querySelector('#load em'),n=Object.keys(ART).length;
 await Promise.all(Object.keys(ART).map(name=>new Promise((ok,fail)=>{
 let im=new Image();assets[name]=im;
 im.onload=()=>{bar.style.width=100*(++done)/n+'%';ok()};im.onerror=()=>fail(new Error('图片加载失败 '+ART[name]));im.src=ART[name]
 })));
 document.getElementById('load').style.display='none';screen("home");cv.focus({preventScroll:true});
 last=performance.now();requestAnimationFrame(frame)
}
boot().catch(e=>{console.error(e);document.getElementById('load').innerText=(e.message||'星图加载失败')+'。请完整解压并保留 assets 目录。'});
})();

'use strict';
const $ = id => document.getElementById(id);
// A failed audio download must not block launching, landing or resetting.
const sound=window.odysseyAudio || {
  start(){},engine(){},note(){},chime(){},win(){},pause(){},resume(){},toggle(){return true},
  say(key){$('live').textContent=scripts[key]},
  afterFact(key){this.say(key)},
  clear(){$('live').textContent=''},
  quietFlight(){this.clear()}
};
if(!window.odysseyAudio){
  $('soundBtn').hidden=true;
  $('fact').disabled=true;
  $('fact').querySelector('svg').style.display='none';
}
const canvas = $('scene'), c = canvas.getContext('2d');
const sky=$('sky');
let skyDirty=true;
const TAU = Math.PI * 2;
const clamp = (n,lo=0,hi=1) => Math.max(lo, Math.min(hi,n));
const ease = n => (n=clamp(n), n*n*(3-2*n));
const mix = (a,b,t) => a+(b-a)*t;
const coarse = matchMedia('(pointer:coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const art = {};
const resources = ['worlds','kit','space','land','clouds','treasures','open'].map(name => {
  const img = art[name] = new Image();
  if(name==='space'||name==='worlds')img.onload=()=>{skyDirty=true};
  img.src='art/'+name+'.png';
  return img.decode().catch(()=>{});
});
const saveKey='vihaan-odyssey-v1';
const progress={flags:0,candies:0,visits:worlds.map(()=>0)};
let factNumber=0;
const factClip=()=> 'planet'+planet+'-'+factNumber;
try {
  const saved = JSON.parse(localStorage.getItem(saveKey));
  progress.flags = (saved?.flags|0)&255;
  progress.candies = (saved?.candies|0)&255;
  progress.visits=worlds.map(({id})=>Math.max(0,saved?.visits?.[id] | 0));
} catch {}
const has = (kind,i) => !!(progress[kind] & 1<<i);
const total = () => worlds.filter(w=>has('candies',w.id)).length;
function remember(kind) {
  if(kind==='visits')progress.visits[planet]++;
  else progress[kind] |= 1<<planet;
  try { localStorage.setItem(saveKey, JSON.stringify(progress)); } catch {}
  $('total').textContent=total()+' / 8';
}
let W,H,U,dpr,portrait,now=0,age=0,mode='title',planet=2,near=-1,goal=null;
let matched=0,heat=0,repel=0,exited=-1,waiting=0,guideAt=0;
const held=new Set(), particles=[];
let pendingTap=null;
const ship={x:0,y:0,vx:0,vy:0,angle:0,heading:0,spin:0,thrust:0};
const map=[], sun={}, stars=[];
const moveKeys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
const pos = (el,x,y) => {el.style.left=x+'px';el.style.top=y+'px'};
function icon(button,name,label) {
  button.querySelector('use').setAttribute('href','#'+name);
  if(label){button.title=label;button.setAttribute('aria-label',label)}
}
function visible(el,on){$(el).hidden=!on}
function clearInput(){held.clear();pendingTap=null;goal=null}
function setMode(next) {
  mode=next;age=waiting=0;
  $('game').dataset.view=mode;
  const flight=mode==='flight',ground=['landed','code','reward'].includes(mode);
  visible('sky',flight||mode==='descent');
  visible('title',mode==='title'); visible('intro',mode==='intro');
  visible('targets',flight); visible('bag',flight||ground);
  visible('helpBtn',mode==='title'||flight||ground); visible('surface',ground);
  if(mode!=='title')visible('resetNotice',false);
  visible('bottom',flight||ground); visible('leave',mode==='code'||mode==='landed');
  visible('keys',mode==='code'); visible('reward',mode==='reward');
  visible('code',mode!=='reward');
  $('total').textContent=total()+' / 8';
  $('shade').style.opacity='0';
  if(!flight)clearInput();
  if(ground) {
    const w=worlds[planet];
    $('planet').textContent=w.name;
    $('fact').querySelector('span').textContent=w.facts[factNumber];
    $('reward').textContent=w.candy;
    updateCode(); layoutSurface();
  }
  refreshControls();
}
function refreshControls() {
  const flight=mode==='flight';
  const canLand=flight && near>=0;
  visible('hint',flight && !canLand);
  visible('action',canLand||mode==='landed'||mode==='reward');
  const action=$('action');
  if (canLand) {
    icon(action,'rocket');action.querySelector('span').textContent='Land on '+worlds[near].name;
  } else if(mode==='landed') {
    icon(action,'flag'); action.querySelector('span').textContent='Plant your flag';
  } else if(mode==='reward') {
    icon(action,'rocket');action.querySelector('span').textContent='Take off';
  }
  $('hintText').textContent=heat>.1?'Too hot! Cooling down…':coarse?'Tap a planet to fly there':'Fly to a planet';
}
const targets=Array.from({length:9},(_,i)=>{
  const b=document.createElement('button');
  b.setAttribute('aria-label','Fly to '+(worlds[i]?.name||'the Sun'));
  b.onclick=()=>{sound.start(); steer(i)};
  $('targets').appendChild(b);return b;
});
function setupMap() {
  // This compressed map keeps all destinations in sight from the cockpit.
  const points=portrait?
    [[.26,.255,.045],[.72,.267,.064],[.38,.403,.07],[.76,.46,.056],[.207,.593,.108],[.683,.655,.093],[.245,.795,.066],[.8,.828,.064]]:
    [[.145,.443,.029],[.246,.682,.042],[.346,.336,.049],[.471,.595,.037],[.594,.306,.075],[.718,.644,.062],[.817,.319,.045],[.92,.57,.044]];
  Object.assign(sun,portrait?{x:.47*W,y:-.028*H,r:U*.177}:{x:-.09*U,y:H*.516,r:U*.184});
  points.forEach(([x,y,r],i)=>{
    map[i]={x:x*W,y:y*H,r:r*(portrait?Math.min(U,.84*H):U)};
  });
  [...map,sun].forEach(({x,y,r},i)=>{
    const size=Math.max(48,r*(i===5?3.15:2.5));
    pos(targets[i],x,y);
    targets[i].style.width=targets[i].style.height=size+'px';
  });
}
function resize() {
  const oldW=W,oldH=H;
  W=canvas.clientWidth;H=canvas.clientHeight;portrait=W<=H;
  U=portrait?Math.min(W*1.38,H):Math.min(W,H*1.83);
  dpr=Math.min(devicePixelRatio||1,2,2800/Math.max(W,H));
  canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
  sky.width=canvas.width;sky.height=canvas.height;skyDirty=true;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.imageSmoothingQuality='high';
  if(oldW){
    ship.x*=W/oldW;ship.y*=H/oldH;
    ship.vx*=W/oldW;ship.vy*=H/oldH;
    if(goal && goal.id==null){goal.x*=W/oldW;goal.y*=H/oldH}
  }
  setupMap();layoutSurface();
  if(goal?.id!=null)goal=destination(goal.id);
}
function terrain() {
  const ground=portrait?H*.685:H*.757;
  const size=portrait?Math.min(W*1.08,H*.78):Math.min(W,H*1.84);
  const left=portrait?W*.17:W*.192;
  const astronaut=W*(portrait?.375:.387);
  const chest=W*(portrait?.785:.664);
  const chestWidth=size*(portrait?.193:.153);
  const codeX=W*(portrait?.804:.864);
  return {ground,size,left,astronaut,chest,chestWidth,codeX};
}
function layoutSurface() {
  const {ground,chestWidth,chest,codeX}=terrain();
  pos($('code'),codeX,ground-(portrait?chestWidth*1.92:chestWidth*.055));
  pos($('reward'),portrait?W*.715:W*.867, ground - chestWidth*(portrait?2.17:.21));
}
function updateCode() {
  const digits=worlds[planet].code;
  $('code').replaceChildren(...Array.from(digits,(digit,i)=>{
    const s=document.createElement('span');s.textContent=digit;
    s.className=i<matched?'matched':i===matched&&mode==='code'?'lit':'';
    return s;
  }));
  for(const key of $('keys').children)key.classList.remove('guide');
  guideAt=now+3.6;
}
for(const n of '1234567890') {
  const key=document.createElement('button');
  key.textContent=n;key.onclick=()=>digit(n);
  $('keys').appendChild(key);
}
function digit(n) {
  if(mode!=='code')return;
  waiting=0;
  const code=worlds[planet].code;
  if(n!==code[matched]){
    sound.note(330,.055,0,.25);sound.say('key'+code[matched]);guideAt=now;
    $('code').animate([{transform:'translate(-50%,-100%) scale(1.05)'},{transform:'translate(-50%,-100%)'}],{duration:350});
    return;
  }
  sound.chime(matched);matched++;updateCode();
  if(matched<4){sound.say('key'+code[matched]);return}
  const first=!has('candies',planet);
  remember('candies'); setMode('reward');sound.win();
  sound.say('candy'+planet,...(first&&total()===8?['done']:[]),'takeoff');
}
function steer(i) {
  if(mode!=='flight')return;
  if(i===near){land(i);return}
  goal=destination(i);exited=-1;waiting=0;
  sound.chime(0);
}
function destination(i){const p=i===8?sun:map[i];return {x:p.x,y:p.y,id:i}}
let introStage=-1;
function start() {
  if(mode!=='title')return;
  $('launch').blur();
  planet=2;matched=heat=repel=0; particles.length=0;
  introStage=-1;near=-1;
  setMode('intro');$('count').textContent='Ready?';
  sound.start();sound.say('welcome');
}
function beginFlight() {
  sound.engine(0); particles.length=0; near=-1; heat=repel=0;
  // Pick a clear departure lane, including on narrow screens where a
  // straight-up launch can put the rocket over a neighboring planet.
  const p=map[planet],dir=planet>=6?-1:1;
  const heading=portrait?0:dir*Math.atan2(p.r+.047*U,.055*U);
  const offset=portrait?p.r+.063*U:Math.hypot(p.r+.047*U,.055*U);
  let best=-Infinity;
  for(const turn of [0,1,-1,2,-2,3,-3,4]){
    const a=heading+turn*Math.PI/4;
    const x=p.x+offset*Math.sin(a), y=p.y-offset*Math.cos(a);
    let room=Math.min(x,W-x,y,H-y,Math.hypot(x-sun.x,y-sun.y)-sun.r);
    for(const other of map){
      if(other!==p)room=Math.min(room,Math.hypot(x-other.x,y-other.y)-other.r);
    }
    if(room>best){
      best=room;ship.x=x;ship.y=y;ship.angle=ship.heading=a;
    }
    if(room>.065*U)break;
  }
  ship.vx=ship.vy=ship.thrust=ship.spin=0;
  exited=planet;
  const first=mode==='intro';
  setMode('flight');if(first)sound.say('fly');
}
function land(i) {
  if(mode!=='flight'||i<0)return;
  planet=i;matched=0;heat=0;repel=0;
  setMode('descent');sound.clear();sound.chime(1);
}
function touchdown() {
  sound.engine(0);sound.note(105,.2,0,.46);
  const planted=has('flags',planet);
  const visits=progress.visits[planet];
  factNumber=visits%worlds[planet].facts.length;
  remember('visits');
  setMode(planted?'code':'landed');
  sound.say(factClip(),...(planet>3 && visits===0?['sky']:[]),...(planted?['begin','key'+worlds[planet].code[0]]:['flag']));
}
function plant() {
  remember('flags');sound.chime(2);sound.note(1046,.08,.2);
  setMode('code');
  sound.afterFact('planted','key'+worlds[planet].code[0]);
}
function takeoff() {
  if(!['landed','code','reward'].includes(mode))return;
  setMode('ascent');sound.say('launch');
}
function action() {
  sound.start();
  if(mode==='title')start();
  else if(mode==='intro' && age>.5)beginFlight();
  else if(mode==='flight'){
    if(near>=0)land(near);else sound.say('all');
  } else if(mode==='landed')plant();
  else if(mode==='reward')takeoff();
  else if(mode==='code')sound.say('key'+worlds[planet].code[matched]);
}
function approach(i) {
  if(near===i)return;
  near=i;refreshControls();
  if(i>=0){sound.quietFlight();sound.chime(1)}
}
// Integrate toward a requested velocity, including the distance covered during
// the change. A short tap starts braking on release, even on a slow display.
function moveAxis(position, velocity, target, response, dt, low, high) {
  // Gently decelerate before a screen edge. Never store velocity against it.
  target=clamp(target,(low-position)*5,(high-position)*5);
  const change=(target-velocity)*(-Math.expm1(-dt/response));
  const next=position+target*dt-response*change;
  let speed=velocity+change;
  if((next<=low && speed<0)||(next>=high && speed>0))speed=0;
  return [clamp(next,low,high),speed];
}

function turnShip(dx,dy,dt) {
  // Keep the last heading after key-up so the nose finishes even a quick turn.
  if(dx||dy){
    const bearing=Math.atan2(dx,-dy);
    const error=bearing-ship.angle;
    let turn=Math.atan2(Math.sin(error),Math.cos(error));
    if(Math.abs(turn)>Math.PI-.001 && Math.abs(ship.spin)>.01)
      turn=Math.sign(ship.spin)*Math.abs(turn);
    ship.heading=ship.angle+turn;
  }
  // Critically damped rotation with a bounded turn rate on reversals.
  const offset=clamp(ship.angle-ship.heading,-1.2,1.2);
  const rate=24, decay=Math.exp(-rate*dt), slope=ship.spin+rate*offset;
  ship.angle+=(offset+slope*dt)*decay-offset;
  ship.spin=(ship.spin-rate*slope*dt)*decay;
}

function flightInput(){
  // The newest key on each axis wins when two fingers overlap.
  let x=0,y=0;
  for(const key of held){
    if(key==='ArrowLeft')x=-1;
    if(key==='ArrowRight')x=1;
    if(key==='ArrowUp')y=-1;
    if(key==='ArrowDown')y=1;
  }
  // Capture a complete press/release between two animation frames just once.
  if(!held.size && pendingTap){
    x=Number(pendingTap==='ArrowRight')-Number(pendingTap==='ArrowLeft');
    y=Number(pendingTap==='ArrowDown')-Number(pendingTap==='ArrowUp');
  }
  pendingTap=null;
  const length=Math.hypot(x,y)||1;
  return {x:x/length,y:y/length};
}

function flightStep(dt,input) {
  let dx=input.x,dy=input.y;
  const cruise=U*(portrait?.24:.25);
  let speed=cruise;
  const previousHeat=heat;
  heat=Math.max(0,heat-dt*.44);
  repel=Math.max(0,repel-dt);
  const sx=ship.x-sun.x,sy=ship.y-sun.y,range=Math.hypot(sx,sy);
  if(range<sun.r+U*.023&&!repel){
    heat=1;repel=1.15;goal=null;
    sound.say('sun');sound.note(162,.11,0,1.7,.11,'triangle');
  }
  if((previousHeat>.1)!==(heat>.1))refreshControls();
  if(repel>0){
    dx=sx/range;dy=sy/range;speed=U*(.07+.15*repel);
  }else if(goal){
    const gx=goal.x-ship.x,gy=goal.y-ship.y;
    const distance=Math.hypot(gx,gy);
    // Ease up to the rim of a planet instead of cutting speed on arrival.
    const stopRadius=map[goal.id] ? map[goal.id].r+U*.032 : 0;
    const remaining=distance-stopRadius;
    if(remaining<U*.002){
      goal=null;speed=0;
    }else{
      dx=gx/distance;dy=gy/distance;
      speed=cruise*Math.tanh(remaining/(cruise*.32));
    }
  }else if(dx||dy){
    let gap=Infinity;
    for(const p of map)gap=Math.min(gap,Math.hypot(ship.x-p.x,ship.y-p.y)-p.r);
    // Ease into precision steering continuously, independent of the land UI.
    speed*=1-.32*ease((.075-gap/U)/.09);
  }
  const braking=!dx&&!dy;
  const response=braking?.082:.093;
  const margin=.03*U;
  [ship.x,ship.vx]=moveAxis(ship.x,ship.vx,dx*speed,response,dt,margin,W-margin);
  [ship.y,ship.vy]=moveAxis(ship.y,ship.vy,dy*speed,response,dt,margin,H-margin);
  turnShip(dx,dy,dt);
  const thrust=clamp(Math.hypot(ship.vx,ship.vy)/cruise);
  ship.thrust=mix(ship.thrust,thrust,1-Math.exp(-dt*14));
}

function fly(dt) {
  const input=flightInput();
  if(input.x||input.y){goal=null;waiting=0}
  // Keep the curved parts of a flight consistent on 30, 60 and 120 Hz screens.
  const steps=Math.max(1,Math.ceil(dt*120));
  for(let i=0;i<steps;i++)flightStep(dt/steps,input);
  sound.engine(ship.thrust*.36+heat*.5);
  let best=-1, gap=Infinity;
  for (let i=0;i<8;i++){
    const p=map[i],d=Math.hypot(ship.x-p.x,ship.y-p.y)-p.r;
    if(exited===i){
      if(d>U*.074 || d<U*.034 || age>2.6)exited=-1;
      else continue;
    }
    if((goal?.id==null||goal.id===i)&&d<gap && d<U*(i===near?.065:.045)){
      best=i;gap=d;
    }
  }
  approach(best);
}

// Rendering uses the same world coordinates for keyboard, touch and hit testing.
function cover(ctx,img,sy=0,sh=img.naturalHeight,anchor=.5) {
  if(!img.naturalWidth)return;
  const sw=img.naturalWidth,scale=Math.max(W/sw,H/sh);
  ctx.drawImage(img,(sw-W/scale)*anchor,sy+(sh-H/scale)/2,W/scale,H/scale,0,0,W,H);
}
function glow(x,y,r,color,ctx=c) {
  const grad=ctx.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color);grad.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function orb(image,id,x,y,size,ctx=c) {
  if(!image.naturalWidth)return;
  const side=image.naturalWidth/3;
  ctx.drawImage(image,(id%3)*side+1,Math.floor(id/3)*side+1,side-2,side-2,x-size/2,y-size/2,size,size);
}
function sparkle(x,y,r,color='#fff5d6') {
  c.fillStyle=color;c.beginPath();
  c.moveTo(x,y-r);c.quadraticCurveTo(x+.08*r,y-.13*r,x+r*.72,y);
  c.quadraticCurveTo(x+.08*r,y+.12*r,x,y+r);
  c.quadraticCurveTo(x-.08*r,y+.12*r,x-r*.72,y);
  c.quadraticCurveTo(x-.08*r,y-.13*r,x,y-r);c.fill();
}
function shadow(x,y,w) {
  c.save();c.translate(x,y);c.scale(1,.16);glow(0,0,w,'#100b0bcc');c.restore();
}
function flame(x,y,length,width) {
  if(length<1)return;
  c.save();c.translate(x,y);
  c.globalCompositeOperation='lighter';
  glow(0,length*.18,width*1.9,'#ff8c22b0');
  for(let i=0;i<3;i++){
    const h=length*(1-i*.18)*(.96+.05*Math.sin(now*37+i));
    const w=width*(1-i*.23);
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#ffffed');g.addColorStop(.24,['#ffc248','#ffffb3','#fff'][i]);g.addColorStop(1,'#ff570000');
    c.fillStyle=g;c.beginPath();c.moveTo(-w,0);
    c.quadraticCurveTo(-w*.95,h*.48,Math.sin(now*24)*width*.15,h);
    c.quadraticCurveTo(w*.94,h*.48,w,0);c.closePath();c.fill();
  }
  c.restore();
}
function drawShip(x,y,h,angle,power,gear=false,burn=0) {
  c.save();c.translate(x,y);c.rotate(angle);
  const w=h*(gear?.62:.59);
  if(burn)glow(0,0,h*1.3,'rgba(255,87,5,'+burn+')');
  flame(0,h*(gear?.365:.468),h*power,h*.107);
  if(art.kit.naturalWidth){
    if(gear)c.drawImage(art.kit,763,33,355,574,-w/2,-h/2,w,h);
    else c.drawImage(art.kit,152,28,324,557,-w/2,-h/2,w,h);
  }
  if(burn>0) {
    c.globalCompositeOperation='lighter';c.globalAlpha=burn*.87;
    for(let i=0;i<16;i++) {
      const phase=(now*1.6+i*.618)%1;
      const offset=(i%2?1:-1)*h*(.13+.18*phase);
      glow(offset,h*(phase-.45),h*(.22-.1*phase),'#ff6a05dc');
      sparkle(offset,h*(phase-.35),h*.07,'#ffcd50');
    }
  }
  c.restore();
}
function debris(dt,x,y,spread,rate,color,vertical=0) {
  if(calm)return;
  const add=Math.floor(dt*rate+Math.random());
  for(let i=0;i<add&&particles.length<135;i++){
    const a=Math.random()*TAU,v=(.25+Math.random()*.75)*spread;
    particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.4+vertical,
      life:.32+Math.random()*.57,max:.89,color,r:U*(.0006+.0025*Math.random())});
  }
}
function dust(dt) {
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];p.life-=dt;
    if(p.life<=0){particles.splice(i,1);continue}
    p.x+=p.vx*dt;p.y+=p.vy*dt;
    c.globalAlpha=p.life/p.max;
    c.fillStyle=p.color;c.beginPath();c.arc(p.x,p.y,p.r,0,TAU);c.fill();
  }
  c.globalAlpha=1;
}
function banner(x,y,h,full=true) {
  const w=h*(full?.58:1.08), b=h*(full?.235:.59);
  c.save();c.translate(x,y);
  c.lineCap='round';c.strokeStyle='#392512';c.lineWidth=Math.max(2,h*.022);
  c.beginPath();c.moveTo(0,0);c.lineTo(0,-h);c.stroke();
  c.strokeStyle='#f6db95';c.lineWidth=Math.max(1,h*.011);c.stroke();
  c.fillStyle='#ffe6a0';c.beginPath();c.arc(0,-h,h*.022,0,TAU);c.fill();
  c.translate(0,-h*.97);
  const g=c.createLinearGradient(0,0,w,b);
  g.addColorStop(0,'#ffaf24');g.addColorStop(.33,'#ffe699');g.addColorStop(.62,'#ffb537');g.addColorStop(1,'#f78a1e');
  const f=Math.sin(now*2.6+x)*.06*b;
  c.fillStyle=g;c.beginPath();c.moveTo(0,0);
  c.bezierCurveTo(w*.35,-.22*b,w*.64,.35*b,w,.12*b+f);c.lineTo(w*.94,b*.51+f);
  c.lineTo(w,b*1.1+f);c.bezierCurveTo(w*.58,b*1.29,w*.34,b*.79,0,b);
  c.closePath();c.fill();c.strokeStyle='#ffde8c';c.lineWidth=1;c.stroke();
  if(full){
    c.fillStyle='#3c210a';c.font='600 '+(.53*b)+'px Outfit, sans-serif';
    c.textBaseline='middle';c.textAlign='center';c.rotate(.058);c.fillText('Vihaan',w*.475,b*.49,w*.86);
  }
  c.restore();
}
// Paint stationary scenery and shadowed labels once at display resolution.
// During flight only the transparent foreground needs a fresh frame.
function paintSky(){
  const bg=sky.getContext('2d');
  bg.setTransform(dpr,0,0,dpr,0,0);
  bg.imageSmoothingQuality='high';
  bg.fillStyle='#040d20';bg.fillRect(0,0,W,H);
  cover(bg,art.space);
  bg.strokeStyle='#b8d9ff29';bg.lineWidth=1;
  for(const p of map){
    const r=Math.hypot(p.x-sun.x,p.y-sun.y);
    bg.beginPath();bg.arc(sun.x,sun.y,r,0,TAU);bg.stroke();
  }
  const {x,y,r}=sun;
  glow(x,y,r*1.68,'#ff861fa8',bg);
  glow(x,y,r*1.3,'#ffc131e6',bg);
  const font=clamp(U*.015,14,28);
  const colors=['#9996b6','#edab56','#44bdf3','#ec6e3e','#eaa974','#fed580','#65edf1','#2872ff'];
  map.forEach(({x,y,r},i)=>{
    glow(x,y,r*1.59,colors[i]+'6c',bg);
    orb(art.worlds,i,x,y,r*(i===5?4.23:2.35),bg);
    bg.save();bg.textAlign='center';bg.fillStyle='#ebf3ff';
    bg.font='600 '+font+'px Outfit, sans-serif';
    bg.shadowColor='#01030b';bg.shadowBlur=5;
    bg.fillText(worlds[i].name,x,y+r*1.16+font*1.26);
    bg.restore();
  });
  // Reserve a little room for parallax so stars never slide over a planet.
  for(const s of stars){
    s.visible=!map.some((p,i)=>{
      const radius=p.r*(i===5?2.05:1.12);
      return Math.hypot(s.x*W-p.x,s.y*H-p.y)<radius+s.z*Math.hypot(W,H)/2;
    });
  }
  skyDirty=false;
}

function drawMap(dt,zoom=0) {
  if(skyDirty)paintSky();
  c.clearRect(0,0,W,H);
  c.save();
  if(zoom>0){
    const p=map[planet],k=1+zoom*3.4;
    c.translate(mix(p.x,W/2,zoom),mix(p.y,H/2,zoom));c.scale(k,k);c.translate(-p.x,-p.y);
    c.drawImage(sky,0,0,W,H);
  }
  for(const s of stars) {
    if(!s.visible)continue;
    const px=(s.x*W+W-(ship.x-W/2)*s.z)%W,py=(s.y*H+H-(ship.y-H/2)*s.z)%H;
    c.globalAlpha=.54+.4*Math.sin(s.phase+now*1.2);
    sparkle(px,py,s.r*U,s.color);
  }
  c.globalAlpha=1;
  c.save();c.translate(sun.x,sun.y);c.rotate(now*.009);
  orb(art.worlds,8,0,0,sun.r*2.34);c.restore();
  map.forEach(({x,y,r},i)=>{
    if(i===near || i===goal?.id) {
      const ring=r*1.24+U*.006+Math.sin(now*3)*.003*U;
      c.strokeStyle='#ffda8e';c.lineWidth=2;
      c.beginPath();c.arc(x,y,ring,0,TAU);c.stroke();
      c.strokeStyle='#ffda8e55';c.lineWidth=1;
      c.beginPath();c.arc(x,y,ring+6,0,TAU);c.stroke();
      const font=clamp(U*.015,14,28);
      c.textAlign='center';c.font='600 '+font+'px Outfit, sans-serif';c.fillStyle='#ffdb91';
      c.fillText(worlds[i].name,x,y+r*1.16+font*1.26);
    }
    if(has('flags',i))banner(x-.05*r,y-.91*r,clamp(U*.024,13,42),false);
  });
  const h=U*(portrait?.109:.078);
  if(ship.thrust>.15||heat>0){
    debris(dt,ship.x-Math.sin(ship.angle)*h*.5,ship.y+Math.cos(ship.angle)*h*.5,
      .037*U,36*ship.thrust+heat*55,'#ffbb69');
  }
  dust(dt);
  drawShip(ship.x,ship.y+(calm?0:Math.sin(now*2)*U*.0015*(1-ship.thrust)),h,ship.angle,.22+.61*ship.thrust,false,heat);
  c.restore();
}
function platform(y) {
  const depth=U*.034;
  const top=c.createLinearGradient(0,y-depth,0,y+depth*2.6);
  ['#3c4b5d','#b1bdd2','#5b6375','#384960','#161c32'].forEach((v,i)=>top.addColorStop(i*.25,v));
  c.fillStyle=top;c.beginPath();c.moveTo(.076*W,y-depth);c.lineTo(.924*W,y-depth);
  c.lineTo(W,y+depth);c.lineTo(W,y+depth*1.5);c.lineTo(.95*W,y+depth*2.6);
  c.lineTo(.05*W,y+depth*2.6);c.lineTo(0,y+depth*1.5);c.lineTo(0,y+depth);c.fill();
  c.fillStyle='#1a2235';c.fillRect(0,y+depth,W,depth*.53);
  c.fillStyle='#ffcc79';c.fillRect(0,y+depth,W,depth*.08);
  for(let i=0;i<12;i++){
    c.fillStyle='#bbe9ff';c.fillRect((i+.28)*W/12,y+depth*1.22,W*.033,depth*.08);
    c.strokeStyle='#19263a77';c.beginPath();c.moveTo((i+.5)*W/12,y+depth);c.lineTo((i+1)*W/13,y-depth);c.stroke();
  }
}
function drawGround(dt,lift=0,launchPad=false) {
  const {ground,size:s,left,astronaut,chest,chestWidth:cw}=terrain();
  const img=planet<4?art.land:art.clouds;
  const rows=[0,313,626,940,1254],j=planet%4;
  // The full panorama runs past both edges of the camera.
  const sy=rows[j]+2, sh=rows[j+1]-sy-2;
  const horiz=[.25,.65,.18,.52,.82,.55,.42,.71][planet];
  if(img.naturalWidth){
    const dstH=Math.max(H,W*sh/img.width);
    const dstW=dstH*img.width/sh;
    c.drawImage(img,0,sy,img.width,sh,(W-dstW)*horiz,(H-dstH)*.7,dstW,dstH);
  }
  const wash=c.createLinearGradient(0,0,0,H);
  wash.addColorStop(0,'#020c23aa');wash.addColorStop(.4,'#020c2300');
  wash.addColorStop(.71,'#03081900');wash.addColorStop(1,'#0308199f');
  c.fillStyle=wash;c.fillRect(0,0,W,H);
  if(planet>=4)platform(ground);
  const shipH=s*(portrait?.444:.343);
  const x=launchPad?W*(portrait?.5:.34):left;
  const base=ground-lift*H*1.08;
  shadow(x,ground,shipH*.51);
  const firing=lift>0 || launchPad && age>5.1;
  if(firing){
    debris(dt,x,ground,s*.25,100*clamp(1-lift*2),'#ffe0aa',-s*.03);
    glow(x,base,s*.17,'#ffae4ac7');
  }
  drawShip(x,base-shipH*.478,shipH,0,firing?.28+Math.min(lift*1.8,.64):0,true);
  if(!launchPad){
    const ah=s*(portrait?.222:.165);
    const walk=mode==='descent'?0:mode==='ascent'?1-ease(age*2.8):mode==='landed'?ease(age*1.55):1;
    const ax=mix(left+ah*.59,astronaut,walk);
    if(has('flags',planet)){
      const poleHeight=ah*1.43*(mode==='code'&&age<.4?.65+.35*ease(age/.4):1);
      banner(astronaut+ah*.287,ground,poleHeight);
    }
    if(walk>0 && art.kit.naturalWidth) {
      c.save();c.globalAlpha=clamp(walk*3);
      const step=Math.sin(walk*Math.PI*3)**2*ah*.055;
      shadow(ax,ground,ah*.52);
      c.drawImage(art.kit,153,663,371,548,ax-ah*.335,ground-ah*.98-step,ah*.676,ah);
      c.restore();
    }
    shadow(chest,ground,cw*.87);
    const open=mode==='reward'||(mode==='ascent'&&matched===4);
    if(open && art.open.naturalWidth) {
      const rise=ease(age/.72);
      const h=mode==='ascent'?1:rise;
      c.drawImage(art.open,chest-cw*.61,ground-cw*1.1,cw*1.22,cw*1.22);
      const cy=ground-cw*(.52+1.04*h)+Math.sin(now*2.7)*cw*.042;
      glow(chest,cy,cw*.96,'#ffcd49e6');
      if(!calm)for(let i=0;i<19;i++){
        const a=i*2.4+now*.14,r=cw*(.48+.26*(i%5)/4);
        sparkle(chest+Math.sin(a)*r,cy+Math.cos(a)*r,cw*(.034+.029*Math.sin(i+now*4)));
      }
      orb(art.treasures,planet,chest,cy,cw*(.56+h*.4));
      if(age<1.1)debris(dt,chest,cy,cw*.87,95,'#ffefbc',-.2*cw);
    } else if(art.kit.naturalWidth){
      glow(chest,ground-.3*cw,cw*.79,'#ffae3160');
      c.drawImage(art.kit,668,742,546,383,chest-cw/2,ground-cw*.69,cw,cw*.70);
      sparkle(chest+.31*cw,ground-.616*cw,cw*(.05+.042*Math.sin(now*3.2)));
    }
  }
  dust(dt);
}
function drawIntro(dt){
  const stage=age<3.6?0:age<4.15?1:age<4.68?2:age<5.14?3:4;
  if(stage!==introStage){
    introStage=stage;
    $('count').textContent=['Ready?','3','2','1','Blast off!'][stage];
    if(stage===1)sound.say('count');
    if(stage>0)sound.chime(stage-1);
  }
  const t=clamp((age-5.22)/1.47);
  sound.engine(stage===4?1:stage*.085);
  drawGround(dt,t*t,true);
  $('shade').style.opacity=ease((t-.64)/.36);
  if(t>=1)beginFlight();
}
function drawDescent(dt){
  if(age<.86){
    drawMap(dt,ease(age/.86));
    $('shade').style.opacity=ease((age-.42)/.44);
  }else{
    $('shade').style.opacity=1-ease((age-.86)/.36);
    const t=clamp((age-.86)/1.44);
    drawGround(dt,(1-t)**2);
    sound.engine(.73*(1-t*.68));
    if(t===1)touchdown();
  }
}
function drawAscent(dt){
  const t=clamp((age-.36)/1.64);
  drawGround(dt,t*t);
  sound.engine(clamp(t*5+.13));
  $('shade').style.opacity=ease((t-.68)/.32);
  if(t===1)beginFlight();
}
function step(dt){
  if(mode==='title'||$('modal').open||document.hidden)return;
  now+=dt;age+=dt;waiting+=dt;
  if(mode==='intro')drawIntro(dt);
  else if(mode==='flight'){
    fly(dt);drawMap(dt);
    if(age<.55)$('shade').style.opacity=1-ease(age/.53);
  }
  else if(mode==='descent')drawDescent(dt);
  else if(mode==='ascent')drawAscent(dt);
  else {
    drawGround(dt);
    if(mode==='code'&&now>=guideAt){
      const digit=worlds[planet].code[matched];
      for(const key of $('keys').children)key.classList.toggle('guide',key.textContent===digit);
      guideAt=Infinity;
    }
    if(waiting>19){
      sound.say(mode==='landed'?'flag':mode==='code'?'key'+worlds[planet].code[matched]:'takeoff');
      waiting=0;
    }
  }
}
function panelHeading(){
  return $('collection').hidden?'How to play':'My treasures · '+total()+' / 8';
}
function panel(collection){
  if($('modal').open)return;
  clearInput();sound.engine(0);
  visible('collection',collection);visible('instructions',!collection);
  $('modalTitle').textContent=panelHeading();
  visible('goHome',mode!=='title');
  $('resume').querySelector('span').textContent=mode==='title'?'Back to launch':'Keep playing';
  if(collection){
    $('collection').replaceChildren(...worlds.map(w=>{
      const collected=has('candies',w.id);
      const card=document.createElement('button');
      card.className='item'+(collected?'':' locked');
      const image=document.createElement('span');
      image.style.backgroundPosition=(w.id%3*50)+'% '+(Math.floor(w.id/3)*50)+'%';
      const small=document.createElement('small');
      small.textContent=collected?w.candy:has('flags',w.id)?'Flag planted':'';
      card.append(image,w.name,small);
      card.onclick=()=>sound.say('name'+w.id,...(collected?['candy'+w.id]:[]));
      return card;
    }));
  }
  $('modal').showModal();sound.say(collection?'treasure':'how');
}
function showResetPrompt(confirming){
  sound.clear();
  visible('resetPrompt',confirming);
  visible('panelBody',!confirming);
  $('modal').classList.toggle('confirming',confirming);
  $('modalTitle').textContent=confirming?'Reset game?':panelHeading();
  if(confirming)$('modal').setAttribute('aria-describedby','resetDetails');
  else $('modal').removeAttribute('aria-describedby');
  if($('modal').open)$(confirming?'cancelReset':'resetBtn').focus();
}
let resetNoticeTimer;
function restartFromEarth(){
  progress.flags=progress.candies=0;
  progress.visits.fill(0);
  planet=2;factNumber=matched=heat=repel=guideAt=0;
  near=exited=introStage=-1;
  particles.length=0;
  $('collection').replaceChildren();
  closePanel(true);
  visible('resetNotice',true);
  clearTimeout(resetNoticeTimer);
  resetNoticeTimer=setTimeout(()=>visible('resetNotice',false),3500);
}
function confirmReset(){
  if(!$('modal').open || $('resetPrompt').hidden)return;
  // Only this game's save belongs to us. Other site data is untouched.
  try { localStorage.removeItem(saveKey); } catch {}
  restartFromEarth();
}
window.addEventListener('storage',event=>{
  // Prevent an old tab from writing the previous flags back after a reset.
  if(event.key===saveKey && event.newValue===null)restartFromEarth();
});
function closePanel(home=false) {
  if($('modal').open)$('modal').close();
  if(!$('resetPrompt').hidden)showResetPrompt(false);
  document.activeElement?.blur();sound.clear();waiting=0;
  if(home)setMode('title');
  else if(mode==='code')sound.say('key'+worlds[planet].code[matched]);
  else if(mode==='landed')sound.say('flag');
  else if(mode==='reward')sound.say('takeoff');
}
$('launch').onclick=start;
$('fact').onclick=()=>{waiting=0;sound.say(factClip())};
$('soundBtn').onclick=()=>{
  const mute=sound.toggle();
  icon($('soundBtn'),mute?'mute':'sound',mute?'Turn on sound':'Mute sound');
};
const fs=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
if(!fs)visible('fullBtn',false);
$('fullBtn').onclick=async()=>{
  try{
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await fs.call(document.documentElement);
  } catch {visible('fullBtn',false)}
};
for(const evt of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(evt,()=>{
  const full=!!(document.fullscreenElement||document.webkitFullscreenElement);
  icon($('fullBtn'),full?'shrink':'expand',full?'Exit full screen':'Full screen');
});
$('action').onclick=action;
$('leave').onclick=takeoff;
$('bag').onclick=()=>panel(true);
$('helpBtn').onclick=()=>panel(false);
$('resetBtn').onclick=()=>showResetPrompt(true);
$('cancelReset').onclick=()=>showResetPrompt(false);
$('confirmReset').onclick=confirmReset;
$('closeBtn').onclick=$('resume').onclick=()=>closePanel();
$('goHome').onclick=()=>closePanel(true);
$('modal').oncancel=e=>{e.preventDefault();closePanel()};
$('modal').onclick=e=>{if(e.target===$('modal') && !e.target.matches(':hover'))closePanel()};
canvas.onpointerdown=e=>{
  if(mode==='flight'){
    const m=U*.03;waiting=0;pendingTap=null;
    goal={x:clamp(e.clientX,m,W-m),y:clamp(e.clientY,m,H-m)};
  }
  if(mode==='landed'&&e.clientY>H*.3)plant();
  if(mode==='reward'&&e.clientX<W*.34)takeoff();
};
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return;
  const k=e.key;
  if($('modal').open){
    if(k==='Enter'&&e.repeat)e.preventDefault();
    if(k===' ' && document.activeElement?.tagName!=='BUTTON'){
      e.preventDefault();if(!e.repeat)closePanel();
    }
    return;
  }
  if(k==='Enter'&&document.activeElement?.tagName==='BUTTON')return;
  if(![...moveKeys,' ','Enter','Escape'].includes(k)&&!/^\d$/.test(k))return;
  e.preventDefault();
  if(e.repeat)return;
  if(mode==='title' && (k==='ArrowUp'||k===' '||k==='Enter')){start();return}
  if(mode==='title')return;
  if(k==='Escape'&&!$('helpBtn').hidden){panel(false);return}
  if(mode==='flight'&&moveKeys.includes(k)){
    held.add(k);pendingTap=k;goal=null;waiting=0;
  }else if(k==='ArrowUp'&&['landed','code','reward'].includes(mode))takeoff();
  else if(k===' '||k==='Enter')action();
  else if(/^\d$/.test(k))digit(k);
});
document.addEventListener('keyup',e=>held.delete(e.key));
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearInput();sound.pause()}else sound.resume();
});
window.addEventListener('resize',resize);
for(let i=0;i<123;i++){
  const s={x:Math.random(),y:Math.random(),z:Math.random()*.055,r:.0006+Math.random()**4*.004,
    phase:Math.random()*TAU,color:i%3?'#eaf5ff':'#ffcd89'};
  stars.push(s);
  if(i<29 && !calm){
    const star=document.createElement('i');
    star.style.cssText='left:'+s.x*100+'%;top:'+s.y*76+'%;width:'+(4+s.z*165)+'px;aspect-ratio:1;animation-delay:-'+s.phase+'s';
    document.querySelector('.gleams').append(star);
  }
}
resize(); setMode('title');
let frameTime=performance.now();
function frame(t){
  const dt=clamp((t-frameTime)*.001,0,.06);frameTime=t;
  step(dt);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

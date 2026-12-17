// Deterministic logic tests with a small, non-rendering DOM stand-in.
// Browser QA checks the actual rendering and keyboard delivery separately.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = f=>fs.readFileSync(path.join(__dirname,'dist',f),'utf8');
const saves=new Map();
function testContext(width,height,withSound=true) {
  const nodes={};
  const element=()=>({
    dataset:{},style:{},children:[],classList:{remove(){},toggle(){}},clientWidth:width,clientHeight:height,
    appendChild(el){this.children.push(el)},append(...els){this.children.push(...els)},replaceChildren(...els){this.children=els},
    setAttribute(){},removeAttribute(){},querySelector:element,animate(){},addEventListener(){},blur(){},focus(){},
    showModal(){this.open=true},close(){this.open=false},
    getContext:()=>({setTransform(){}})
  });
  const spoken=[];
  const ctx={
    document:{getElementById:id=>nodes[id]??=element(),createElement:element,querySelector:element,addEventListener(){},documentElement:element()},
    window:{addEventListener(){}},devicePixelRatio:1,matchMedia:()=>({matches:false}),
    Image:class {decode(){return Promise.resolve()}},requestAnimationFrame(){},performance:{now:()=>0},
    setTimeout(){},clearTimeout(){},
    localStorage:{getItem:key=>saves.get(key),setItem:(key,value)=>saves.set(key,value),removeItem:key=>saves.delete(key)},
    assert,spoken
  };
  if(withSound)ctx.window.odysseyAudio=new Proxy({say:(...args)=>spoken.push(...args)},{get:(x,k)=>x[k]||(()=>{})});
  vm.createContext(ctx);
  vm.runInContext(read('data.js')+'\n'+read('game.js'),ctx);
  return code=>vm.runInContext(code,ctx);
}
const run=testContext(1280,720);
const data=run('({worlds,scripts})');
assert.equal(data.worlds.length,8);
for(const w of data.worlds) {
  assert.match(w.code,/^[0-9]{4}$/);
  assert.equal(new Set(w.facts).size,5);
  w.facts.forEach((fact,idx)=>assert.equal(data.scripts['planet'+w.id+'-'+idx],w.name+'! '+fact));
}
for (const key of Object.keys(data.scripts)) {
  const mp3=fs.readFileSync(path.join(__dirname,'dist','voice',key+'.mp3'));
  assert.ok(mp3.length>7000&&mp3[0]===255&&mp3[1]>=224,key+' needs valid narration');
}
run(`
for(const world of worlds){
  planet=world.id;
  const heard=new Set();
  for(let visit=0;visit<5;visit++) {
    touchdown();
    assert.equal(factNumber,visit);
    assert.equal(spoken.at(planet>3 && visit===0?-3:visit===0?-2:-3),factClip());
    heard.add(factClip());
    if(visit===0){
      assert.equal(mode,'landed');plant();
      digit(world.code[0]);digit(String((Number(world.code[1])+1)%10));assert.equal(matched,1);
      for(const k of world.code.slice(1))digit(k);
      assert.equal(mode,'reward');assert.ok(has('candies',planet));assert.ok(has('flags',planet));
      assert.equal(total(),planet+1);
    } else assert.equal(mode,'code');
    takeoff();beginFlight();
    const count=spoken.length;
    approach(planet);assert.equal(spoken.length,count);land(planet);
  }
  assert.equal(heard.size,5);
}
assert.equal(total(),8);
`);
for (const [width,height] of [[390,844],[1440,900],[1024,768],[531,694],[768,1024],[800,800],[1366,768],[1920,1080],[375,667],[844,390],[1024,640],[320,568]]) {
  const check=testContext(width,height);
  check(`
    assert.equal(total(),8);
    for (const p of worlds) {
      planet=p.id;touchdown();
      assert.equal(factNumber,progress.visits[planet]-1>=5?(progress.visits[planet]-1)%5:0);
      beginFlight();
      for(let frame=0; frame<180; frame++){age+=1/60;fly(1/60)}
      assert.equal(near,-1,"departure should be in free space for "+p.name+" at "+W+"x"+H);
      assert.equal(heat,0,"launch must clear the Sun");
      const target=(planet+1)%8;
      steer(target);
      for(let i=0;i<720 && near!==target;i++){now+=1/60;age+=1/60;fly(1/60)}
      assert.equal(near,target,'Could not reach '+worlds[target].name+' at '+W+'x'+H);
    }
    steer(8);
    for(let i=0;i<720&&!heat;i++)fly(1/60);
    assert.ok(heat>0);
    for(let i=0;i<240;i++)fly(1/60);
    assert.equal(mode,'flight');assert.equal(heat,0);
  `);
}
console.log('Passed: all 40 facts, '+Object.keys(data.scripts).length+' audio files, eight codes, persistence, 96 flight routes and 12 Sun recoveries.');

// Compare equal-duration inputs across refresh rates in open space.
const routes = [30,60,120,144].map(hz=>{
  const simulate=testContext(1280,720);
  return simulate(`
    beginFlight();ship.x=W*.35;ship.y=H*.12;
    const dt=1/${hz};
    function advance(frames){
      const count=Math.round(frames);
      for(let i=0;i<count;i++) {
        const prev=ship.angle;
        age+=dt;now+=dt;fly(dt);
        assert.ok(Math.abs(ship.angle-prev)<=15*dt,'turn rate jumped');
      }
    }
    const startX=ship.x;
    held.add('ArrowRight');advance(${hz}/15);
    const peak=ship.vx;
    held.clear();advance(1);
    assert.ok(ship.vx<peak,'coasts down immediately when released');
    advance(${hz}*.5);
    const tap=ship.x-startX;
    assert.ok(tap>11 && tap<27,'a short tap must be a small correction');
    assert.ok(Math.abs(ship.angle-Math.PI/2)<.001,'settles on last heading after key-up');
    held.add('ArrowRight');advance(${hz}/2);
    const cruise=ship.vx;
    held.add('ArrowLeft');advance(${hz}/10);
    assert.ok(ship.vx<0,'most recent key wins a reversal');
    held.delete('ArrowRight');advance(${hz}*.4);
    held.add('ArrowDown');advance(${hz}*.5);
    assert.ok(Math.hypot(ship.vx,ship.vy)<cruise*1.02,'diagonal limit');
    held.clear();advance(${hz}/2);
    assert.ok(Math.hypot(ship.vx,ship.vy)<1,'stop without a long drift');
    ({hz:${hz},x:ship.x,y:ship.y,tap});
  `);
});
for(const sample of routes.slice(1,3)){
  assert.ok(Math.hypot(sample.x-routes[0].x,sample.y-routes[0].y)<.05);
}
const steering=testContext(1280,720);
steering(`
  beginFlight();steer(7);let maxChange=0;
  for(let i=0;i<600;i++){
    let speed=Math.hypot(ship.vx,ship.vy);fly(1/120);
    maxChange=Math.max(maxChange,Math.abs(speed-Math.hypot(ship.vx,ship.vy)));
  }
  assert.equal(near,7);
  assert.ok(maxChange<U*.025,'no sudden brake near target');
  assert.ok(!goal && ship.thrust<.002,'assisted flight settles');
  ship.x=W*.55;ship.y=H*.1;
  held.add('ArrowRight');
  for(let i=0;i<500;i++)fly(1/120);
  assert.ok(ship.vx<1,'decelerates at the edge');
  held.add('ArrowLeft');fly(1/120);
  assert.ok(ship.vx<0,'turns away immediately');
`);
console.log('Passed: steering and stopping at 30, 60, 120 and 144 Hz, assisted arrival and edge reversal.');

// Only explicit confirmation may discard progress, even mid-code.
const reset=testContext(1280,720);
saves.set('unrelated','untouched');
reset(`
  assert.equal(total(),8);
  planet=3;touchdown();digit(worlds[3].code[0]);
  const before=localStorage.getItem(saveKey);
  panel(false);$('resetBtn').onclick();$('cancelReset').onclick();
  assert.equal(localStorage.getItem(saveKey),before);
  assert.equal(matched,1);
  assert.equal(total(),8);
  $('resetBtn').onclick();$('modal').oncancel({preventDefault(){}});
  assert.equal(localStorage.getItem(saveKey),before);
  assert.equal(mode,'code');
  panel(true);$('resetBtn').onclick();$('confirmReset').onclick();
  assert.equal(mode,'title');
  assert.equal(planet,2);assert.equal(matched,0);
  assert.equal($('modal').open,false);
  assert.equal(total(),0);assert.equal(progress.flags,0);
  assert.ok(progress.visits.every(n=>n===0));
  assert.equal(localStorage.getItem(saveKey),undefined);
`);
assert.equal(saves.get('unrelated'),'untouched');
testContext(390,844)(`
  assert.equal(total(),0);assert.equal(progress.flags,0);
  for(const world of worlds){
    planet=world.id;touchdown();
    assert.equal(factNumber,0);
    assert.equal(mode,'landed');
  }
`);
console.log('Passed: cancel and Escape preserve progress, confirmed reset survives reload and restarts every planet.');
testContext(1280,720,false)(`
  start();beginFlight();land(3);touchdown();plant();
  panel(false);$('resetBtn').onclick();$('confirmReset').onclick();
  assert.equal(mode,'title');assert.equal(progress.flags,0);
`);
console.log('Passed: launch, landing and reset without the audio script.');

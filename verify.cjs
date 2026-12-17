// Deterministic logic tests with a small, non-rendering DOM stand-in.
// Browser QA checks the actual rendering and keyboard delivery separately.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = f=>fs.readFileSync(path.join(__dirname,'dist',f),'utf8');
const saves=new Map();
function testContext(width,height) {
  const nodes={};
  const element=()=>({
    dataset:{},style:{},children:[],classList:{remove(){},toggle(){}},clientWidth:width,clientHeight:height,
    appendChild(el){this.children.push(el)},append(...els){this.children.push(...els)},replaceChildren(...els){this.children=els},
    setAttribute(){},querySelector:element,animate(){},addEventListener(){},blur(){},
    getContext:()=>({setTransform(){}})
  });
  const spoken=[];
  const ctx={
    document:{getElementById:id=>nodes[id]??=element(),createElement:element,querySelector:element,addEventListener(){},documentElement:element()},
    window:{addEventListener(){}},devicePixelRatio:1,matchMedia:()=>({matches:false}),
    Image:class {decode(){return Promise.resolve()}},requestAnimationFrame(){},performance:{now:()=>0},
    localStorage:{getItem:key=>saves.get(key),setItem:(key,value)=>saves.set(key,value)},
    sound:new Proxy({say:(...args)=>spoken.push(...args)},{get:(x,k)=>x[k]||(()=>{})}),assert,spoken
  };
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
for (const [width,height] of [[390,844],[1440,900],[1024,768],[531,694]]) {
  const check=testContext(width,height);
  check(`
    assert.equal(total(),8);
    for (const p of worlds) {
      planet=p.id;touchdown();
      assert.equal(factNumber,progress.visits[planet]-1>=5?(progress.visits[planet]-1)%5:0);
      beginFlight();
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
console.log('Passed: all 40 facts, '+Object.keys(data.scripts).length+' audio files, eight codes, persistence, 32 flight routes and four Sun recoveries.');

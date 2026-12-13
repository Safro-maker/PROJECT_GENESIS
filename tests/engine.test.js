'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../src/engine.js');
require('../src/atlas.js');
require('../src/archive.js');

const geography = Atlas.generate('Elysium',16,.48,0);
const initial = () => Engine.create({seed:'Elysium',count:16,land:.48,temperature:0},geography.regions);
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, 'Expected '+a+' ≈ '+b);
const total=(list,fn)=>list.reduce((v,x)=>v+fn(x),0);
function validate(s) {
  const live=s.nations.filter(n=>n.alive);
  assert.ok(live.length>0&&live.length<=64);
  assert.equal(s.links.length,live.length*(live.length-1)/2);
  assert.ok(s.agents.every(a=>s.nations[a.home].alive&&a.age>=20&&a.age<70));
  assert.ok(s.regions.every(r=>s.nations[r.owner].alive&&r.pop>0&&r.damage>=0&&r.damage<1));
  assert.equal(s.regions.filter(r=>r.capital).length,live.length);
  for(const r of s.regions){
    assert.ok(r.roads>=0&&r.roads<=100&&r.expansion>=0&&r.expansion<=100);
    assert.ok(r.towns.length<=Engine.townLimit(r));
    assert.ok(r.towns.every(t=>t.pop>0&&t.founded<=s.month&&t.name.length===2));
    assert.ok(total(r.towns,t=>t.pop)<r.pop);
  }
  for(const n of live) {
    const group=s.regions.filter(r=>r.owner===n.id);
    assert.ok(group.some(r=>r.id===n.capital&&r.capital));
    assert.equal(n.territory,group.length);
    approx(n.pop,total(group,r=>r.pop));
    approx(total(n.ages,x=>x),1);
    assert.ok(n.ages.every(x=>x>0&&x<1));
    assert.ok(n.gdp>0&&n.pop>0&&n.debt>=0);
    assert.ok(n.priority===null||s.regions[n.priority].owner===n.id);
    assert.ok(n.transport>=0&&n.transport<=6);
    approx(n.roads,total(group,r=>r.roads*r.pop)/n.pop);
    for(const key of ['stability','tech','health','education','inequality','life','unemployment']) {
      assert.ok(n[key]>=0&&n[key]<=100,key+' in bounds');
    }
    assert.ok(Object.values(n).every(x=>typeof x!=='number'||Number.isFinite(x)));
  }
  for(const l of s.links){
    assert.ok(s.nations[l.a].alive&&s.nations[l.b].alive&&l.a!==l.b);
    assert.ok(l.relation>=-100&&l.relation<=100&&l.trade>=0);
    assert.ok(l.freight>=0&&l.freight<=l.capacity+1e-8);
    approx(l.freight,total(Object.values(l.cargo),Math.abs));
    if(l.status==='war') assert.equal(l.trade,0);
  }
  approx(total(live,n=>n.migration),0);
  approx(total(live,n=>n.exports),total(live,n=>n.imports));
  approx(total(live,n=>n.exports),total(s.links,l=>l.trade));
  for(const k of ['food','ore','energy']) {
    assert.ok(s.prices[k]>=35&&s.prices[k]<=420);
    approx(total(live,n=>n.production[k]-n.demand[k]),total(live,n=>n.net[k]));
  }
  assert.ok(s.history.length<=1200&&s.events.length<=1200);
}

test('Engine is deterministic across single steps, batching and a portable save',()=>{
  const a=initial(), b=initial();
  assert.ok(!('pop' in geography.regions[0]));
  for(let m=0;m<121;m++) Engine.step(a);
  Engine.step(b,121);
  assert.deepEqual(a,b);
  const c=Archive.decode(Archive.encode(a,{role:'observer'})).state;
  Engine.step(a,239); Engine.step(c,239);
  assert.deepEqual(a,c);
  assert.deepEqual(Engine.stats(c),c.history.at(-1));
  assert.ok(c.events.some(e=>e.cause&&c.events.some(p=>p.id===e.cause&&p.id<e.id)));
  validate(c);
});

test('A food supply cut raises prices, worsens scarcity and cuts output',()=>{
  const a=initial(), b=initial();
  for(const n of a.nations) Engine.edit(a,n.id,{food:.1});
  Engine.step(a,24); Engine.step(b,24);
  assert.ok(a.prices.food>b.prices.food);
  assert.ok(total(a.nations,n=>n.hunger)>total(b.nations,n=>n.hunger));
  const poor=Engine.stats(a).world, base=Engine.stats(b).world;
  assert.ok(poor.gdp<base.gdp&&poor.life<base.life&&poor.pop<base.pop);
  assert.ok(a.events.some(e=>e.type==='economy'));
  validate(a);
});

test('Interventions affect local climate, resources, productivity and health',()=>{
  const a=initial(),b=initial(),inCountry=a.regions.find(r=>r.owner===0);
  const before=inCountry.climate;
  Engine.edit(a,0,{tech:95,temperature:2,ore:1.55,gov:'council',pop:200});
  Engine.edit(b,0,{tech:5,temperature:2,ore:1.55,gov:'council',pop:200});
  approx(a.nations[0].pop,200);
  assert.equal(inCountry.climate,before+2);
  assert.equal(inCountry.ore,1.55);
  assert.equal(a.nations[0].gov,'council');
  Engine.step(a,24); Engine.step(b,24);
  assert.ok(a.nations[0].gdp>b.nations[0].gdp);
  assert.ok(a.nations[0].health>b.nations[0].health);
  validate(a); validate(b);
});

test('Player budget choices persist and diplomatic restrictions affect actual flows',()=>{
  const s=initial(),a=s.nations[0],link=s.links.find(l=>l.a===0);
  s.player=a.id;
  Engine.edit(s,0,{taxes:42,welfare:18,research:8,focus:'medicine'});
  Engine.diplomacy(s,0,link.b,'alliance');
  const volume=link.trade;
  Engine.diplomacy(s,0,link.b,'sanction');
  assert.ok(volume>link.trade&&link.trade>0);
  Engine.diplomacy(s,0,link.b,'war');
  assert.equal(link.trade,0);
  Engine.step(s,96);
  assert.equal(a.taxes,42); assert.equal(a.welfare,18);
  assert.equal(a.research,8); assert.equal(a.focus,'medicine');
  assert.equal(link.status,'peace');
  assert.ok(link.trade>0);
  assert.ok(s.events.some(e=>e.type==='conflict'&&e.cause));
  validate(s);
});

test('Specialists age, move between countries and contribute to research',()=>{
  const s=initial(),before=structuredClone(s.agents),tech=Engine.stats(s).world.tech;
  Engine.step(s,120);
  assert.ok(s.agents.some((a,i)=>a.home!==before[i].home));
  assert.ok(s.agents.some((a,i)=>a.age<before[i].age));
  assert.ok(Engine.stats(s).world.tech>tech);
  validate(s);
});

test('100 / 500 / 1000 years on Elysium: territorial, fiscal and demographic invariants',t=>{
  const s=initial(), start=performance.now();
  for(let year=1;year<=1000;year++){
    Engine.step(s,12);
    validate(s);
    if([100,500,1000].includes(year)){
      const sample=Engine.stats(s);
      assert.equal(s.month,year*12);
      assert.equal(s.history.length,year+1);
      assert.deepEqual(sample,s.history.at(-1));
      assert.ok(sample.world.pop>100&&sample.world.pop<1e5);
      assert.ok(sample.world.gdp>1e3&&sample.world.gdp<1e7);
      assert.ok(s.events.every((e,i,list)=>!i||list[i-1].id<e.id));
      t.diagnostic(JSON.stringify({year,...sample.world,live:s.nations.filter(n=>n.alive).length,
        total:s.nations.length,towns:sample.towns.length,events:s.nextEvent,ms:Math.round(performance.now()-start)}));
    }
  }
  assert.ok(s.transfers>0);
  const resumed=Archive.decode(Archive.encode(s,{role:'observer'})).state;
  Engine.step(s,12); Engine.step(resumed,12);
  assert.deepEqual(s,resumed);
});

if (process.env.GENESIS_EXTENDED==='1') {
  for(const [seed,count,land,temperature] of [['Таёжный край',8,.60,-5],['Ardor',24,.32,5],['🌍',24,.60,0]]) {
    test(seed+' / 1000 years at generation extremes',t=>{
      const {regions}=Atlas.generate(seed,count,land,temperature);
      const s=Engine.create({seed,count,land,temperature},regions);
      for(let year=1;year<=1000;year++){
        Engine.step(s,12);
        validate(s);
        if([100,500,1000].includes(year)) t.diagnostic(JSON.stringify({year,...Engine.stats(s).world,
          alive:s.nations.filter(n=>n.alive).length,changes:s.transfers,events:s.nextEvent}));
      }
      const packed=Archive.encode(s,{role:'observer'});
      assert.equal(JSON.stringify(Archive.decode(packed).state),JSON.stringify(s));
      t.diagnostic(Buffer.byteLength(packed)+' UTF-8 bytes');
    });
  }
}

test('Historical geography preserves former capitals, regional population and ownership without mutating the present',()=>{
  const s=initial(), original=s.regions.map(r=>[r.owner,r.capital,Math.round(r.pop*100)])
  Engine.step(s,2400)
  assert.ok(s.transfers>0)
  const before=JSON.stringify(s)
  const restored=Engine.historicalMap(s,s.history[0])
  assert.deepEqual(restored.regions.map(r=>[r.owner,r.capital,Math.round(r.pop*100)]),original)
  for(const frame of s.history){
    const map=Engine.historicalMap(s,frame)
    for(const n of map.nations.filter(n=>n.alive)){
      assert.equal(map.regions[n.capital].owner,n.id)
      assert.equal(map.regions.filter(r=>r.owner===n.id).length,n.territory)
    }
  }
  assert.equal(JSON.stringify(s),before)
  s.history[0].borders='broken'
  assert.throws(()=>Archive.decode(Archive.encode(s,{role:'observer'})),/data/)
})

const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {gunzipSync} = require('node:zlib')
require('../src/engine.js')
require('../src/atlas.js')
require('../src/archive.js')

const world = Engine.create({},Atlas.generate().regions)
Engine.step(world,240)
const view={role:'observer',selected:0}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)

test('Version 1 import preserves population, year, ruler, RNG and borders, leaves unavailable markets blank',()=>{
  const text=gunzipSync(readFileSync(__dirname+'/world-v1.json.gz')).toString()
  const original=JSON.parse(JSON.parse(text).data)
  const {state:s,view:v}=Archive.decode(text)
  assert.deepEqual(v,original.view)
  for(const k of ['rng','month','player','seed','nextEvent'])assert.equal(s[k],original.state[k])
  for(const [i,n] of s.nations.entries()){
    close(n.pop,original.state.nations[i].pop)
    assert.equal(n.name[0],original.state.nations[i].name[0])
    assert.equal(n.transport,2)
  }
  for(const [i,snap] of s.history.entries()){
    assert.equal(Engine.routeAt(snap,1,2),null)
    const historical=Engine.historicalMap(s,snap)
    const old=original.state.history[i]
    for(const [j,r] of historical.regions.entries()){
      assert.equal(r.owner,(old.borders.charCodeAt(j)-48)&31)
      assert.equal(r.capital,old.borders.charCodeAt(j)>=80)
      assert.equal(r.towns.length,0)
    }
  }
  const twin=Archive.decode(Archive.encode(s,v)).state
  Engine.step(s,120); Engine.step(twin,120)
  assert.deepEqual(s,twin)
  assert.ok(Engine.routeAt(s.history.at(-1),0,1))
})

test('All route pairs round-trip with both trade and diplomatic status, including zero',()=>{
  const s=structuredClone(world)
  Engine.diplomacy(s,3,7,'war')
  const h=Engine.stats(s)
  assert.deepEqual(Engine.routeAt(h,7,3),{trade:0,status:'war'})
  assert.equal(Engine.routeAt(h,3,3),null)
  for(const l of s.links){
    const value=Engine.routeAt(h,l.b,l.a)
    assert.equal(value.status,l.status)
    assert.ok(Math.abs(value.trade-l.trade)<=.000501)
  }
  for(const k of ['food','ore','energy']){
    const supply=s.nations.reduce((v,n)=>v+(n.alive?n.production[k]:0),0)
    assert.equal(h.market.supply[k],Math.round(supply*1000)/1000)
  }
  s.history.at(-1).market.routes.pop()
  assert.throws(()=>Archive.decode(Archive.encode(s,view)),/data/)
})

test('Transport appropriations cost GDP now and expand delivery capacity with a lag',()=>{
  const a=structuredClone(world), b=structuredClone(world), id=4
  a.player=b.player=id
  const roadBudget=(s,k)=>Engine.edit(s,id,{transport:k})
  const volume=s=>s.links.reduce((v,l)=>v+((l.a===id||l.b===id)?l.capacity:0),0)
  const low=roadBudget(a,0),high=roadBudget(b,6)
  close(low.budget-high.budget,.06*high.gdp)
  close(low.roads,high.roads)
  close(volume(a),volume(b))
  Engine.step(a,60);Engine.step(b,60)
  assert.ok(high.roads>low.roads+20)
  assert.ok(volume(b)>volume(a))
  assert.ok(high.shortage<low.shortage)
  assert.ok(high.debt>low.debt)
  assert.ok(high.gdp>low.gdp)
})
test('Regional priority redistributes a fixed public investment budget',()=>{
  const a=structuredClone(world),b=structuredClone(world)
  const region=a.regions.find(r=>r.owner===0).id
  const peer=a.regions.find(r=>r.owner===0&&r.id!==region).id
  const n=Engine.edit(a,0,{priority:region,transport:3})
  const m=Engine.edit(b,0,{priority:null,transport:3})
  close(n.budget,m.budget)
  Engine.step(a,6);Engine.step(b,6)
  assert.ok(a.regions[region].roads>b.regions[region].roads)
  assert.ok(a.regions[peer].roads<b.regions[peer].roads)
})
test('No future settlements appear in an earlier year and local population shares survive editing',()=>{
  const s=structuredClone(world)
  const r=s.regions.find(r=>r.towns.length)
  assert.ok(r)
  const frame=s.history.findLast(f=>f.month<r.towns[0].founded)
  assert.equal(Engine.historicalMap(s,frame).regions[r.id].towns.length,0)
  const recent=Engine.historicalMap(s,s.history.at(-1)).regions[r.id]
  assert.equal(recent.towns.length,r.towns.length)
  const ratio=r.towns[0].pop/r.pop
  Engine.edit(s,r.owner,{pop:1})
  close(r.towns[0].pop/r.pop,ratio)
  assert.ok(r.towns[0].pop<r.pop)
})
test('A state with a high permanent id retains its capital after archival and replay',()=>{
  const s=structuredClone(world),id=63
  const n=s.nations[0]
  for(let i=s.nations.length;i<id;i++)s.nations.push({...n,id:i,alive:false,capital:-1,priority:null})
  s.nations.push({...n,id})
  n.alive=false;n.capital=-1;n.priority=null
  for(const r of s.regions)if(r.owner===0)r.owner=id
  for(const l of s.links){if(l.a===0)l.a=id;if(l.b===0)l.b=id}
  s.history=[Engine.stats(s)]
  const decoded=Archive.decode(Archive.encode(s,view)).state
  const restored=Engine.historicalMap(decoded,decoded.history[0])
  assert.equal(restored.nations[id].capital,s.nations[id].capital)
  assert.equal(restored.regions[s.nations[id].capital].owner,id)
  assert.ok(Engine.routeAt(s.history[0],1,id))
})

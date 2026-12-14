'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('../src/atlas.js')
require('../src/engine.js')
require('../src/futures.js')

const world=Engine.create({},Atlas.generate().regions)
Engine.step(world,240)

// Use the full live state, including history, and advance one month at a time.
function play(source,id,policy,years){
  const s=structuredClone(source)
  const n=s.nations[id]
  function read(){
    return n.alive?{
      month:s.month,gdp:n.gdp,pop:n.pop,tech:n.tech,life:n.life,stability:n.stability,
      roads:n.roads,debt:n.debt*100/n.gdp
    }:null
  }
  const frames=[read()]
  s.player=id
  if(policy)Engine.edit(s,id,policy)
  for(let year=1;year<=years;year++){
    for(let i=0;i<12;i++)Engine.step(s)
    const frame=read()
    if(frame)frame.events=s.events
      .filter(e=>e.month>s.month-12&&(e.a===id||e.b===id))
      .map(e=>({month:e.month,title:e.title,type:e.type,major:e.major}))
    frames.push(frame)
  }
  return frames
}

test('A midyear policy branch matches live play and leaves the previous player, RNG and world intact',()=>{
  const s=structuredClone(world)
  s.player=0
  Engine.step(s,5)
  const saved=structuredClone(s)
  const plan=Object.freeze({taxes:35,welfare:15,research:8,transport:4,focus:'medicine'})
  const actual=Futures.run(s,4,plan,10)
  assert.deepEqual(actual,play(saved,4,plan,10))
  assert.ok(actual.some(f=>f?.events?.length))
  assert.deepEqual(Futures.run(s,4,plan,10),actual)
  assert.deepEqual(s,saved)
})

test('Empty and unchanged plans reproduce taking office without issuing a new policy',()=>{
  const s=structuredClone(world),id=4
  const {taxes,welfare,research,transport,focus}=s.nations[id]
  const same={taxes,welfare,research,transport,focus}
  const expected=play(s,id,null,5)
  assert.deepEqual(Futures.changes(s.nations[id],same),{})
  assert.deepEqual(Futures.run(s,id,{},5),expected)
  assert.deepEqual(Futures.run(s,id,same,5),expected)
  assert.deepEqual(s,world)
})

test('Road investment improves roads after the initial reading and raises debt relative to GDP',()=>{
  const s=structuredClone(world)
  const low=Futures.run(s,4,{transport:0},5)
  const high=Futures.run(s,4,{transport:6},5)
  assert.deepEqual(high[0],low[0])
  assert.ok(high.at(-1).roads>low.at(-1).roads+20)
  assert.ok(high.at(-1).debt>low.at(-1).debt)
  assert.ok(high.at(-1).gdp>low.at(-1).gdp)
})

test('A longer horizon extends the same timeline and abandoning a preview has no side effects',()=>{
  const s=structuredClone(world)
  const preview=Futures.branch(s,4,{},50)
  assert.equal(preview.next().done,false)
  preview.return()
  assert.deepEqual(s,world)
  const long=Futures.run(s,4,{},50)
  assert.equal(long.length,51)
  assert.equal(long.at(-1).month,s.month+600)
  assert.deepEqual(Futures.run(s,4,{},20),long.slice(0,21))
  assert.deepEqual(s,world)
})

test('Losing the last region leaves gaps for every remaining anniversary',()=>{
  const s=structuredClone(world),id=2,neighbor=14
  // Set up a one-region state facing a stronger neighbor at a settlement date.
  for(const r of s.regions)if(r.owner===id&&!r.capital)r.owner=neighbor
  Engine.edit(s,id,{gdp:5})
  Engine.edit(s,neighbor,{})
  Engine.diplomacy(s,id,neighbor,'war')
  s.links.find(l=>l.a===id&&l.b===neighbor).age=66
  const frames=Futures.run(s,id,{},5)
  assert.deepEqual(frames,play(s,id,null,5))
  assert.ok(frames[0])
  assert.deepEqual(frames.slice(1),[null,null,null,null,null])
  assert.ok(s.nations[id].alive)
})

test('Scenarios reject missing states, impossible durations and non-policy edits',()=>{
  assert.throws(()=>Futures.run(world,999,{},5),RangeError)
  for(const years of [0,1.5,51])assert.throws(()=>Futures.run(world,4,{},years),RangeError)
  const invalid={taxes:NaN,welfare:Infinity,focus:'unknown',gdp:1,tech:100,roads:80}
  assert.deepEqual(Futures.changes(world.nations[4],invalid),{})
})

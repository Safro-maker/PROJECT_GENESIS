'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {observations,windowAt,change,partners,scale,line,nearest,statusSpans}=require('../src/markets.js')
require('../src/engine.js')
require('../src/atlas.js')

test('Market dates keep historic gaps, replace stale current entries and use elapsed months',()=>{
  const past=[0,12,24,48,96,108].map(month=>({month}))
  const present={month:108,market:{prices:{food:105}}}
  const timeline=observations(past,present)
  assert.equal(timeline.length,past.length)
  assert.equal(timeline.at(-1),present)
  assert.equal(past.at(-1).market,undefined)
  assert.deepEqual(windowAt(timeline,108,5).map(f=>f.month),[48,96,108])
  assert.deepEqual(windowAt(timeline,24,0).map(f=>f.month),[0,12,24])
  assert.equal(nearest(timeline,69),3)
  assert.equal(nearest(timeline,83),4)
  assert.equal(nearest(timeline,-1),0)
  assert.equal(nearest(timeline,120),5)
})

test('Unobserved years and zero baseline are distinct from a measured trade halt',()=>{
  assert.equal(change([undefined,11]),null)
  assert.equal(change([0,5]),null)
  assert.equal(change([12]),null)
  assert.equal(change([12,0]),-100)
  assert.equal(change([100,115]),15)
  assert.equal(line([3,0,undefined,1,2],i=>i*10,v=>v),'M0,3L10,0M30,1L40,2')
})

test('Partner concentration uses bilateral totals and ignores absent states',()=>{
  const f={nations:[{},null,{},{},{},{},{}]}
  const route=(_,a,b)=>({trade:[0,80,40,0,25,20,15][b],status:'peace'})
  const result=partners(f,0,route)
  assert.equal(result.total,100)
  assert.equal(result.top,85)
  assert.deepEqual(result.rows.map(r=>r.id),[2,4,5,6,3])
  assert.equal(result.rows.at(-1).share,0)
  assert.equal(partners(f,0,()=>({trade:0,status:'war'})).top,null)
  assert.equal(partners(f,0,()=>null).rows.length,0)
})

test('Diplomatic strips compress identical consecutive readings without merging over gaps',()=>{
  const routes=[null,'trade','trade',null,'trade','war'].map(s=>s?{status:s}:null)
  assert.deepEqual(statusSpans(routes,i=>200*i),[
    {code:'trade',low:20,high:40},
    {code:'trade',low:80,high:90},
    {code:'war',low:90,high:100}
  ])
  assert.deepEqual(statusSpans([{status:'war'}],()=>0),[])
})

test('Price and trade scales remain finite for sparse, flat and tiny series',()=>{
  for(const values of [[undefined,0],[12,12,12],[.001,.002],[0,9e6],[100,99.9],[99.9,100.1],[33]]){
    for(const price of [true,false]){
      const {y,ticks,min,max}=scale([values],price)
      assert.ok(min>=0&&max>min&&ticks.length>=2&&ticks.length<10)
      if(price)assert.ok(y(100)>=0&&y(100)<=100)
      for(const v of values.filter(Number.isFinite))assert.ok(y(v)>=0&&y(v)<=100)
    }
  }
})

test('A bilateral archive retains earlier status and reflects a live embargo and recovery',()=>{
  const state=Engine.create({},Atlas.generate().regions)
  Engine.step(state,24)
  const frame=state.history.at(-1)
  const nation=state.nations.find(n=>n.alive)
  const snapshot=JSON.stringify(frame)
  const ranking=partners(frame,nation.id,Engine.routeAt)
  const top=ranking.rows[0]
  assert.ok(top.trade>0)
  assert.ok(Math.abs(ranking.total-nation.trade)<ranking.rows.length*.001)
  Engine.diplomacy(state,nation.id,top.id,'war')
  const wartime=observations(state.history,Engine.stats(state)).at(-1)
  assert.deepEqual(Engine.routeAt(wartime,nation.id,top.id),{status:'war',trade:0})
  assert.equal(partners(wartime,nation.id,Engine.routeAt).rows.find(r=>r.id===top.id).share,0)
  Engine.diplomacy(state,nation.id,top.id,'alliance')
  assert.ok(Engine.routeAt(Engine.stats(state),nation.id,top.id).trade>0)
  assert.equal(JSON.stringify(frame),snapshot)
})

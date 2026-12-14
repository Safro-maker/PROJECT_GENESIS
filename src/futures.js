// Counterfactual worlds use the production engine, including its PRNG and diplomacy.
(() => {
  'use strict'
  const ranges={taxes:[10,48],transport:[0,6],research:[1,10],welfare:[5,28]}
  const changes=(n,plan)=>Object.fromEntries(Object.entries(plan).filter(([k,v])=>
    (Object.hasOwn(ranges,k)&&Number.isFinite(v)||k==='focus'&&Engine.fields.includes(v))&&n[k]!==v))
  const point=(s,id)=>{
    const {alive,gdp,pop,life,tech,stability,roads,debt}=s.nations[id]
    return alive?{month:s.month,gdp,pop,life,tech,stability,roads,debt:100*debt/gdp}:null
  }
  function* branch(source,id,plan,years){
    if(!source.nations[id]?.alive||!Number.isInteger(years)||years<1||years>50)throw RangeError('Invalid scenario')
    // Archived statistics are write-only for the engine. Keep live events for causal links.
    const s=structuredClone({...source,history:[]})
    const frames=[point(s,id)]
    const patch=changes(s.nations[id],plan)
    s.player=id
    if(Object.keys(patch).length)Engine.edit(s,id,patch)
    for(let i=0;i<years;i++){
      const before=s.nextEvent
      if(s.nations[id].alive)Engine.step(s,12)
      const frame=point(s,id)
      if(frame)frame.events=s.events.filter(e=>e.id>before&&(e.a===id||e.b===id))
        .map(({month,title,type,major})=>({month,title,type,major}))
      frames.push(frame)
      yield
    }
    return frames
  }
  function run(...args){
    const it=branch(...args)
    let step
    do{step=it.next()}while(!step.done)
    return step.value
  }
  globalThis.Futures={run,branch,changes,ranges}
})()

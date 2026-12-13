// The same envelope is used by IndexedDB slots and exported files.
(() => {
  'use strict'
  const version = 1
  const hash = data => {
    let h = 2166136261
    for (let i=0;i<data.length;i++) h = Math.imul(h ^ data.charCodeAt(i),16777619)
    return h >>> 0
  }
  function encode(state, view) {
    const data = JSON.stringify({state,view})
    return JSON.stringify({format:'genesis',version,hash:hash(data),data})
  }
  function decode(raw) {
    const item = JSON.parse(raw)
    if (item.format !== 'genesis' || item.version !== version) throw Error('version')
    if (typeof item.data !== 'string' || hash(item.data) !== item.hash) throw Error('checksum')
    const result = JSON.parse(item.data,(k,v)=>{
      if (['__proto__','constructor','prototype'].includes(k) || typeof v==='number' && !Number.isFinite(v)) throw Error('data')
      return v
    })
    const {state:s,view} = result
    const within=(v,l,h)=>Number.isFinite(v)&&v>=l&&v<=h
    if (!Number.isInteger(s.month)||s.month<0||!Number.isInteger(s.rng)||
      typeof s.seed!=='string'||s.seed.length>64||!Number.isInteger(s.count)||!within(s.count,8,24)||
      !within(s.land,.31,.61)||!within(s.temperature,-5,5)||
      !Array.isArray(s.nations)||!within(s.nations.length,s.count,32)||
      !Array.isArray(s.regions)||!within(s.regions.length,s.count,500)||
      ![s.history,s.events,s.links,s.agents].every(Array.isArray)||!s.history.length||
      !['observer','god','ruler'].includes(view.role)||
      !s.nations.some(n=>n.alive)||
      !s.nations.every((n,i)=>n.id===i&&/^#[a-f0-9]{6}$/i.test(n.color)&&Array.isArray(n.name)&&Number.isFinite(n.gdp))||
      !s.regions.every((r,i)=>r.id===i&&s.nations[r.owner]?.alive&&Number.isFinite(r.pop)&&Array.isArray(r.neighbors))
    ) throw Error('data')
    return result
  }
  let db
  function database() {
    return db ||= new Promise((resolve,reject)=>{
      const req = indexedDB.open('genesis',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('worlds',{keyPath:'slot'})
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
    })
  }
  async function transaction(mode,action) {
    const conn = await database()
    return new Promise((resolve,reject)=>{
      const tx = conn.transaction('worlds',mode)
      const req = action(tx.objectStore('worlds'))
      tx.oncomplete=()=>resolve(req.result)
      tx.onabort=()=>reject(tx.error)
    })
  }
  const list=async()=> (await transaction('readonly',s=>s.getAll())).map(({raw,...info})=>info).sort((a,b)=>b.time-a.time)
  const read=async slot=>decode((await transaction('readonly',s=>s.get(slot))).raw)
  const write=(slot,state,view)=> {
    const item={slot,seed:state.seed,month:state.month,time:Date.now(),raw:encode(state,view)}
    return transaction('readwrite',s=>s.put(item))
  }
  const remove=slot=>transaction('readwrite',s=>s.delete(slot))
  globalThis.Archive={encode,decode,read,list,write,remove}
})()

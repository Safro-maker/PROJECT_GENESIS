// The same envelope is used by IndexedDB slots and exported files.
(() => {
  'use strict'
  const version = 2
  const hash = data => {
    let h = 2166136261
    for (let i=0;i<data.length;i++) h = Math.imul(h ^ data.charCodeAt(i),16777619)
    return h >>> 0
  }
  function encode(state, view) {
    const data = JSON.stringify({state,view})
    return JSON.stringify({format:'genesis',version,hash:hash(data),data})
  }
  // Validate indices before letting a save drive DOM controls or geographic lookups.
  function checkFrame(s,frame) {
    if(!Number.isSafeInteger(frame.month)||frame.month<0||frame.month>s.month||
      !Array.isArray(frame.nations)||frame.nations.length>s.nations.length||
      !frame.world||!Number.isFinite(frame.world.pop))return false
    const numerical=o=>['gdp','pop','life','trade','tech','stability','inequality','territory'].every(k=>Number.isFinite(o[k]))
    if(!numerical(frame.world)||!frame.nations.every(n=>n===null||numerical(n)))return false
    if(frame.borders===undefined)return true // v1 saves made before the map timeline
    if(typeof frame.borders!=='string'||frame.borders.length!==s.regions.length||
      !Array.isArray(frame.residents)||frame.residents.length!==s.regions.length)return false
    const capitals=new Set()
    if(frame.market!==undefined){
      const {prices,supply,demand,ids,routes}=frame.market
      const live=frame.nations.flatMap((n,i)=>n?[i]:[])
      if(!['food','ore','energy'].every(k=>[prices,supply,demand].every(o=>Number.isFinite(o[k])&&o[k]>=0))||
        !Array.isArray(ids)||ids.length!==live.length||!ids.every((id,i)=>id===live[i])||
        !Array.isArray(routes)||routes.length!==ids.length*(ids.length-1)/2||
        !routes.every(v=>Number.isSafeInteger(v)&&v>=0&&v%8<6))return false
    }
    if(frame.roads!==undefined&&(!Array.isArray(frame.roads)||frame.roads.length!==s.regions.length||
      !frame.roads.every(v=>Number.isInteger(v)&&v>=0&&v<=100)))return false
    let towns=0
    for(let i=0;i<frame.borders.length;i++){
      const code=frame.borders.charCodeAt(i)-256
      if(code<0||!frame.nations[code>>1]||!Number.isFinite(frame.residents[i]))return false
      if(code&1){
        if(capitals.has(code>>1))return false
        capitals.add(code>>1)
      }
      if(frame.towns)for(const t of s.regions[i].towns)if(t.founded<=frame.month)towns++
    }
    if(frame.towns!==undefined&&(!Array.isArray(frame.towns)||frame.towns.length!==towns||
      !frame.towns.every(v=>Number.isSafeInteger(v)&&v>=0)))return false
    return frame.nations.every((n,i)=>!n||capitals.has(i))
  }
  function decode(raw) {
    const item = JSON.parse(raw)
    if (item.format !== 'genesis' || ![1,version].includes(item.version)) throw Error('version')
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
      !Array.isArray(s.nations)||!within(s.nations.length,s.count,64)||
      !Array.isArray(s.regions)||!within(s.regions.length,s.count,500)||
      ![s.history,s.events,s.links,s.agents].every(Array.isArray)||!s.history.length||s.history.length>1200||s.events.length>1200||
      !s.events.every(e=>Number.isSafeInteger(e.id)&&Number.isSafeInteger(e.month)&&Number.isInteger(e.a)&&s.nations[e.a]&&
        (e.b==null||Number.isInteger(e.b)&&s.nations[e.b])&&Array.isArray(e.title)&&Array.isArray(e.detail)&&
        ['politics','conflict','trade','science','nature','society','economy'].includes(e.type))||
      !s.links.every(l=>Number.isInteger(l.a)&&Number.isInteger(l.b)&&s.nations[l.a]?.alive&&s.nations[l.b]?.alive&&l.a!==l.b)||
      (s.player!=null&&(!Number.isInteger(s.player)||!s.nations[s.player]?.alive))||
      (view.selected!=null&&(!Number.isInteger(view.selected)||!s.nations[view.selected]))||
      !['observer','god','ruler'].includes(view.role)||
      !s.nations.some(n=>n.alive)||
      !s.nations.every((n,i)=>n.id===i&&typeof n.color==='string'&&/^#[a-f0-9]{6}$/i.test(n.color)&&Array.isArray(n.name)&&
        Number.isFinite(n.gdp)&&Number.isFinite(n.territory)&&(!n.alive||s.regions[n.capital]?.owner===i))||
      !s.regions.every((r,i)=>r.id===i&&Number.isInteger(r.owner)&&s.nations[r.owner]?.alive&&Number.isFinite(r.pop)&&Array.isArray(r.neighbors)
        &&r.neighbors.every(j=>Number.isInteger(j)&&s.regions[j]))
    ) throw Error('data')
    if(item.version===1)Engine.upgrade(s)
    if(!s.regions.every(r=>within(r.roads,0,100)&&within(r.expansion,0,100)&&
      Array.isArray(r.towns)&&r.towns.length<=3&&r.towns.every(t=>Array.isArray(t.name)&&within(t.pop,0,r.pop)&&
        Number.isSafeInteger(t.founded)&&t.founded>=0&&t.founded<=s.month)&&r.towns.reduce((a,t)=>a+t.pop,0)<=r.pop)||
      !s.nations.every(n=>within(n.roads,0,100)&&within(n.transport,0,6)&&
        (n.priority===null||Number.isInteger(n.priority)&&s.regions[n.priority]?.owner===n.id))||
      !s.history.every((frame,i)=>checkFrame(s,frame)&&(!i||s.history[i-1].month<frame.month))
    )throw Error('data')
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
  // Read slot descriptors on startup. Writes update the menu without reading all slots again.
  const list=async()=> (await transaction('readonly',s=>s.getAll())).map(({raw,...info})=>info).sort((a,b)=>b.time-a.time)
  const read=async slot=>decode((await transaction('readonly',s=>s.get(slot))).raw)
  const write=(slot,state,view)=> {
    const item={slot,seed:state.seed,month:state.month,time:Date.now(),raw:encode(state,view)}
    return transaction('readwrite',s=>s.put(item)).then(()=>({slot,seed:item.seed,month:item.month,time:item.time}))
  }
  const remove=slot=>transaction('readwrite',s=>s.delete(slot))
  globalThis.Archive={encode,decode,read,list,write,remove}
})()

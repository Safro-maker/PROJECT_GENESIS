(() => {
  'use strict'
  const {ctx:c,$,t,esc,name,icon,flag,fmt,pop,cash,date,label,icons,types,metrics,modes}=UI
  const p=c.prefs,D=Dashboard,M=Dialogs,modal=$('modal'),popup=$('popup')
  const narrow=matchMedia('(max-width:970px)')
  narrow.addEventListener('change',()=>{
    c.layout=null
    c.left=c.right=!narrow.matches
    if(c.playing)D.layout()
  })
  let toastId,audio,gain,lastSave=0,saving=false,pressed=false,lastWrite=0,advancing=false
  const toast=text=>{
    clearTimeout(toastId)
    $('toast').textContent=text
    $('toast').hidden=false
    toastId=setTimeout(()=>$('toast').hidden=true,3200)
  }
  function sound(){
    if(!p.sound&&!audio)return
    if(!audio){
      audio=new AudioContext()
      gain=audio.createGain()
      gain.gain.value=0
      gain.connect(audio.destination)
      for(const [i,hz] of [73.42,110,146.83,220.3,293.66,369.99,440].entries()){
        const tone=audio.createOscillator(),amp=audio.createGain(),lfo=audio.createOscillator(),depth=audio.createGain()
        tone.frequency.value=hz
        const base=.055/(i+1)
        amp.gain.value=depth.gain.value=base
        lfo.frequency.value=.013+i*.007
        lfo.connect(depth).connect(amp.gain)
        tone.connect(amp).connect(gain)
        lfo.start();tone.start()
      }
    }
    if(p.sound)audio.resume()
    gain.gain.setTargetAtTime(p.sound?.7:0,audio.currentTime,.25)
  }
  function saveSettings(){
    document.documentElement.lang=p.lang?'en':'ru'
    document.body.classList.toggle('still',!p.motion)
    try{localStorage.setItem('genesis-ui-1',JSON.stringify(p))}catch{}
  }
  function paint(){
    if(c.playing) D.layout()
    else D.intro()
  }
  function hover(id,rid,x,y,townId=null){
    const el=$('hint')
    el.hidden=id==null||!popup.hidden||modal.open
    if(el.hidden)return
    const n=c.s.nations[id],r=rid!=null?c.s.regions[rid]:null
    const pair=c.s.links.find(l=>l.a===id&&l.b===c.selected||l.b===id&&l.a===c.selected)
    const town=townId==null?null:r?.towns[townId]
    const info=[]
    if(town)info.push(name(town.name)+' · '+pop(town.pop)+' · '+date(town.founded))
    if(c.mode==='transport'){
      info.push(label('roads')+' '+fmt(r?r.roads:n.roads,0)+'/100')
      if(pair)info.push(name(c.s.nations[c.selected].name)+' ↔ '+name(n.name)+' · '+fmt(100*pair.freight/pair.capacity,0)+'%')
    }
    if(c.mode==='resources'&&r)info.push(['food','ore','energy'].map(k=>label(k)+' '+fmt(r[k],2)+'×').join(' · '))
    if(['tech','life'].includes(c.mode))info.push(label(c.mode)+' '+fmt(n[c.mode])+' / 100')
    if(c.mode==='trade')info.push(label('trade')+' '+cash(n.trade))
    if(c.mode==='population')info.push(t('Миграция за год ','Annual migration ')+UI.signed(n.migration*1000)+t(' тыс.','k'))
    if(c.mode==='economy')info.push(t('ВВП на человека ','GDP per capita ')+'$'+fmt(1000*n.gdp/n.pop,0))
    if(pair&&['trade','diplomacy','population'].includes(c.mode)){
      const flow=pair.migration*(pair.b===id?1:-1)
      const value=c.mode==='trade'?cash(pair.trade):c.mode==='diplomacy'?label(pair.status)+' '+UI.signed(pair.relation,0):UI.signed(flow*1000)+t(' тыс.','k')
      info.push(name(c.s.nations[c.selected].name)+' ↔ '+name(n.name)+' &nbsp; '+value)
    }
    el.innerHTML=flag(n)+name(n.name)+(r?' · '+name(r.name):'')+'<small>'+pop(r?r.pop:n.pop)+' &nbsp; / &nbsp; '+(r?label(r.biome)+' '+fmt(r.climate,0)+' °C':cash(n.gdp))+'</small>'+info.map(text=>'<small>'+text+'</small>').join('')
    el.style.left=Math.min(x+15,innerWidth-el.offsetWidth-12)+'px'
    el.style.top=Math.min(y+15,innerHeight-el.offsetHeight-12)+'px'
  }
  function choose(id,rid=null,focus=false,town=null){
    if(!c.s.nations[id]?.alive)return
    c.selected=id
    c.region=rid
    c.town=town
    c.partner=null
    c.tab='overview'
    c.right=true
    if(narrow.matches)c.left=false
    $('hint').hidden=true
    D.mapUI()
    D.paint(true)
    if(focus)c.map.focus(id,rid,town)
    $('countries').querySelector('.current')?.scrollIntoView({block:'nearest'})
  }
  function acceptPolicy(patch){
    c.running=false
    carry=0
    c.s.player=c.selected
    Engine.edit(c.s,c.selected,patch)
    modal.close()
    assign('ruler',c.selected)
    D.layout()
    toast(t('Программа принята. Игра на паузе.','Policy adopted. Simulation paused.'))
  }
  globalThis.App={choose,acceptPolicy}
  const strongest=s=>s.nations.filter(n=>n.alive).sort((a,b)=>b.gdp-a.gdp)[0].id
  function assign(role,id){
    c.role=role
    c.s.player=role==='ruler'?id:null
    D.mapUI()
    choose(id)
  }
  const view=()=>({selected:c.selected,mode:c.mode,role:c.role})
  async function refresh(){
    try{c.slots=await Archive.list()}catch{c.slots=[]}
  }
  async function save(slot){
    const meta=await Archive.write(slot,c.s,view())
    c.slots=[meta,...c.slots.filter(item=>item.slot!==slot)]
    if(slot!=='auto') {
      modal.close()
      toast(t('Мир сохранён','World saved'))
    }
  }
  function autosave(force=false){
    if(!p.autosave||saving||c.s.month-lastSave<p.autosave)return
    // Keep fast playback from constantly rewriting a multi-megabyte archive.
    if(!force&&c.running&&performance.now()-lastWrite<6500)return
    lastWrite=performance.now()
    saving=true
    lastSave=c.s.month
    save('auto').catch(()=>toast(t('Не удалось записать автосохранение. Скачайте файл мира.','Autosave failed. Export a file.'))).finally(()=>saving=false)
  }
  function step(months,fast=false){
    const s=c.s
    const firstId=s.nextEvent
    for(let i=0;i<months;i++){
      const before=s.nextEvent
      Engine.step(s)
      if(p.stopWar&&s.nextEvent!==before&&s.events.findLast(e=>e.id>before&&e.declaration)){
        c.running=false;advancing=false
        toast(t('Начался конфликт. Время остановлено.','Conflict began. Time paused.'))
        break
      }
    }
    const bulletin=!fast&&s.nextEvent!==firstId&&s.events.findLast(e=>e.id>firstId&&(e.major||e.declaration||e.type==='nature'&&e.a===c.selected))
    if(bulletin&&(!p.stopWar||!bulletin.declaration))toast(bulletin.title[p.lang])
    if(c.role==='ruler'&&!s.nations[s.player]?.alive){
      s.player=null;c.role='observer';c.running=false;advancing=false;D.mapUI()
      toast(t('Государство распалось. Включено наблюдение.','Your nation dissolved. Observer mode enabled.'))
    }
    if(!s.nations[c.selected].alive||c.region!=null&&s.regions[c.region].owner!==c.selected){
      c.selected=c.region==null?strongest(s):s.regions[c.region].owner
      c.region=null;c.town=null;c.tab='overview'
    }
    if(!fast){
      D.paint()
      autosave()
    }
  }
  async function advance(){
    const years=$('years')
    if(!years.reportValidity())return
    const end=c.s.month+12*Number(years.value)
    if(end<=c.s.month)return
    c.running=false
    advancing=true
    $('halt').hidden=false
    $('halt').textContent=t('Остановить','Stop')
    try{
      await busy(async()=>{
        while(advancing&&c.s.month<end){
          const begin=performance.now()
          do{step(Math.min(12,end-c.s.month),true)}
          while(advancing&&c.s.month<end&&performance.now()-begin<23)
          $('busy').querySelector('span').textContent=date(c.s.month)+' / '+date(end)
          await new Promise(resolve=>setTimeout(resolve,1))
        }
      })
    }finally{
      $('halt').hidden=true
      advancing=false
      D.layout()
      autosave(true)
    }
  }
  let last=performance.now(),carry=0
  setInterval(()=>{
    const now=performance.now(),dt=Math.min(.5,(now-last)/1000)
    last=now
    if(!c.running||!c.playing||modal.open||document.hidden||pressed||!$('busy').hidden)return
    carry+=dt*p.speed
    if(carry>=1){
      try{step(Math.floor(carry))}catch(err){c.running=false;D.top();report(err)}
      carry%=1
    }
  },150)
  function showGame(){
    $('intro').hidden=true
    $('game').hidden=false
    c.playing=true
    c.running=false
    carry=0
    modal.close()
  }
  function setupGame(s,geo,v){
    // Validate the new world before replacing a live session.
    if(geo.regions.length!==s.regions.length||geo.regions.some((r,i)=>s.regions[i].x!==r.x||s.regions[i].y!==r.y))throw Error('geometry')
    Engine.stats(s)
    const probe=structuredClone(s)
    Engine.step(probe)
    const selected=s.nations[v.selected]?.alive?v.selected:strongest(s)
    c.map?.destroy()
    Object.assign(c,{s,selected,role:v.role,mode:modes.includes(v.mode)?v.mode:'political',
      tab:'overview',region:null,town:null,layout:null,left:!narrow.matches,right:!narrow.matches,bottom:true,metric:'gdp',filter:'',countryFilter:'',type:'all',query:''})
    s.player=v.role==='ruler'?selected:null
    if(v.role==='ruler'&&s.nations[v.player]?.alive)s.player=v.player
    lastSave=s.month;lastWrite=-Infinity
    showGame()
    c.geo=geo
    c.map=Atlas.create($('atlas'),geo,s,{select:(id,rid,town)=>choose(id,rid,false,town),hover})
    D.layout()
  }
  async function load(source){
    const {state:s,view:v}=await source
    v.player=s.player
    setupGame(s,Atlas.generate(s.seed,s.count,s.land,s.temperature),v)
  }
  async function busy(fn){
    modal.close()
    $('busy').hidden=false
    $('busy').querySelector('span').textContent=t('Подготовка мира','Preparing world')
    try{
      await new Promise(resolve=>setTimeout(resolve,70))
      await fn()
    }finally{$('busy').hidden=true}
  }
  async function generate(){
    const config=M.configuration()
    const geo=M.geography(config)
    const role=$('role').value
    await busy(()=>{
      const s=Engine.create(config,geo.regions)
      Engine.step(s,240)
      setupGame(s,geo,{role})
    })
    if(role==='ruler') M.show('mode')
  }
  function openPopup(el,key,choices,sel){
    const wasOpen=!popup.hidden&&popup.dataset.key===key
    popup.hidden=true
    if(wasOpen)return
    popup.dataset.key=key
    popup.innerHTML=choices.map(k=>'<button data-act="'+key+':'+k+'" class="'+(k===sel?'active':'')+'">'+icon(icons[k]||'Globe',16)+label(k)+'<i></i>'+(k===sel?icon('Check',15):'')+'</button>').join('')
    const box=el.getBoundingClientRect()
    popup.hidden=false
    popup.style.left=Math.max(6,Math.min(box.left,innerWidth-popup.offsetWidth-8))+'px'
    popup.style.top=(box.bottom+popup.offsetHeight+12<innerHeight?box.bottom+6:Math.max(4,box.top-popup.offsetHeight-6))+'px'
  }
  function layer(k){c.mode=k;D.mapUI();D.paint()}
  function enact(){
    if(!$('policyForm').reportValidity())return
    const patch={}
    for(const input of modal.querySelectorAll('[data-key]')){
      if(input.tagName==='SELECT'){
        if(!input.options[input.selectedIndex].defaultSelected)patch[input.dataset.key]=
          input.dataset.key==='priority'?(input.value===''?null:+input.value):input.value
      }else if(input.defaultValue!==input.value)patch[input.dataset.key]=+input.value
    }
    if(Object.keys(patch).length)Engine.edit(c.s,c.selected,patch)
    if($('partner')) Engine.diplomacy(c.s,c.selected,+$('partner').value,$('status').value)
    modal.close();D.paint()
  }
  const confirmReplace=()=>!c.s||confirm(t('Текущий мир будет заменён. Несохранённые изменения пропадут. Продолжить?','Replace your current world and lose unsaved changes?'))
  async function run(cmd,el){
    const [act,arg,sub]=cmd.split(':')
    if(!['layers','rank','type'].includes(act)||arg)popup.hidden=true
    switch(act){
      case 'lang':p.lang=1-p.lang;saveSettings();paint();break
      case 'sound':p.sound=!p.sound;sound();saveSettings();paint();break
      case 'fullscreen':
        if(document.fullscreenElement)await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
        break
      case 'preferences':
        for(const k of ['lang','quality','autosave'])p[k]=+$(k).value
        for(const k of ['sound','motion','labels','routes','stopWar'])p[k]=$(k).checked
        saveSettings();sound();modal.close();paint();break
      case 'close':modal.close();break
      case 'resume':
        if(!c.s)await busy(()=>load(Archive.read(c.slots[0].slot)))
        else if(c.playing)modal.close()
        else{showGame();D.layout()}
        break
      case 'create':
        M.show('create')
        if(c.s){$('seed').value='GEN-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();M.preview()}
        break
      case 'landing':
        modal.close();c.running=false;c.playing=false;$('game').hidden=true;$('intro').hidden=false;D.intro();break
      case 'dice':$('seed').value='GEN-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();M.preview();break
      case 'generate':if(confirmReplace())await generate();break
      case 'changeRole':assign($('role').value,$('role').value==='ruler'?+$('player').value:c.selected);modal.close();break
      case 'enact':enact();break
      case 'read':if(confirmReplace())await busy(()=>load(Archive.read(arg)));break
      case 'write':if(!c.slots.some(v=>v.slot===arg)||confirm(t('Перезаписать этот слот?','Overwrite this slot?')))await save(arg);break
      case 'delete':
        if(confirm(t('Удалить сохранение?','Delete this save?'))){await Archive.remove(arg);await refresh();M.show('load');if(!c.playing)D.intro()}
        break
      case 'import':$('import').click();break
      case 'export':{
        const a=document.createElement('a')
        a.href=URL.createObjectURL(new Blob([Archive.encode(c.s,view())],{type:'application/json'}))
        a.download='Genesis-'+(2000+Math.floor(c.s.month/12))+'-'+(c.s.month%12+1)+'.json'
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);break
      }
      case 'nation':choose(+arg);break
      case 'locate':modal.close();choose(+arg,null,true);break
      case 'focus':c.map.focus(c.selected,c.region,c.town);break
      case 'city':choose(c.s.regions[+arg].owner,+arg,true);break
      case 'town':modal.close();choose(c.s.regions[+arg].owner,+arg,true,+sub);break
      case 'tab':c.region=null;c.town=null;c.partner=null;c.tab=arg;D.paint(true);break
      case 'corridor':c.partner=+arg;D.right(true);break
      case 'transportMap':
        if(narrow.matches)c.right=false
        layer('transport');c.map.home();break
      case 'compare':M.show('analytics');modal.querySelector('[data-view="compare"]').click();break
      case 'nationalHistory':c.countryFilter=c.selected;c.type='all';c.query='';D.feed();M.show('history');break
      case 'worldHistory':c.countryFilter='';c.query='';M.show('history');break
      case 'play':c.running=!c.running;carry=0;D.top();if(!c.running)autosave(true);break
      case 'jump':await advance();break
      case 'stopJump':advancing=false;break
      case 'years':$('years').value=arg;break
      case 'speed':p.speed=+arg;c.running=true;saveSettings();D.top();break
      case 'step':c.running=false;step(1);break
      case 'left':case 'right':case 'bottom':
        c[act]=!c[act]
        if(narrow.matches&&act!=='bottom'&&c[act])c[act==='left'?'right':'left']=false
        D.layout();break
      case 'hide':
        if(c.left||c.right||c.bottom){
          c.layout=[c.left,c.right,c.bottom];c.left=c.right=c.bottom=false
        }else [c.left,c.right,c.bottom]=c.layout||[!narrow.matches,!narrow.matches,true]
        D.layout();break
      case 'nextMode':layer(modes[(modes.indexOf(c.mode)+1)%modes.length]);break
      case 'in':c.map.zoom(1.38);break
      case 'out':c.map.zoom(1/1.38);break
      case 'home':c.map.home();break
      case 'search':
        if($('searchBox').hidden){$('searchBox').hidden=false;$('searchBox').focus()}
        else{c.filter='';D.ranking()}
        break
      case 'layers':if(arg)layer(arg);else openPopup(el,act,modes,c.mode);break
      case 'rank':if(arg){c.metric=arg;D.ranking()}else openPopup(el,act,metrics,c.metric);break
      case 'type':if(arg){c.type=arg;D.feed()}else openPopup(el,act,types,c.type);break
      default:M.show(act,arg?+arg:undefined)
    }
  }
  function report(e){
    console.error(e)
    const msg=e.message==='version'?t('Несовместимая версия сохранения','Unsupported save version'):t('Не удалось выполнить действие. Проверьте файл и доступ к хранилищу.','Action failed. Check the file and storage access.')
    if(modal.open)alert(msg)
    else toast(msg)
  }
  document.addEventListener('pointerdown',e=>{
    pressed=true
    if(!e.target.closest('#popup,[data-act="layers"],[data-act="rank"],[data-act="type"]'))popup.hidden=true
    if(p.sound&&!audio)sound()
  })
  document.addEventListener('pointerup',()=>pressed=false)
  document.addEventListener('pointercancel',()=>pressed=false)
  window.addEventListener('blur',()=>pressed=false)
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-act]')
    if(el)run(el.dataset.act,el).catch(report)
    if(e.target===modal){
      const r=modal.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
    }
  })
  document.addEventListener('fullscreenchange',()=>paint())
  document.addEventListener('input',e=>{
    const el=e.target
    if(el.type==='range'&&el.nextElementSibling?.tagName==='OUTPUT')el.nextElementSibling.textContent=el.value+el.nextElementSibling.dataset.unit
    if(el.id==='searchBox'){c.filter=el.value;D.countries()}
    if(el.id==='role')M.roleInfo()
    if(['seed','land','countWorld','temperature'].includes(el.id))M.preview()
    if(el.id==='partner')M.pact()
    if(['category','who','query'].includes(el.id)){
      c.type=$('category').value;c.countryFilter=$('who').value===''?'':+$('who').value;c.query=$('query').value
      M.historyRows();D.feed()
    }
  })
  $('import').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file||!confirmReplace())return
    try{
      if(file.size>64*1024*1024)throw Error('size')
      const data=Archive.decode(await file.text())
      await busy(()=>load(data))
    }catch(err){report(err)}
  }
  $('modal').addEventListener('submit',e=>{e.preventDefault();enact()})
  modal.addEventListener('close',()=>{if(!modal.open){Replay.close();M.clearDraft()}})
  document.addEventListener('keydown',e=>{
    if(modal.open){
      if(e.code==='Enter'&&modal.className==='create'&&e.target.tagName==='INPUT'){e.preventDefault();run('generate').catch(report)}
      return
    }
    if(advancing&&e.code==='Escape')advancing=false
    if(e.ctrlKey||e.altKey||e.metaKey||!$('busy').hidden)return
    if(c.playing&&e.code==='KeyJ'&&e.target.tagName!=='INPUT'){e.preventDefault();M.show('advance');return}
    if(e.target.tagName==='INPUT'){if(e.code==='Escape')run('search');return}
    if(c.playing){

      const arrows={ArrowLeft:[-80,0],ArrowRight:[80,0],ArrowUp:[0,-80],ArrowDown:[0,80]}
      const delta=e.shiftKey?arrows[e.code]:null
      if(delta){e.preventDefault();c.map.pan(...delta);return}
      if(e.code==='KeyB'){e.preventDefault();M.show('markets');return}
      if(e.code==='F6'){
        e.preventDefault();c.navigation=!c.navigation
        if(c.navigation)$('brand').focus()
        toast(c.navigation?t('Tab переключает фокус. F6 — вернуться к карте.','Tab moves focus. F6 returns to the map.'):t('Управление картой','Map controls'))
        return
      }
      if(c.navigation&&['Tab','Space','Enter'].includes(e.code))return
    }
    if(e.code==='Escape'&&!popup.hidden){popup.hidden=true;return}
    const cmd={Space:'play',ArrowRight:'step',Digit1:'speed:1',Digit2:'speed:3',Digit3:'speed:12',Digit4:'speed:60',KeyM:'nextMode',KeyY:'futures',KeyA:'analytics',KeyH:'history',KeyS:'save',KeyL:'load',KeyF:'fullscreen',Escape:'menu',Tab:'hide',Slash:'keys',Equal:'in',Minus:'out',Digit0:'home',NumpadAdd:'in',NumpadSubtract:'out'}[e.code]
    if(cmd&&(c.playing||['fullscreen','load','keys'].includes(cmd))){
      e.preventDefault()
      if(!e.repeat||['step','in','out'].includes(cmd))run(cmd).catch(report)
    }
  })
  saveSettings()
  D.intro()
  refresh().then(()=>{if(!c.playing)D.intro()})
})()

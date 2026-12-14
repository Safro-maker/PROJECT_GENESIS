(() => {
  'use strict'
  const {ctx:c,$,t,esc,name,icon,flag,fmt,date,label,icons,types,roles,btn,action,options}=UI
  const p=c.prefs
  const apply=(act='apply',txt=t('Применить','Apply'),ico='Check')=>'<div class="buttons">'+action(act,'','action primary',ico,txt)+'</div>'
  const field=(title,html)=>'<label class="field"><span>'+title+'</span>'+html+'</label>'
  const select=(key,items,val,get)=>'<select id="'+key+'">'+options(items,val,get)+'</select>'
  const range=(key,title,val,min,max,unit='')=>field(title,'<input id="'+key+'" type="range" min="'+min+'" max="'+max+'" value="'+val+'"><output data-unit="'+unit+'">'+val+unit+'</output>')
  const note=text=>'<p class="note">'+text+'</p>'
  const nationPicker=(key,id,except,dead=false)=>select(key,c.s.nations.filter(n=>(dead||n.alive)&&n.id!==except).map(n=>n.id),id,k=>name(c.s.nations[k].name))
  const roleText=()=>[t('Все решения принимают сами страны. Наблюдайте за развитием мира.','Nations govern themselves. Watch the world evolve.'),t('Выберите любую страну, чтобы изменить её экономику, ресурсы, климат и общество.','Select any nation to edit its economy, resources, climate and society.'),t('Задайте бюджет, приоритет науки и дипломатический курс одной страны.','Set fiscal policy, research goals and diplomacy for a single nation.')][roles.indexOf($('role').value)]
  const roleChoice=role=>field(label('mode'),select('role',roles,role))+'<p class="note" id="roleText"></p>'
  const keys=()=>[['Space',t('Пуск / пауза','Play / pause')],['→',t('Следующий месяц','Next month')],['J',label('advance')],['B',label('markets')],['Y',label('futures')],['Shift + ↑↓←→',t('Перемещение карты','Pan map')],['F6',t('Навигация клавишей Tab','Toggle tab navigation')],['1 – 4',t('Скорость времени','Simulation speed')],['+ / − / 0',t('Масштаб / весь мир','Zoom / fit world')],['Tab',t('Скрыть / вернуть панели','Toggle panels')],['M',t('Следующий слой карты','Next map layer')],['A',label('analytics')],['H',label('history')],['S / L',t('Сохранить / загрузить','Save / load')],['F',t('Полный экран','Full screen')],['Esc',t('Закрыть окно / меню','Close dialog / menu')],['?',label('keys')]].map(([k,v])=>field(v,'<kbd>'+k+'</kbd>')).join('')+note(t('Тяните карту мышью, вращайте колесо для приближения. Щелчок по городу открывает его регион.','Drag to pan and scroll to zoom. Click a city to inspect its region.'))
  let previewTimer, draft
  function configuration(){
    return {seed:$('seed').value.trim()||'Elysium',count:+$('countWorld').value,land:+$('land').value/100,temperature:+$('temperature').value}
  }
  function geography(config){
    const key=JSON.stringify(config)
    if(draft?.key!==key)draft={key,geo:Atlas.generate(config.seed,config.count,config.land,config.temperature)}
    return draft.geo
  }
  function preview(){
    clearTimeout(previewTimer)
    previewTimer=setTimeout(()=>{
      if(!$('preview')||!$('modal').open)return
      const geo=geography(configuration())
      Atlas.preview($('preview'),geo)
      $('geoInfo').textContent=t('Регионы','Regions')+'  '+geo.regions.length+'    /    '+t('Средняя температура суши','Mean land temperature')+'  '+
        fmt(geo.climate.reduce((v,k)=>v+k,0)/geo.regions.reduce((v,r)=>v+r.area,0))+' °C'
    },140)
  }
  function setup(){
    return '<div class="worldConfig"><div class="previewPane"><canvas id="preview"></canvas><div id="geoInfo"></div>'+
      note(t('Начальные границы в январе 2000 г. За следующие 20 лет страны развиваются самостоятельно.','Initial borders in January 2000. Nations develop independently over the next 20 years.'))+
      '</div><div class="controlsPane">'+field(t('Ключ мира','World seed'),'<input type="text" id="seed" maxlength="64" value="Elysium">'+btn('dice','Dices',t('Случайный ключ','Random seed')))+
      range('countWorld',t('Государства','Nations'),16,8,24)+range('land',t('Доля суши','Land coverage'),48,32,60,'%')+
      range('temperature',t('Сдвиг климата','Temperature offset'),0,-5,5,' °C')+
      roleChoice('observer')+
      apply('generate',t('Создать мир','Generate world'),'Orbit')+'</div></div>'
  }
  function settings(){
    const toggle=(key,text)=>field(text,'<input id="'+key+'" type="checkbox" '+(p[key]?'checked':'')+'>')
    return field(t('Язык','Language'),select('lang',[0,1],p.lang,i=>['Русский','English'][i]))+
      field(t('Детализация карты','Map detail'),select('quality',[1,2],p.quality,i=>i===1?t('Стандартная','Standard'):t('Высокая','High')))+
      toggle('labels',t('Названия на карте','Map labels'))+toggle('routes',t('Маршруты','Routes'))+toggle('motion',t('Анимация','Motion'))+
      toggle('sound',t('Звуковая атмосфера','Ambient audio'))+
      field(t('Автосохранение','Autosave'),select('autosave',[0,6,12,60],p.autosave,i=>i?i+t(' мес.',' months'):t('Выкл.','Off')))+
      toggle('stopWar',t('Пауза при начале конфликта','Pause on conflict'))+
      '<div class="buttons">'+action('keys')+action('preferences','','action primary','Check',t('Применить','Apply'))+'</div>'
  }
  function slots(save){
    const rows=save?['1','2','3']:c.slots.map(v=>v.slot)
    return rows.map(k=>{
      const slot=c.slots.find(v=>v.slot===k)
      const title=k==='auto'?t('Авто','Auto'):t('Слот ','Slot ')+k
      return '<div class="slot"><button data-act="'+(save?'write':'read')+':'+k+'">'+icon(k==='auto'?'RefreshCw':'HardDrive',22)+'<div>'+title+
        (slot?' · '+esc(slot.seed)+'<small>'+date(slot.month,true)+' &nbsp; / &nbsp; '+new Date(slot.time).toLocaleString(t('ru','en-GB'))+'</small>':'<small>'+t('Свободно','Empty')+'</small>')+
        '</div><i></i>'+icon(save?'Save':'ChevronRight',18)+'</button>'+(!save?btn('delete:'+k,'Trash2',t('Удалить','Delete')):'')+'</div>'
    }).join('')+(rows.length?'':note(t('Здесь появятся сохранённые миры. Можно загрузить мир из файла.','No saved worlds yet. You can import one from a file.')))+
      (save?action('export','','action','Download',t('Скачать файл мира','Export world file')):action('import','','action','Upload',t('Загрузить из файла','Import world file')))+
      note(t('Слоты хранятся в этом браузере. Для переноса используйте файл мира.','Slots are stored in this browser. Use a world file to transfer saves.'))
  }
  function historyRows(){
    const filter=$('who').value, q=$('query').value.toLowerCase().trim()
    const matches=c.s.events.filter(e=>(c.type==='all'||e.type===c.type)&&
      (!filter||e.a===+filter||e.b===+filter)&&(!q||(e.title[p.lang]+' '+e.detail[p.lang]).toLowerCase().includes(q)))
    $('events').innerHTML=matches.reverse().map(Dashboard.eventRow).join('')||note(t('Событий не найдено','No events found'))
    $('events').scrollTop=0
  }
  function history(){
    return '<div class="filters">'+select('category',types,c.type)+select('who',['',...c.s.nations.map(n=>n.id)],c.countryFilter,i=>i===''?t('Все страны','All nations'):name(c.s.nations[i].name))+
      '<input id="query" type="search" maxlength="60" placeholder="'+t('Найти событие','Find an event')+'" value="'+esc(c.query)+'"></div><div id="events"></div>'
  }
  function event(id){
    const s=c.s,e=s.events.find(e=>e.id===id)
    const cause=s.events.find(x=>x.id===e.cause)
    const follow=s.events.filter(x=>x.cause===e.id)
    const town=Number.isInteger(e.region)&&Number.isInteger(e.town)&&s.regions[e.region]?.towns[e.town]
    const chain=(txt,items)=>items.length?'<h4>'+txt+'</h4>'+items.map(Dashboard.eventRow).join(''):''
    return '<small>'+date(e.month,true)+' &nbsp; / &nbsp; '+label(e.type)+'</small><h2>'+name(e.title)+'</h2><p>'+name(e.detail)+'</p><div class="participants">'+
      [e.a,e.b].filter(i=>i!=null).map(i=>s.nations[i].alive?'<button class="action" data-act="locate:'+i+'">'+flag(s.nations[i])+name(s.nations[i].name)+icon('ArrowUpRight',15)+'</button>':'').join('')+
      (town?action('town:'+e.region+':'+e.town,'','action','MapPin',name(town.name)):'')+'</div>'+
      chain(t('Предыстория','Preceded by'),cause?[cause]:[])+chain(t('Что было дальше','What followed'),follow)+
      '<div class="buttons">'+action('history','history')+'</div>'
  }
  const names={taxes:['Налоги, %','Taxes, %'],research:['Наука, % ВВП','Research, % GDP'],welfare:['Соцрасходы, % ВВП','Welfare, % GDP'],temperature:['Изменение, °C','Change, °C'],debt:['Долг, млрд $','Debt, $B'],gdp:['ВВП, млрд $','GDP, $B'],pop:['Население, млн','Population, M']}
  function controls(god){
    const n=c.s.nations[c.selected]
    const regions=c.s.regions.filter(r=>r.owner===n.id)
    names.transport=['Дороги, % ВВП','Roads, % GDP']
    const input=(key,lo,hi,val=n[key])=>{
      const start=Math.min(hi,Math.max(lo,Math.round(val*100)/100))
      return field(name(names[key])||label(key),'<input type="number" step="any" min="'+lo+'" max="'+hi+'" data-key="'+key+'" value="'+start+'" required>')
    }
    const fields=(key,items,val)=>select(key,items,val).replace('<select','<select data-key="'+key+'"')
    return '<h2>'+flag(n)+name(n.name)+'</h2><form id="policyForm"><div class="edits">'+input('taxes',10,48)+input('research',1,10)+input('welfare',5,28)+
      field(t('Научный приоритет','Research focus'),fields('focus',Engine.fields,n.focus))+
      input('transport',0,6)+field(t('Строительство','Road priority'),'<select data-key="priority">'+
        options(['',...regions.map(r=>r.id)],n.priority??'',id=>id===''?t('Все регионы','All regions'):name(c.s.regions[id].name))+'</select>')+
      (god?field(t('Правление','Government'),fields('gov',Engine.govs,n.gov))+input('stability',0,100)+input('pop',.1,100000)+input('tech',0,100)+input('gdp',.1,1e7)+input('debt',0,1e7)+
        ['ore','food','energy'].map(k=>input(k,.1,3,n.resources[k])).join('')+input('temperature',-10,10,0)+input('roads',0,100):'')+'</div></form>'+
      note(t('Можно направить четверть дорожного бюджета в один регион. Остаток распределится поровну между всеми регионами.','Choose a priority region to receive 25% of road spending. The remainder is shared evenly across all regions.'))+
      (god?note(t('Температура меняется относительно текущей. Новая обеспеченность ресурсом задаётся для всех регионов страны.','Temperature is a relative change. A new resource multiplier applies to all regions.')):'')+
      (c.s.nations.some(m=>m.alive&&m.id!==n.id)?'<h4>'+label('diplomacy')+'</h4><div class="filters">'+nationPicker('partner',null,n.id)+'<div id="pact"></div></div>':'')+apply('enact')
  }
  function pact(){
    if(!$('partner'))return
    const a=c.selected,b=+$('partner').value
    const link=c.s.links.find(l=>l.a===a&&l.b===b||l.a===b&&l.b===a)
    $('pact').innerHTML=select('status',['peace','trade','alliance','sanction','dispute','war'],link.status)
  }
  function menu(){
    return '<div class="menuList">'+['resume','save','load','create','mode','analytics','markets','replay','settings','keys'].map(k=>action(k)).join('')+
      action('landing','','action','House',t('Главное меню','Main menu'))+'</div>'+note(t('Ключ мира','World seed')+' · '+esc(c.s.seed))
  }
  function mode(){
    return roleChoice(c.role)+'<div id="controlOf">'+field(t('Ваша страна','Your nation'),nationPicker('player',c.s.player??c.selected))+'</div>'+apply('changeRole')
  }
  function advance(){
    return field(t('Сколько лет пройдёт','Years to simulate'),'<input type="number" id="years" min="1" max="1000" value="10" required>')+
      '<div class="quickYears">'+[1,10,50,100,500,1000].map(y=>'<button class="action" data-act="years:'+y+'">+'+y+'</button>').join('')+'</div>'+
      note(t('Каждый месяц рассчитывается полностью. Остановить время можно в любой момент. Изменения останутся в текущем мире.','Every month is simulated. Stop at any time. Changes remain in your current world.'))+
      apply('jump',label('advance'),'FastForward')
  }
  const templates={menu,create:setup,load:()=>slots(false),save:()=>slots(true),keys,settings,history,event,analytics:()=>'',markets:()=>'',futures:()=>'',replay:()=>'',mode,policy:()=>controls(false),edit:()=>controls(true),advance}
  function show(key,arg){
    const m=$('modal')
    Replay.close()
    $('popup').hidden=$('hint').hidden=true
    const title=key==='event'?'history':key
    m.className=key
    m.innerHTML='<header>'+icon(icons[title],21)+'<h3>'+label(title)+'</h3><i></i>'+btn('close','X',t('Закрыть','Close')+' · Esc')+'</header><section id="body">'+templates[key](arg)+'</section>'
    if(!m.open)m.showModal()
    $('body').scrollTop=0
    if($('role'))roleInfo()
    if(key==='create')preview()
    if(key==='analytics') Analytics.mount($('body'),c.s,p.lang,c.selected,id=>{m.close(); App.choose(id,null,true)})
    if(key==='markets') Markets.mount($('body'),c.s,p.lang,c.selected,id=>{m.close(); App.choose(id,null,true)})
    if(key==='futures') Scenarios.mount($('body'),c.s,c.selected,App.acceptPolicy)
    if(key==='replay') Replay.open($('body'),arg)
    if(key==='history')historyRows()
    pact()
  }
  function roleInfo(){
    $('roleText').textContent=roleText()
    if($('controlOf'))$('controlOf').hidden=$('role').value!=='ruler'
  }
  globalThis.Dialogs={show,roleInfo,pact,historyRows,preview,configuration,geography,clearDraft:()=>{draft=null;clearTimeout(previewTimer)}}
})()

(() => {
  'use strict'
  const {ctx:c,$,t,esc,name,icon,flag,fmt,pop,cash,signed,pct,date,label,icons,types,metrics,value,tip,btn,action}=UI
  const head=(text,ico,more='')=>'<div class="section">'+icon(ico,15)+text+'<i></i>'+more+'</div>'
  const row=(text,num,ico,cls='')=>'<div class="row">'+(ico?icon(ico,16):'')+text+'<i></i><b class="'+cls+'">'+num+'</b></div>'
  const bar=(text,v,color='var(--accent)')=>'<div class="bar">'+row(text,fmt(v,0))+'<div><div style="width:'+Math.min(100,Math.max(0,v))+'%;background:'+color+'"></div></div></div>'
  const diff=v=>'<span class="'+(v>=0?'up':'down')+'">'+signed(v)+'%</span>'
  const emblem='<img src="assets/emblem.svg" width="38" alt="">'
  const logo='<svg class="wordmark" viewBox="0 0 442 50" fill="none" stroke="currentColor" stroke-width="5.5"><path d="M53 4H24A21 21 0 0 0 24 46H52V26H31M78 4H125M78 25H119M78 46H125M151 49V4H153L195 46H197V1M224 4H271M224 25H265M224 46H271M343 4H307A10.5 10.5 0 0 0 307 25H332A10.5 10.5 0 0 1 332 46H295M368 1V49M441 4H406A10.5 10.5 0 0 0 406 25H430A10.5 10.5 0 0 1 430 46H394"/></svg>'
  const sound=()=>btn('sound',c.prefs.sound?'Volume2':'VolumeX',t('Звук','Sound'))
  const full=()=>btn('fullscreen',document.fullscreenElement?'Minimize':'Maximize',t('Полный экран','Full screen')+' · F')
  function intro(){
    const latest=c.slots[0],resume=c.s||latest
    const item=(act,key=act,primary=false)=>'<button data-act="'+act+'" class="menuItem '+(primary?'primary':'')+'">'+icon(icons[key],21)+label(key)+'<i></i>'+icon('ChevronRight',16)+'</button>'
    $('landing').innerHTML='<div class="corner"><button data-act="lang">'+icon('Globe',16)+t('RU','EN')+'</button>'+sound()+full()+'</div>'+
      '<div class="titleBlock"><div class="project"><span></span>PROJECT<span></span></div><h1 aria-label="PROJECT GENESIS">'+logo+'</h1><div class="strap">'+t('Симулятор автономной цивилизации','Autonomous civilization simulator')+'</div>'+
      '<nav>'+(resume?item('resume','resume',true):'')+item('create','create',!resume)+item('load')+item('settings')+'</nav></div>'+
      '<div class="version">'+emblem+'<span>GENESIS &nbsp; / &nbsp; V 1.1.0</span></div>'
  }
  function top(){
    const s=c.s,w=Engine.stats(s).world
    const cell=(key,ico,val,txt)=>'<button class="global '+key+'" data-act="analytics">'+icon(ico,21)+'<div><span>'+txt+'</span><b>'+val+'</b></div></button>'
    $('top').innerHTML='<button data-act="menu" id="brand"'+tip(label('menu')+' · Esc')+'>'+emblem+'<div>PROJECT<strong>GENESIS</strong></div>'+icon('ChevronDown',14)+'</button>'+
      cell('pop','Users',pop(w.pop),label('pop'))+cell('gdp','Coins',cash(w.gdp),t('Мировой ВВП','World GDP'))+cell('stability','Scale',fmt(w.stability,1),label('stability'))+
      cell('tech','Cpu',fmt(w.tech,1),label('tech'))+'<i></i><button id="clock" data-act="advance"'+tip(label('advance')+' · J')+'>'+icon('CalendarDays',17)+date(s.month,true)+icon('ChevronDown',13)+'</button><div class="time">'+
      btn('play',c.running?'Pause':'Play',(c.running?t('Пауза','Pause'):t('Пуск','Play'))+' · Space','run '+(c.running?'on':''))+
      btn('step','StepForward',t('Один месяц','One month')+' · →')+
      [1,3,12,60].map((x,i)=>'<button data-act="speed:'+x+'" class="speed '+(c.prefs.speed===x?'active':'')+'"'+tip(x+t(' мес/с',' mo/s')+' · '+(i+1))+'>'+x+'×</button>').join('')+
      '</div><div class="gear">'+btn('save','Save',label('save')+' · S')+full()+btn('settings','Settings',label('settings'))+'</div>'
  }
  function ranking(){
    $('ranking').innerHTML='<div class="panelHead">'+icon('Flag',17)+t('Государства','Nations')+'<span id="count"></span><i></i>'+btn('left','PanelLeftClose',t('Свернуть','Collapse'))+'</div>'+
      '<div class="rankFilter"><button class="dropdown" data-act="rank">'+icon(icons[c.metric],16)+label(c.metric)+'<i></i>'+icon('ChevronDown',15)+'</button>'+btn('search','Search',t('Поиск страны','Search nations'),c.filter?'active':'')+'</div>'+
      '<input type="search" id="searchBox" placeholder="'+t('Найти страну','Search nations')+'" value="'+esc(c.filter)+'" '+(c.filter?'':'hidden')+'>'
    $('leftFoot').innerHTML=action('analytics','','analytics','ChartSpline',t('Аналитика','Analytics'))+action('markets','','analytics','ChartNoAxesCombined',t('Рынки','Markets'))
    countries()
  }
  function countries(){
    const all=c.s.nations.filter(n=>n.alive).sort((a,b)=>b[c.metric]-a[c.metric])
    $('count').textContent=all.length
    $('countries').innerHTML=all.map((n,i)=>n.name.some(v=>v.toLowerCase().includes(c.filter.trim().toLowerCase()))?
      '<button class="nation '+(n.id===c.selected?'current':'')+'" data-act="nation:'+n.id+'"><small>'+(i+1)+'</small>'+flag(n)+'<span>'+name(n.name)+'</span>'+(c.s.player===n.id?icon('Crown',13):'')+'<i></i><b>'+value(n,c.metric)+'</b></button>':'').join('')||'<p>'+t('Стран не найдено','No results')+'</p>'
  }
  function trend(n,key){
    const history=c.s.history.slice(-24).filter(y=>y.month<c.s.month&&Number.isFinite(y.nations[n.id]?.[key]))
    const data=history.map(y=>y.nations[n.id][key]).concat(n[key])
    const min=Math.min(...data),d=Math.max(...data)-min||1
    const path=data.map((v,i)=>(i?'L':'M')+(244*i/Math.max(1,data.length-1)).toFixed(2)+' '+(54-49*(v-min)/d).toFixed(2)).join('')
    const change=data.at(-2)?diff((n[key]/data.at(-2)-1)*100):''
    return '<button class="trend" data-act="compare"'+tip(t('Изменение с предыдущего годового среза. Сравнить страны','Change since previous annual reading. Compare nations'))+'>'+row(label(key),cash(n.gdp)+' '+change,'TrendingUp')+
    '<svg viewBox="0 0 244 60" preserveAspectRatio="none"><defs><linearGradient id="tint" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#38D9C5" stop-opacity=".26"/><stop offset="1" stop-color="#38D9C5" stop-opacity="0"/></linearGradient></defs><path d="'+path+' L244 60 H0Z" fill="url(#tint)"/><path d="'+path+'" stroke="#38D9C5" stroke-width="1.7" fill="none"/></svg>'+
    '<small>'+(2000+Math.floor((history[0]?.month??c.s.month)/12))+'<i></i>'+date(c.s.month)+'</small></button>'
  }
  function cityList(n){
    const regions=c.s.regions.filter(r=>r.owner===n.id).sort((a,b)=>b.capital-a.capital||b.pop-a.pop)
    return head(t('Города и регионы','Cities & regions'),'Building2',String(n.territory))+regions.map(r=>
      '<button class="city row" data-act="city:'+r.id+'">'+icon(r.capital?'Star':'MapPin',14)+name(r.name)+
      (r.towns.length?'<span class="townCount"'+tip(t('Дополнительные города','Satellite towns'))+'>+'+r.towns.length+'</span>':'')+
      '<i></i><b>'+pop(r.pop)+'</b>'+icon('ChevronRight',13)+'</button>').join('')
  }
  function cityInfo(r){
    const town=r.towns[c.town],center=r.pop-r.towns.reduce((a,t)=>a+t.pop,0)
    const place=town||r
    const limit=Engine.townLimit(r),n=c.s.nations[r.owner]
    return '<button data-act="'+(town?'city:'+r.id:'tab:overview')+'" class="back">'+icon('ChevronLeft',15)+(town?name(r.name):label('cities'))+'</button><h2>'+name(place.name)+'</h2>'+
      (town?row(t('Основание','Founded'),date(town.founded),'CalendarDays')+row(label('pop'),pop(town.pop),'Users')+
      row(t('Доля в регионе','Regional share'),pct(100*town.pop/r.pop))+head(t('Регион','Region')+' · '+name(r.name),'Map'):'')+
      row(r.capital?t('Столичный регион','Capital region'):t('Регион','Region'),label(r.biome),'MapPin')+
      row(t('Всего жителей','All residents'),pop(r.pop),'Users')+row(t('Культура','Culture'),name(r.culture),'Landmark')+
      row(label('climate'),fmt(r.climate,0)+' °C','Thermometer')+
      bar(label('roads')+(n.priority===r.id?' ★':''),r.roads)+
      (r.towns.length<limit?'<div'+tip(t('Строительство зависит от плотности, дорог, ресурсов, стабильности и занятости','Construction depends on density, roads, resources, stability and jobs'))+'>'+bar(t('Новый город','New town'),r.expansion,'var(--gold)')+'</div>':'')+
      head(label('cities'),'Building2')+
      '<button class="city row '+(!town?'active':'')+'" data-act="city:'+r.id+'">'+icon(r.capital?'Star':'Building2',14)+name(r.name)+'<i></i><b>'+pop(center)+'</b>'+icon('ChevronRight',13)+'</button>'+
      r.towns.map((v,k)=>'<button class="city row '+(town===v?'active':'')+'" data-act="town:'+r.id+':'+k+'">'+icon('MapPin',14)+name(v.name)+'<i></i><b>'+pop(v.pop)+'</b>'+icon('ChevronRight',13)+'</button>').join('')+
      head(label('resources'),'Pickaxe')+['food','ore','energy'].map(k=>row(label(k),fmt(r[k],2)+'×')).join('')+
      row(t('Ущерб','Damage'),pct(r.damage*100),'TriangleAlert')+action('tab:transport','transport','action branch')
  }
  function transport(n){
    const routes=c.s.links.filter(l=>l.a===n.id||l.b===n.id).sort((a,b)=>b.freight-a.freight)
    const other=l=>c.s.nations[l.a===n.id?l.b:l.a]
    const total=routes.reduce((a,l)=>a+l.freight,0)
    const cap=routes.reduce((a,l)=>a+l.capacity,0)
    const pctLoad=l=>100*l.freight/l.capacity
    const status=v=>v<50?'var(--accent)':v<85?'#ffcf70':'#f77967'
    const pair=routes.find(l=>other(l).id===c.partner)
    if(pair){
      const m=other(pair)
      const route=pair.a===n.id?1:-1
      return '<button class="back" data-act="tab:transport">'+icon('ChevronLeft',14)+label('transport')+'</button>'+
        '<h2>'+flag(m)+name(m.name)+'</h2>'+
        row(label('diplomacy'),label(pair.status),'Handshake')+
        row(label('trade'),cash(pair.trade),'Coins')+
        bar(label('freight')+' %',pctLoad(pair),status(pctLoad(pair)))+
        row(t('Грузы','Freight'),fmt(pair.freight,2)+' / '+fmt(pair.capacity,2))+
        head(t('Грузопоток','Commodity flows'),'Ship')+
        ['food','energy','ore'].map((k,i)=>{
          const v=pair.cargo[k]*route
          return row(label(k),(v>0?'↗ ':v<0?'↙ ':'')+fmt(Math.abs(v),3),['Wheat','Zap','Pickaxe'][i],v>0?'outbound':v<0?'inbound':'')
        }).join('')+
        '<p class="footnote">'+t('↗ Экспорт · ↙ Импорт. Грузы указаны в млн условных единиц в год. В торговый оборот также входят услуги.','↗ Exports · ↙ Imports. Freight in millions of model units per year. Trade also includes services.')+'</p>'+
        head(label('roads'),'Route')+
        bar(name(n.name),n.roads)+bar(name(m.name),m.roads,'var(--gold)')+
        action('nation:'+m.id,'','action branch','ArrowUpRight',t('Открыть страну','Open nation'))
    }
    return row(t('Расходы на дороги','Road spending'),cash(n.gdp*n.transport/100),'Coins')+
      row(t('Доля ВВП','GDP share'),pct(n.transport))+
      row(t('Приоритет','Priority'),n.priority==null?t('Все регионы','All regions'):name(c.s.regions[n.priority].name))+
      bar(label('roads'),n.roads)+
      (cap?bar(label('freight')+' %',100*total/cap,status(100*total/cap)):'')+
      action('transportMap','','action branch','Route',t('Показать сеть','Show network'))+
      head(t('Грузовые маршруты','Trade routes'),'Ship')+
      (routes.length?'<small>'+t('Партнёр · объём · загрузка','Partner · freight · load')+'</small>':t('Нет партнёров','No partners'))+
      routes.map(l=>'<button class="row city corridor" data-act="corridor:'+other(l).id+'">'+flag(other(l))+name(other(l).name)+'<i></i><b>'+fmt(l.freight)+'</b><b style="color:'+status(pctLoad(l))+'">'+fmt(pctLoad(l),0)+'%</b>'+icon('ChevronRight',13)+'</button>').join('')+
      head(t('Дороги в регионах','Regional roads'),'Route')+c.s.regions.filter(r=>r.owner===n.id).sort((a,b)=>a.roads-b.roads).map(r=>
        '<button class="row city" data-act="city:'+r.id+'">'+icon(r.id===n.priority?'Star':'MapPin',14)+name(r.name)+'<i></i><b>'+fmt(r.roads,0)+'/100</b>'+icon('ChevronRight',13)+'</button>').join('')
  }
  function detail(n){
    const s=c.s
    if(c.region!=null)return cityInfo(s.regions[c.region])
    switch(c.tab){
      case 'transport':return transport(n)
      case 'economy':return trend(n,'gdp')+row(t('Бюджет','Budget'),cash(n.budget),'Wallet',n.budget<0?'down':'up')+
        row(t('Госдолг','Debt'),cash(n.debt))+row(t('Налоги','Taxes'),pct(n.taxes))+row(t('Инфляция','Inflation'),pct(n.inflation))+
        row(t('Экспорт','Exports'),cash(n.exports))+row(t('Импорт','Imports'),cash(n.imports))+
        action('markets','markets','action branch')+
        head(t('Отрасли','Sectors'),'Factory')+row(label('industry'),cash(n.industry))+row(t('Сельское хозяйство','Agriculture'),cash(n.agriculture))+row(label('energy'),cash(n.energy))+
        head(t('Ресурсы и цены','Resources & prices'),'Pickaxe')+
        '<small>'+t('Запасы ×  ·  Мировая цена (база 100)','Endowment ×  ·  Global price (base 100)')+'</small>'+
        ['food','ore','energy'].map(k=>row(label(k),fmt(n.resources[k],2)+'× &nbsp; '+fmt(s.prices[k],1))).join('')+
        head(t('Покрытие спроса','Demand coverage'),'Scale')+
        '<small>'+t('Выпуск → после обмена','Production → after trade')+'</small>'+
        ['food','ore','energy'].map(k=>row(label(k),fmt(n.production[k]/n.demand[k]*100,0)+'% → '+fmt((1+n.net[k]/n.demand[k])*100,0)+'%',null,n.net[k]<0?'down':'up')).join('')+
        head(t('Главные партнёры','Top trade partners'),'Ship')+
        (s.links.filter(l=>(l.a===n.id||l.b===n.id)&&l.trade>0).sort((a,b)=>b.trade-a.trade).slice(0,5).map(l=>{
          const partner=s.nations[l.a===n.id?l.b:l.a]
          return '<button class="row city" data-act="nation:'+partner.id+'">'+flag(partner)+name(partner.name)+'<i></i><b>'+cash(l.trade)+'</b></button>'
        }).join('')||'<small>'+t('Нет торговых связей','No trade links')+'</small>')
      case 'society':return row(label('pop'),pop(n.pop),'Users')+row(t('Рождаемость','Births'),fmt(n.births)+'‰')+
        row(t('Смертность','Deaths'),fmt(n.deaths)+'‰')+row(t('Миграция','Net migration'),signed(n.migration*1000)+t(' тыс.','k'))+row(t('Годовой доход','Annual income'),'$'+fmt(n.income,0))+
        row(t('Безработица','Unemployment'),pct(n.unemployment))+head(t('Возраст','Age structure'),'Clock3')+
        '<div class="ages">'+n.ages.map(v=>'<div style="width:'+100*v+'%"></div>').join('')+'</div>'+
        n.ages.map((v,i)=>row([t('Дети','Children'),t('Взрослые','Adults'),t('Пожилые','Seniors')][i],pct(v*100))).join('')+
        head(t('Культуры','Cultures'),'Globe')+cultures(n)+
        head(t('Индексы','Indices'),'Scale')+bar(label('life'),n.life)+bar(t('Медицина','Health'),n.health)+bar(t('Образование','Education'),n.education)+bar(t('Неравенство','Inequality'),n.inequality,'var(--gold)')
      case 'tech':return row(label('tech'),fmt(n.tech),'Cpu')+row(t('Исследования','Research'),pct(n.research)+' '+label('gdp'))+
        row(t('Приоритет','Priority'),label(n.focus))+head(t('Направления','Research fields'),'FlaskConical')+
        Engine.fields.map(k=>bar(label(k),n.fields[k],k===n.focus?'var(--gold)':undefined)).join('')+
        head(t('Специалисты','Specialists'),'GraduationCap')+Engine.fields.map(k=>row(label(k),s.agents.filter(a=>a.home===n.id&&a.field===k).length)).join('')
      case 'diplomacy':return row(t('Глава','Leader'),name(n.leader),'Crown')+bar(label('stability'),n.stability)+head(t('Отношения','Relations'),'Handshake')+
        s.links.filter(l=>(l.a===n.id||l.b===n.id)&&s.nations[l.a].alive&&s.nations[l.b].alive).sort((a,b)=>b.relation-a.relation).map(l=>{
          const m=s.nations[l.a===n.id?l.b:l.a]
          return '<button class="row relation" data-act="nation:'+m.id+'"'+tip(label('trade')+' '+cash(l.trade))+'>'+flag(m)+name(m.name)+'<i></i><small>'+label(l.status)+'</small><b class="'+(l.relation<0?'down':'up')+'">'+signed(l.relation,0)+'</b></button>'
        }).join('')
      default:return row(t('Столица','Capital'),name(s.regions[n.capital]?.name),'Star')+
        row(t('Глава','Leader'),name(n.leader),'Crown')+row(label('pop'),pop(n.pop),'Users')+
        trend(n,'gdp')+bar(label('stability'),n.stability)+bar(label('life'),n.life,'#78b4ed')+bar(label('tech'),n.tech,'var(--gold)')+cityList(n)
    }
  }
  function cultures(n){
    const counts=new Map()
    for(const r of c.s.regions)if(r.owner===n.id){
      const key=name(r.culture)
      counts.set(key,(counts.get(key)||0)+r.pop)
    }
    return [...counts].sort((a,b)=>b[1]-a[1]).map(([k,v])=>row(k,pct(100*v/n.pop))).join('')
  }
  function right(reset=false){
    const n=c.s.nations[c.selected],prev=$('detail')?.scrollTop||0
    const command=c.role==='god'?'edit':c.s.player===n.id?'policy':''
    $('right').innerHTML='<div class="profile">'+flag(n)+'<div><h2>'+name(n.name)+'</h2><small>'+label(n.gov)+' · '+name(n.culture)+'</small></div><i></i>'+
      btn('focus','LocateFixed',t('Показать на карте','Locate on map'))+btn('right','PanelRightClose',t('Свернуть','Collapse'))+'</div>'+
      '<nav class="tabs">'+['overview','economy','society','tech','transport','diplomacy'].map(k=>btn('tab:'+k,icons[k],label(k),c.tab===k&&c.region==null?'active':'')).join('')+'</nav>'+
      '<div id="detail">'+detail(n)+action('nationalHistory','','action countryNews','History',t('Хроника страны','National history'))+'</div>'+
      '<div class="command">'+(command?action(command,command,'action primary')+btn('futures','GitBranch',label('futures')+' · Y'):action('futures'))+'</div>'
    if(!reset)$('detail').scrollTop=prev
  }
  function eventRow(e){
    const n=c.s.nations[e.a]
    return '<button data-act="event:'+e.id+'" class="news '+e.type+'"><time>'+date(e.month)+'</time>'+icon(icons[e.type],16)+'<strong>'+name(e.title)+'</strong><span>'+name(e.detail)+'</span><i></i>'+flag(n)+'<small>'+name(n.name)+'</small>'+icon('ChevronRight',14)+'</button>'
  }
  function feed(){
    const events=c.s.events.filter(e=>c.type==='all'||e.type===c.type)
    $('feed').innerHTML='<div class="feedHead">'+icon('Radio',18)+label('history')+
      '<button data-act="type">'+label(c.type)+icon('ChevronDown',14)+'</button><i></i><button data-act="replay"'+tip(label('replay'))+'>'+icon('Map',15)+label('replay')+'</button><button data-act="worldHistory"'+tip(label('history'))+'>'+t('Вся история','Full history')+icon('ArrowUpRight',15)+'</button>'+
      btn('bottom','PanelBottomClose',t('Свернуть','Collapse'))+'</div><div id="latest">'+(events.slice(-4).reverse().map(eventRow).join('')||'<p>'+t('Нет событий в этой категории','No matching events')+'</p>')+'</div>'
  }
  function legend(){
    let colors=['#30466b','#32a79b','#e8c575'],tags=[t('Низк.','Low'),' ',t('Выс.','High')]
    switch(c.mode){
      case 'political':case 'geographic':return ''
      case 'climate':colors=['#9bc0de','#5d945f','#db8d51'];tags=['−12 °C','','+30 °C'];break
      case 'resources':colors=['#94b854','#db9962','#76bce5'];tags=['food','ore','energy'].map(label);break
      case 'diplomacy':colors=['#d45e58','#64788c','#35cbb2'];tags=['−100','0','+100']
        break
      case 'transport':colors=['#45dfc5','#ffcf70','#f77967'];tags=['<50%','50–85%','≥85%']
    }
    const key={economy:'gdp',population:'pop',transport:'freight'}[c.mode]||c.mode
    return '<div class="legend">'+(c.mode==='population'?t('Плотность · миграция','Density · migration'):label(key))+'<div>'+tags.map((tag,i)=>'<span style="--ink:'+colors[i]+'">'+tag+'</span>').join('')+'</div></div>'
  }
  function mapUI(){
    const side=(key,ico,txt)=>!c[key]?btn(key,ico,txt,'glass'):''
    $('mapUI').innerHTML='<div class="mapTop">'+side('left','PanelLeft',t('Государства','Nations'))+
      '<button class="glass" data-act="layers"'+tip(t('Слои карты','Map layers')+' · M')+'>'+icon('Layers',17)+label(c.mode)+icon('ChevronDown',14)+'</button><i></i>'+
      '<button class="glass role" data-act="mode"'+tip(label('mode'))+'>'+icon(icons[c.role],17)+(c.role==='ruler'?name(c.s.nations[c.s.player].name):label(c.role))+icon('ChevronDown',14)+'</button>'+side('right','PanelRight',label('overview'))+'</div>'+
      '<div class="mapFoot">'+side('bottom','PanelBottom',label('history'))+legend()+'<i></i><div class="zoom glass">'+btn('in','Plus',t('Приблизить','Zoom in')+' · +')+btn('home','Crosshair',t('Весь мир','Fit world')+' · 0')+btn('out','Minus',t('Отдалить','Zoom out')+' · −')+'</div>'+
      btn('hide',c.left||c.right||c.bottom?'Expand':'Shrink',t('Скрыть или вернуть панели','Toggle panels')+' · Tab','glass')+'</div>'
    for(const k of ['left','right','bottom'])$(k==='bottom'?'feed':k).hidden=!c[k]
  }
  function paint(reset=false){
    top()
    if(c.left) countries()
    if(c.right) right(reset)
    if(c.bottom) feed()
    const {lang,labels,routes,motion,quality}=c.prefs
    c.map?.update({mode:c.mode,selected:c.selected,region:c.region,town:c.town,lang,labels,routes,motion,quality})
  }
  function layout(){
    ranking()
    mapUI()
    paint(true)
  }
  globalThis.Dashboard={intro,top,ranking,countries,right,feed,eventRow,mapUI,paint,layout}
})()

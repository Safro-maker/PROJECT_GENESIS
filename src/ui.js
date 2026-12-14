(() => {
  'use strict'
  const defaults={lang:0,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,quality:2,labels:true,routes:true,sound:false,autosave:12,stopWar:false,speed:1}
  let prefs={...defaults}
  try{Object.assign(prefs,JSON.parse(localStorage.getItem('genesis-ui-1')))}catch{}
  const ctx={prefs,slots:[],mode:'political',role:'observer',metric:'gdp',tab:'overview',region:null,
    running:false,playing:false,left:true,right:true,bottom:true,filter:'',countryFilter:'',type:'all',pinned:false}
  const $=id=>document.getElementById(id)
  const t=(ru,en)=>prefs.lang?en:ru
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const name=v=>esc(v?.[prefs.lang])
  const icon=(key,size=18)=>'<svg class="icon" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+Icons[key]+'</svg>'
  // Flags use geographic colours with one of several heraldic layouts and a contrasting charge.
  function flag(n){
    const c=n.color, ink=['#1b3853','#3c2342','#183d36','#572939','#17294b'][n.id%5], light=n.id%3?'#fff3d4':'#ffce67'
    const forms=[
      '<path d="M0 0H36V8H0ZM0 16H36V24H0Z" fill="'+ink+'"/>',
      '<path d="M0 0H12V24H0Z" fill="'+ink+'"/><path d="M12 0H24V24H12Z" fill="'+light+'"/>',
      '<path d="M0 0H36L0 24Z" fill="'+ink+'"/><path d="M-1 24L37 0" stroke="'+light+'" stroke-width="3"/>',
      '<path d="M0 8H36V16H0Z" fill="'+light+'"/><path d="M0 0L16 12L0 24Z" fill="'+ink+'"/>',
      '<path d="M0 0H36V24H0Z" fill="'+ink+'"/><path d="M18 1L34 12L18 23L2 12Z" fill="'+c+'"/>',
      '<path d="M12 0V24M0 12H36" stroke="'+light+'" stroke-width="7"/><path d="M12 0V24M0 12H36" stroke="'+ink+'" stroke-width="4"/>',
      '<path d="M0 12H36V24H0Z" fill="'+ink+'"/><path d="M0 10H36V14H0Z" fill="'+light+'"/>'
    ]
    const k=n.id%forms.length, x=k===1||k===3?6:k===2?9:k===5?12:18, y=k===2?6:12
    return '<svg class="flag" viewBox="0 0 36 24" aria-hidden="true"><rect width="36" height="24" fill="'+c+'"/>'+forms[k]+(k===6?'':'<g transform="translate('+x+' '+y+')" fill="'+light+'">'+(n.id%2?'<path d="M0-4L1-1L4-1L1.6 1L2.5 3.5L0 2L-2.5 3.5L-1.6 1L-4-1L-1-1Z"/>':'<circle r="3"/>')+'</g>')+'</svg>'
  }
  const numbers=new Map()
  function fmt(v,d=1){
    const key=prefs.lang+'_'+d
    if(!numbers.has(key))numbers.set(key,new Intl.NumberFormat(t('ru-RU','en-US'),{maximumFractionDigits:d,minimumFractionDigits:d}))
    return Number.isFinite(v)?numbers.get(key).format(v):'—'
  }
  const pop=v=>v>=1000?fmt(v/1000,2)+t(' млрд','B'):fmt(v)+t(' млн','M')
  const cash=v=>'$'+(Math.abs(v)>=1000?fmt(v/1000,2)+t(' трлн','T'):fmt(v)+t(' млрд','B'))
  const signed=(v,d=1)=>(v>0?'+':'')+fmt(v,d)
  const pct=v=>fmt(v)+'%'
  const date=(m,long=false)=>t(long?'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь':'Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек',long?'January February March April May June July August September October November December':'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec').split(' ')[m%12]+' '+(2000+Math.floor(m/12))
  const words={
    futures:['Развилка истории','Alternate futures'],
    markets:['Мировые рынки','World markets'],roads:['Дороги','Roads'],freight:['Загрузка путей','Route load'],
    replay:['История границ','Border history'],
    advance:['Промотать время','Fast forward'],
    republic:['Республика','Republic'],federation:['Федерация','Federation'],monarchy:['Монархия','Monarchy'],council:['Совет','Council'],autocracy:['Автократия','Autocracy'],
    industry:['Промышленность','Industry'],medicine:['Медицина','Medicine'],energy:['Энергия','Energy'],transport:['Транспорт','Transport'],communications:['Связь','Communications'],computing:['Вычисления','Computing'],
    peace:['Мир','Peace'],trade:['Торговля','Trade'],alliance:['Союз','Alliance'],war:['Конфликт','Conflict'],sanction:['Санкции','Sanctions'],dispute:['Спор','Dispute'],
    food:['Продовольствие','Food'],ore:['Руда','Ore'],plain:['Равнина','Plain'],forest:['Лес','Forest'],desert:['Пустыня','Desert'],mountain:['Горы','Mountains'],tundra:['Тундра','Tundra'],
    gdp:['ВВП','GDP'],pop:['Население','Population'],tech:['Технологии','Technology'],life:['Уровень жизни','Living standards'],stability:['Стабильность','Stability'],territory:['Регионы','Regions'],
    observer:['Наблюдатель','Observer'],god:['Режим бога','God mode'],ruler:['Правитель','Ruler'],
    economy:['Экономика','Economy'],politics:['Политика','Politics'],conflict:['Конфликты','Conflicts'],science:['Наука','Science'],nature:['Стихии','Nature'],society:['Общество','Society'],all:['Все события','All events'],
    political:['Политическая','Political'],geographic:['Рельеф','Terrain'],population:['Демография','Demographics'],climate:['Климат','Climate'],resources:['Ресурсы','Resources'],diplomacy:['Дипломатия','Diplomacy'],overview:['Обзор','Overview'],cities:['Города','Cities'],
    analytics:['Аналитический центр','Analytics center'],history:['Хроника мира','World history'],settings:['Настройки','Settings'],load:['Загрузить мир','Load world'],save:['Сохранить мир','Save world'],create:['Новый мир','New world'],menu:['Меню','Menu'],keys:['Управление','Controls'],mode:['Режим игры','Game mode'],policy:['Управление страной','Country policies'],edit:['Изменить страну','Edit nation'],resume:['Продолжить','Continue']
  }
  const label=k=>name(words[k])||esc(k)
  const icons={gdp:'Coins',pop:'Users',tech:'Cpu',life:'HeartPulse',stability:'Scale',territory:'Map',political:'Flag',geographic:'MountainSnow',economy:'ChartNoAxesCombined',population:'Users',climate:'Thermometer',resources:'Pickaxe',diplomacy:'Handshake',trade:'Ship',politics:'Landmark',conflict:'Swords',science:'FlaskConical',nature:'CloudSun',society:'Users',observer:'Eye',ruler:'Crown',god:'Sparkles',overview:'Globe',cities:'Building2',analytics:'ChartSpline',history:'History',settings:'Settings',load:'FolderOpen',save:'Save',create:'Earth',menu:'Menu',keys:'Keyboard',mode:'Orbit',policy:'SlidersHorizontal',edit:'Sparkles',resume:'Play'}
  icons.futures='GitBranch'
  icons.replay='Map'
  icons.advance='FastForward'
  icons.markets='ChartNoAxesCombined'
  icons.transport='Route'
  const modes=['political','geographic','economy','population','climate','resources','tech','diplomacy','life','trade','transport']
  const types=['all','economy','society','politics','conflict','trade','science','nature']
  const metrics=['gdp','pop','tech','stability','life','territory']
  const roles=['observer','god','ruler']
  const value=(n,key)=>key==='gdp'?cash(n.gdp):key==='pop'?pop(n.pop):fmt(n[key],key==='territory'?0:1)
  const tip=v=>v?' title="'+esc(v)+'" aria-label="'+esc(v)+'"':''
  const btn=(act,ico,help,cls='',size=18)=>'<button data-act="'+act+'" class="ib '+cls+'"'+tip(help)+'>'+icon(ico,size)+'</button>'
  const action=(act,key=act,cls='action',ico=icons[key],title=label(key))=>'<button class="'+cls+'" data-act="'+act+'">'+(ico?icon(ico,19):'')+title+'</button>'
  const options=(items,sel,get=label)=>items.map(k=>'<option value="'+esc(k)+'" '+(k===sel?'selected':'')+'>'+get(k)+'</option>').join('')
  globalThis.UI={ctx,$,t,esc,name,icon,flag,fmt,pop,cash,signed,pct,date,label,icons,modes,types,metrics,roles,value,tip,btn,action,options}
})()

/* PROJECT GENESIS • deterministic, DOM-free simulation. Calendar unit: one month.
 * Populations in millions, GDP and annual money flows in billions of constant dollars.
 * All persistent data (including PRNG) lives in the JSON document returned by create().
 */
(() => {
  'use strict';
  const govs = ['republic','federation','monarchy','council','autocracy'];
  const fields = ['science','industry','medicine','energy','transport','communications','computing'];
  const statusCodes = ['peace','trade','alliance','war','sanction','dispute'];
  const goods = ['food','ore','energy'];
  const basePrice = {food: 100, ore: 100, energy: 100};
  const names = [
    ['Лирия','Lyria'],['Валор','Valor'],['Эстара','Estara'],['Норвейн','Norvein'],
    ['Соларис','Solaris'],['Аркания','Arcania'],['Меридия','Meridia'],['Иберон','Iberon'],
    ['Калдера','Caldera'],['Эрдан','Erdan'],['Северин','Severin'],['Таласса','Thalassa'],
    ['Киран','Kiran'],['Ориана','Oriana'],['Алания','Alania'],['Вестра','Vestra'],
    ['Феррис','Ferris'],['Ривьера','Riviera'],['Ильмар','Ilmar'],['Остена','Ostena'],
    ['Виания','Viania'],['Эолия','Aeolia'],['Сильва','Silva'],['Монтре','Montre'],
    ['Агейра','Ageira'],['Сафар','Safar'],['Тарра','Tarra'],['Кассия','Cassia'],
    ['Нарвен','Narven'],['Истра','Istra'],['Лаурия','Lauria'],['Далмар','Dalmar']
  ];
  const capitals = [
    ['Эйлис','Aelis'],['Кастель','Castel'],['Аверра','Averra'],['Фрейхольм','Freyholm'],
    ['Люксия','Luxia'],['Астрей','Astrae'],['Лисса','Lissa'],['Росаль','Rosal'],
    ['Сен-Ло','Saint Lo'],['Варден','Varden'],['Мирель','Mirel'],['Гелион','Helion'],
    ['Кассир','Kassir'],['Орлея','Orlea'],['Дамар','Damar'],['Норан','Noran'],
    ['Фелис','Felis'],['Авалон','Avalon'],['Риан','Rian'],['Вельд','Veld'],
    ['Ионис','Ionis'],['Саэль','Sael'],['Эрлен','Erlen'],['Лореаль','Loreal'],
    ['Виго','Vigo'],['Тефра','Tephra'],['Торре','Torre'],['Аурис','Auris'],
    ['Нова','Nova'],['Тайрон','Tyron'],['Солей','Soleil'],['Кораль','Coral']
  ];
  const cultures = [['Астерийская','Asterian'],['Нордская','Nordic'],['Раенская','Raen'],
    ['Селийская','Selian'],['Туранская','Turanic'],['Галльская','Gallic'],['Кимрийская','Kymric']];
  const hues = ['#38bbaa','#ce6561','#d4a654','#9180cd','#71b96a','#cb804b','#589ecd','#c36691',
    '#8bb45b','#537acd','#b97ec3','#41a18b','#c89c72','#8c9ec6','#b7b660','#b65d72',
    '#52a5b6','#be856f','#8a78b5','#70b89a','#c48799','#6e95b4','#ae9851','#6b9b70',
    '#bf9fc0','#6bbfc6','#c66b43','#82955c','#7eaac1','#bd806d','#c9ad68','#a57eb5'];
  const syllables = str => str.split(' ').map(s=>s.split('/'));
  // Successor countries have a separate deck. Adding names does not reshuffle founding nations.
  names.push(...syllables('Севрия/Sevria Агатон/Agaton Роэль/Roel Тория/Toria Варна/Varna Астера/Astera Каирос/Kairos Этана/Etana Корида/Korida Нимея/Nimea Фелисия/Felicia Дорвик/Dorvik Антера/Antera Галис/Galis Орса/Orsa Мирен/Miren Ильвара/Ilvara Кедрия/Kedria Сондра/Sondra Ланкор/Lankor Терен/Teren Йоста/Yosta Рувия/Ruvia Велин/Velin Ивера/Ivera Шария/Sharia Арония/Aronia Борея/Borea Мистра/Mistra Зефир/Zephyr Арден/Arden Каллия/Kallia'));
  hues.push('#64a3b8','#a05a83','#a1b374','#5d6ec0','#c48772','#bd9952','#578b75','#a98dbf',
    '#72975c','#4aa0a5','#ce7663','#9285ae','#a79c56','#79a6c8','#cb9372','#ac6596',
    '#73bc99','#bc7759','#8c8acc','#a05367','#b8a670','#72b764','#61aecb','#c17599',
    '#4c9781','#d1b571','#c34f51','#8675b5','#808dbd','#5f9794','#c49b81','#9e9d57');
  const townRoots=syllables('Ар/Ar Бел/Bel Вас/Vas Грей/Grey Дей/Day Жар/Zhar Ис/Is Кай/Kai Ло/Lo Ман/Man Нор/Nor Ори/Ori Пел/Pel Ри/Ri Сен/Sen Три/Tri Ун/Un Фи/Fi Хель/Hel Цер/Cer Чен/Chen Шен/Shen Эл/El Юр/Yur Ян/Yan Бру/Brü Ви/Vi Дол/Dol Кир/Kir Май/May Соль/Sol Эн/En');
  const townEndings=syllables('бург/burg вуд/wood глен/glen дам/dam фельд/feld шир/shire холм/holm порт/port брук/brook фар/far таун/ton вал/vale форт/fort мир/mir вей/way верн/vern лад/lad честер/chester град/grad бор/bor');
  const roots = syllables('Ал/Al Вен/Ven Ир/Ir Мар/Mar Дан/Dan Сил/Sil Тал/Tal Ли/Li Рай/Rai Ор/Or Нев/Nev Ро/Ro Каль/Cal Эль/El Зе/Ze Дар/Dar Со/So Фар/Far Лей/Lei Кер/Ker Юн/Yun');
  const endings = syllables('дар/dar вер/ver вина/vina он/on алин/alin сир/sir гард/gard вин/vin лиш/lish рен/ren мара/mara сон/son вель/vel эль/el авия/avia мор/mor лет/let дон/don');
  const firstNames = syllables('Элиас/Elias Лина/Lina Илай/Eli Алан/Alan Мария/Maria Селин/Celine Эрик/Erik Артур/Arthur Ария/Aria Ирис/Iris Леон/Leon Кира/Kira Ник/Nick Майя/Maia Лейла/Leila Адам/Adam');
  const lastNames = syllables('Рей/Rey Таль/Tal Эллис/Ellis Каро/Caro Марен/Maren Лорд/Lord Эстер/Ester Левин/Levin Линд/Lind Кросс/Cross Дейл/Dale Моро/Moreau Чен/Chen Витт/Witt Кох/Koch Им/Im Рош/Roche');
  const fieldNames = [['Фундаментальная наука','Basic science'],['Промышленность','Industry'],['Медицина','Medicine'],['Энергетика','Energy'],['Транспорт','Transport'],['Связь','Communications'],['Вычисления','Computing']];
  const govNames = [['республика','republic'],['федерация','federation'],['монархия','monarchy'],['совет','council'],['автократия','autocracy']];
  const clamp = (x,lo=0,hi=100) => Math.min(hi,Math.max(lo,x));
  const mix = (x,y,t) => x + (y-x)*t;
  const sum = (arr,fn) => arr.reduce((v,item)=>v+fn(item),0);
  const mean = (arr,fn) => sum(arr,fn)/Math.max(arr.length,1);
  const round = x => Math.round(x*1000)/1000;
  const obj = (keys,fn=()=>0) => Object.fromEntries(keys.map(k=>[k,fn(k)]));
  const join = (a,b,sep='') => [a[0]+sep+b[0],a[1]+sep+b[1]];

  function hash(seed) {
    let v = 2166136261;
    for(const c of String(seed)) v=Math.imul(v^c.codePointAt(0),16777619);
    return v >>> 0;
  }
  function random(s) {
    let t=s.rng=(s.rng+0x6d2b79f5)>>>0;
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  const between = (s,min,max)=>min+(max-min)*random(s);
  const pick = (s,a)=>a[Math.floor(random(s)*a.length)];
  const leader = s=>join(pick(s,firstNames),pick(s,lastNames),' ');
  function shuffle(s,a) {
    const b=[...a];
    for(let i=b.length-1;i>0;i--) {
      const j=Math.floor(random(s)*(i+1));
      [b[i],b[j]]=[b[j],b[i]];
    }
    return b;
  }
  const successors=seed=>shuffle({rng:hash(seed+'/successors')},names.map((_,i)=>i).slice(32));
  // 619 and 640 are coprime. A seed-specific permutation without collisions.
  function townName(s,region,index){
    const key=((region*3+index)*619+hash(s.seed+'/places'))%(townRoots.length*townEndings.length);
    return join(townRoots[key%townRoots.length],townEndings[Math.floor(key/townRoots.length)]);
  }

  function record(s,type,a,title,detail,b=null,cause=null) {
    const event={id:++s.nextEvent,month:s.month,type,a:a.id,title,detail};
    if(b) event.b=b.id;
    if(cause) event.cause=cause;
    s.events.push(event);
    // Keep major turning points and the causal context of recent events.
    if(s.events.length>1200) {
      const retained=new Set(s.events.slice(-780).map(e=>e.cause));
      const older=s.events.slice(0,-780).filter(e=>e.major||retained.has(e.id));
      s.events=[...older.slice(-240),...s.events.slice(-780)];
    }
    return event;
  }

  function nation(s,id) {
    const index=s.deck[id], tech=between(s,26,63);
    const young=between(s,.18,.32), old=between(s,.07,.17);
    return {
      id,name:names[index],color:hues[id],alive:true,gov:pick(s,govs),culture:pick(s,cultures),
      roads:0,transport:2,priority:null,
      leader:leader(s),term:12+Math.floor(random(s)*49),focus:pick(s,fields),
      taxes:Math.round(between(s,23,37)),research:Math.round(between(s,2,6)),welfare:Math.round(between(s,10,19)),
      stability:between(s,51,88),health:between(s,48,85),education:between(s,42,82),inequality:between(s,24,52),
      tech,fields:obj(fields,()=>clamp(tech+between(s,-12,12))),ages:[young,1-young-old,old],
      life:between(s,45,77),inflation:2,unemployment:between(s,4,12),migration:0,
      credit:between(s,.34,1.15),exposure:0,minority:0,nextCensus:0,
      births:18,deaths:9,resources:obj(goods),exports:0,imports:0,budget:0,debt:0,trade:0,
      energy:0,industry:0,agriculture:0,capitalStock:between(s,.58,1.35),efficiency:1,
      income:0,pop:0,gdp:0,territory:0,capital:-1,crisis:0,war:0,shock:0,rest:0,
      priorPop:0,priorGdp:0,growth:0,rivalry:between(s,.4,1.5),ambition:between(s,.3,.85),
      innovations:0,shortage:0,production:obj(goods),demand:obj(goods),net:obj(goods)
    };
  }
  function connected(s,a,b) {
    return s.regions.some(r=>r.owner===a.id&&r.neighbors.some(id=>s.regions[id].owner===b.id));
  }
  function link(s,a,b) {
    const neighbors=connected(s,a,b);
    const relation=between(s,neighbors?-56:-30,69)+(a.gov===b.gov?10:0);
    return {a:a.id,b:b.id,relation,status:relation>62?'trade':relation< -43?'dispute':'peace',
      trade:0,migration:0,age:0,cooldown:0,neighbors,friction:between(s,-10,10),
      distance:Math.hypot(s.regions[a.capital].x-s.regions[b.capital].x,s.regions[a.capital].y-s.regions[b.capital].y)};
  }
  // Prefer dissimilar neighboring colors even when the owner labels are randomly ordered.
  function tint(s,n) {
    const used=new Set(s.nations.slice(0,n.id).map(a=>a.color));
    const near=s.links.filter(e=>e.neighbors&&e.b===n.id).map(e=>s.nations[e.a].color);
    const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
    let best=-Infinity;
    for(const [index,c] of hues.entries()){
      if(used.has(c)) continue;
      const col=rgb(c);
      const gap=Math.min(155,...near.map(other=>Math.hypot(...rgb(other).map((v,i)=>v-col[i]))));
      const score=gap-index*3;
      if(score>best) { n.color=c; best=score; }
    }
  }

  function collect(s) {
    const groups=s.nations.map(()=>[]);
    for(const r of s.regions) groups[r.owner].push(r);
    return groups;
  }
  function totals(n,regions) {
    n.pop=sum(regions,r=>r.pop);
    n.territory=regions.length;
    n.roads=sum(regions,r=>r.roads*r.pop)/Math.max(.001,n.pop);
    if(n.priority!==null&&!regions.some(r=>r.id===n.priority))n.priority=null;
    n.minority=sum(regions,r=>r.culture[0]===n.culture[0]?0:r.pop)/Math.max(.001,n.pop);
    for(const k of goods) n.resources[k]=mean(regions,r=>r[k]);
    n.tech=mean(fields,k=>n.fields[k]);
  }
  function create({seed='Elysium',count=16,land=.48,temperature=0},regions) {
    if(!Array.isArray(regions)||!Number.isInteger(count)||count<2||count>24) throw new Error('Invalid geography');
    const s={seed:String(seed),count,land,temperature,month:0,rng:hash(seed),regions:[],nations:[],links:[],
      agents:[],events:[],history:[],prices:{...basePrice},player:null,nextEvent:0,transfers:0};
    s.deck=shuffle(s,names.map((_,i)=>i).slice(0,32)).concat(successors(s.seed));
    s.nations=Array.from({length:count},(_,i)=>nation(s,i));
    const cityDeck=shuffle(s,roots.flatMap(root=>endings.map(end=>join(root,end))));
    const taken=new Set([...capitals,...names].map(pair=>pair[0]));
    const cities=cityDeck.filter(pair=>{
      if(taken.has(pair[0])) return false;
      taken.add(pair[0]);
      return true;
    });
    s.regions=regions.map((r,i)=>{
      if(r.id!==i||!s.nations[r.owner]||!Array.isArray(r.neighbors)) throw new Error('Invalid region '+i);
      const capacity=between(s,23,65)*clamp(1.13-Math.abs(r.climate-19)*.012,.45,1.1)*(.78+.22*r.food);
      // Canonicalize signed zero so a JSON round trip preserves strict equality.
      return {...r,climate:r.climate+0,neighbors:[...r.neighbors],name:cities[i],capital:false,capacity,culture:s.nations[r.owner].culture,
        pop:capacity*between(s,.44,.91),damage:0,towns:[],expansion:0,roads:initialRoads(r,s.nations[r.owner])};
    });
    const groups=collect(s);
    for(const n of s.nations){
      const provinces=groups[n.id];
      if(!provinces.length) throw new Error('No regions for nation '+n.id);
      const center=provinces.reduce((a,b)=>a.pop>=b.pop?a:b);
      center.capital=true; center.name=capitals[s.deck[n.id]]; center.pop*=1.24; center.capacity*=1.24;
      n.capital=center.id;
      totals(n,provinces);
      n.gdp=n.pop*(6+.22*n.tech+.16*n.education)*n.capitalStock;
      n.debt=n.gdp*between(s,.12,.87);
      n.priorPop=n.pop; n.priorGdp=n.gdp;
      n.income=690*n.gdp/n.pop;
      for(let j=0;j<20;j++) s.agents.push({home:n.id,age:Math.floor(between(s,20,69)),field:pick(s,fields),skill:between(s,.25,.95)});
      for(const a of s.nations.slice(0,n.id)) s.links.push(link(s,a,n));
      tint(s,n);
    }
    market(s,groups,true);
    flows(s,s.nations);
    for(const n of s.nations) accounts(n,true);
    s.history.push(stats(s));
    return s;
  }

  const terrainCost=r=>r.biome==='mountain'?11:r.biome==='tundra'?8:r.biome==='desert'?6:r.biome==='forest'?3:0;
  const initialRoads=(r,n)=>clamp(14+.46*n.fields.transport+.17*n.education+.8*Math.min(9,r.neighbors.length)-terrainCost(r),10,85);
  const barrier = {peace:.7,trade:.94,alliance:1,dispute:.36,sanction:.05,war:0};
  const damage = r=>1-r.damage;
  function production(s,n,regions) {
    const {fields:f,pop:p,capitalStock:c}=n;
    const worker=clamp(1.07-.008*n.unemployment-.08*n.war-.12*(n.crisis>0),.48,1);
    const capacity=sum(regions,r=>r.capacity*damage(r));
    const total=.59*p+.41*capacity;
    const harvest=mean(regions,r=>r.food*clamp(1.08-.012*Math.abs(r.climate-18),.45,1.05));
    const season=1+.07*Math.sin((s.month%12)*(Math.PI/6))*(.5-s.regions[n.capital].y)*2;
    n.production.food=total*harvest*worker*(.76+.005*f.science+.08*c)*season;
    n.production.ore=total*n.resources.ore*worker*(.58+.004*f.industry+.11*c);
    n.production.energy=total*n.resources.energy*worker*(.64+.005*f.energy+.12*c);
    n.demand.food=p;
    n.demand.ore=p*(.73+.003*f.industry+.12*c);
    n.demand.energy=p*(.92+.001*f.computing+.13*c);
    n.exports=n.imports=n.migration=n.exposure=0;
    for(const k of goods) n.net[k]=n.production[k]-n.demand[k];
  }

  // Every settlement leg debits and credits the same amount. Quantities are in
  // annual consumption units. Two clearing passes allow residual unmet demand.
  function market(s,groups,init=false,clearPrices=true) {
    const live=s.nations.filter(n=>n.alive);
    for(const n of live) n.war=0;
    for(const l of s.links){
      if(l.status==='war') { s.nations[l.a].war++; s.nations[l.b].war++; }
    }
    for(const n of live) production(s,n,groups[n.id]);
    if(clearPrices) for(const k of goods) {
      const ratio=sum(live,n=>n.demand[k])/Math.max(.001,sum(live,n=>n.production[k]));
      const target=clamp(100*Math.pow(ratio,1.8),35,420);
      s.prices[k]=mix(s.prices[k],target,init?1:.13);
    }
    for(const l of s.links) {
      const a=s.nations[l.a], b=s.nations[l.b];
      const logistics=(a.fields.transport+b.fields.transport)/200;
      const roads=Math.min(a.roads,b.roads)/100;
      const reach=clamp(1-l.distance*(.53-.35*logistics)+.08*l.neighbors,.36,1);
      l.access=barrier[l.status]*clamp(reach*(.85+.28*roads),.25,1);
      // One shared goods corridor per bilateral link. Services use no physical capacity.
      l.capacity=Math.min(a.pop,b.pop)/live.length*(.16+1.22*roads+.32*logistics)*reach;
      l.freight=0;
      l.cargo ||= {food:0,ore:0,energy:0};
      l.cargo.food=l.cargo.ore=l.cargo.energy=0;
      const volume=.205*l.access*Math.min(a.gdp,b.gdp)/live.length;
      a.imports+=volume; b.imports+=volume;
      a.exports+=volume; b.exports+=volume;
      l.trade=2*volume;
      l.migration=0;
    }
    // Perishables, then essential energy, then industrial ore.
    for(const k of ['food','energy','ore']) {
      const price=s.prices[k]*({food:.013,ore:.027,energy:.024})[k];
      for(let pass=0;pass<2;pass++){
        let supply=0,demand=0;
        for(const n of live){
          n.available=n.net[k];
          if(n.available>0) supply+=n.available;
          else demand-=n.available;
        }
        const size=Math.max(supply,demand);
        if(!supply||!demand) break;
        for(const l of s.links) {
          let a=s.nations[l.a], b=s.nations[l.b];
          if(a.available<0) { const other=b; b=a; a=other; }
          if(a.available<=0||b.available>=0||!l.access) continue;
          const amount=Math.min(-a.available*b.available*l.access/size,Math.max(0,l.capacity-l.freight));
          l.freight+=amount;
          l.cargo[k]+=a.id===l.a?amount:-amount;
          const revenue=amount*price;
          a.net[k]-=amount; b.net[k]+=amount;
          a.exports+=revenue; b.imports+=revenue; l.trade+=revenue;
        }
      }
    }
    for(const n of live) {
      const deficit=k=>clamp(-n.net[k]/n.demand[k],0,1);
      n.hunger=deficit('food');
      n.shortage=.46*n.hunger+.18*deficit('ore')+.36*deficit('energy');
      n.trade=n.imports+n.exports;
      delete n.available;
    }
    for(const l of s.links){
      const a=s.nations[l.a], b=s.nations[l.b];
      if(a.crisis) b.exposure+=l.trade/b.gdp;
      if(b.crisis) a.exposure+=l.trade/a.gdp;
    }
  }

  function accounts(n,init=false) {
    const {gdp,pop,fields:f}=n;
    const balance=clamp((n.exports-n.imports)/gdp,-.2,.2);
    const pressure=n.shortage+.07*n.war+.095*(n.crisis>0)+Math.min(.14,.55*n.exposure);
    const jobless=clamp(9.8-.052*n.education+32*pressure+.2*(n.taxes-30)-9*balance,2,43);
    if(!init) {
      n.unemployment=mix(n.unemployment,jobless,.085);
      // Private leverage accumulates while confidence is high. A negative shock
      // can push a leveraged economy into deleveraging and hurt trading partners.
      const lending=.002+.00035*n.stability+.026*n.ambition+.005*n.rivalry-.0019*n.unemployment-
        .002*n.inflation-.045*n.shortage-.008*n.credit-.09*(n.crisis>0);
      n.credit=clamp(n.credit+lending/12,.15,2);
      const investment=clamp(.17+.0045*n.education+.0042*f.industry+.0036*n.stability+.09*n.credit+
        1.4*balance-.005*(n.taxes-30)-pressure,.23,1.83);
      n.capitalStock=mix(n.capitalStock,investment,.012);
      const workforce=(1-n.unemployment*.01)*n.ages[1];
      const productivity=(4+.24*f.industry+.17*f.computing+.12*n.education+.08*f.transport)*
        (.65+.005*n.health)*n.capitalStock*n.efficiency*(.93+.0014*n.roads);
      const real=pop*workforce*productivity*1.52*clamp(1-pressure*.84+balance,.22,1.25);
      n.gdp=Math.max(pop*1.6,mix(gdp,real,.042));
      const scarcity=(1-n.gdp/gdp)*65+16*pressure;
      n.inflation=mix(n.inflation,clamp(2+scarcity+Math.max(0,n.debt/gdp-.9)*6,-4,45),.12);
    }
    const income=n.gdp*n.taxes*.01;
    const costs=n.gdp*(.071+.01*(n.welfare+n.research+n.transport)+.052*n.war+.0011*n.unemployment+.028*(n.crisis>0));
    const interest=n.debt*(.012+Math.max(0,n.inflation)*.0015);
    n.budget=income-costs-interest;
    if(!init) n.debt=Math.max(0,n.debt-n.budget/12);
    n.income=1000*n.gdp/pop*(1-.01*n.taxes+.003*n.welfare);
    n.industry=n.gdp*clamp(.18+.0016*f.industry+.04*n.resources.ore,.14,.53);
    n.agriculture=n.gdp*clamp(.16-.0011*n.tech+.028*n.resources.food,.035,.28);
    n.energy=n.gdp*clamp(.055+.038*n.resources.energy,.02,.17);
  }

  function society(n) {
    const welfare=n.welfare;
    const trouble=n.war*6+40*n.shortage+10*(n.crisis>0)+n.shock;
    n.education=mix(n.education,clamp(21+1.35*welfare+2*n.research+.27*n.fields.communications+.13*n.life-trouble*.35,18,98),.006);
    n.health=mix(n.health,clamp(25+.47*n.fields.medicine+1.32*welfare+.085*n.life-trouble-.2*n.unemployment,14,99),.011);
    n.inequality=mix(n.inequality,clamp(56-.78*welfare-.33*n.taxes+.48*n.unemployment+4*(n.gov==='autocracy')+trouble*.35,16,79),.017);
    const buyingPower=clamp(Math.log1p(n.income/1800)*26);
    n.life=mix(n.life,clamp(15+.33*buyingPower+.27*n.health+.21*n.education+.11*n.stability-.22*n.inequality-
      .75*n.unemployment-.56*n.inflation-trouble,7,98),.035);
    const strain=(n.gov==='federation'?10:22)*n.minority+Math.max(0,n.territory-9)*.58;
    const support=clamp(52+.73*n.life-.32*n.inequality+.52*welfare-.68*n.unemployment-.46*n.inflation-strain-
      .19*n.taxes-.64*trouble-10*Math.min(2,n.debt/n.gdp),6,98);
    n.stability=mix(n.stability,support,.024);
    n.shock*=.963;
  }

  // Internal migration follows usable housing and employment. International
  // migration is a conservative transfer through the same links as trade.
  function flows(s,live) {
    for(const l of s.links) {
      const a=s.nations[l.a], b=s.nations[l.b];
      const appeal=n=>n.life+.34*n.stability-.55*n.unemployment-12*n.war;
      const diff=appeal(b)-appeal(a);
      const permeability=l.status==='war'?.035:l.access;
      const flow=clamp(diff/55,-1,1)*permeability*.019*Math.min(a.pop,b.pop)/live.length;
      l.migration=flow; a.migration-=flow; b.migration+=flow;
    }
  }
  function demographics(s,live,groups) {
    flows(s,live);
    for(const n of live) {
      const regions=groups[n.id];
      const [young,adult,elder]=n.ages;
      const homes=sumHousing(regions);
      const capacity=homes*(.87+.004*n.fields.transport);
      const density=n.pop/Math.max(.01,capacity);
      const strain=n.hunger+.085*n.war;
      n.births=clamp((19-.087*n.education+.052*n.welfare-.037*n.unemployment-5*strain+
        17*(1-density))*adult/.64,4,42);
      const dYoung=young*clamp(6-.055*n.health+.65*strain,1,7);
      const dAdult=adult*clamp(7.5-.065*n.health+11*strain,1,24);
      const dElder=elder*clamp(89-.51*n.health+13*strain,34,120);
      n.deaths=dYoung+dAdult+dElder;
      const delta=(n.births-n.deaths)/12000+n.migration/n.pop/12;
      const child=young+(n.births-dYoung)/12000-young/(18*12);
      const old=elder+adult/(47*12)-dElder/12000;
      n.ages=[child/(1+delta),1-(child+old)/(1+delta),old/(1+delta)];
      const target=n.pop*(1+delta);
      for(const r of regions) {
        const share=housing(r)/Math.max(.001,homes);
        const previous=r.pop;
        r.pop=Math.max(.001,target*mix(r.pop/n.pop,share,.0045));
        // Satellite residents are part of the regional census. The hub holds the remainder.
        for(const [index,town] of r.towns.entries()){
          const attraction=clamp(.035+.0012*r.roads+.02*(r.ore+r.energy-2)-.012*index-.16*r.damage-.0015*n.unemployment,.012,.16);
          town.pop=r.pop*mix(town.pop/previous,attraction,.012);
        }
      }
      totals(n,regions);
    }
  }
  const housing=r=>r.capacity*damage(r)*(.96+.0008*r.roads+.036*r.towns.length);
  const sumHousing=regions=>sum(regions,housing);
  const townLimit=r=>Math.min(3,Math.floor(r.area/30));
  function infrastructure(s,n,regions){
    const priority=n.priority!=null&&regions.length>1;
    for(const r of regions){
      // Priority redirects one quarter of the national programme. It creates no extra spending.
      const share=priority ? .75+(r.id===n.priority ? .25*regions.length : 0) : 1;
      const maintenance=n.transport*share*(1-.35*r.damage);
      const target=clamp(7+13*maintenance+.25*n.fields.transport+.1*n.stability+
        (r.capital?6:0)-terrainCost(r)-r.damage*30-n.war*3-(n.crisis?5:0),4,99);
      r.roads=mix(r.roads,target,.010);
      const k=r.towns.length;
      if(k>=townLimit(r))continue;
      const density=r.pop/r.capacity;
      const appeal=density+.004*r.roads+.05*(r.ore+r.energy-2)+.002*n.life
        -.006*n.unemployment-.56*r.damage-n.hunger-.07*n.war-.22*k;
      const viable=r.roads>=32&&r.pop>=8*(k+1)&&!n.crisis&&n.stability>35;
      r.expansion=clamp(r.expansion+(viable?(appeal-1)*2.6:-.32));
      if(r.expansion<100)continue;
      const town={name:townName(s,r.id,k),pop:r.pop*.018,founded:s.month};
      r.towns.push(town);
      r.expansion=0;
      const entry=record(s,'society',n,['Основан город • '+town.name[0],'New town • '+town.name[1]],
        ['Рост населения и развитие дорог привели к основанию города в регионе '+r.name[0]+'. В него переселились '+Math.round(town.pop*1000)+' тыс. жителей региона.',
         'Population pressure and road improvements led to a new settlement in '+r.name[1]+'. '+Math.round(town.pop*1000)+' thousand residents moved from the regional hub.']);
      entry.region=r.id; entry.town=k;
    }
    n.roads=sum(regions,r=>r.roads*r.pop)/n.pop;
  }

  function research(s,live) {
    // Specialist careers have individual learning, retirement and relocation.
    const impact=s.nations.map(()=>obj(fields));
    for(const expert of s.agents) {
      let n=s.nations[expert.home];
      expert.age++;
      if(expert.age>=68) {
        expert.age=22; expert.field=pick(s,fields); expert.skill=.004*n.education;
      } else {
        const to=pick(s,live);
        const link=s.links.find(l=>(l.a===n.id&&l.b===to.id)||(l.b===n.id&&l.a===to.id));
        const lure=(to.life-n.life)+3*(to.research-n.research)+7*((to.focus===expert.field)-(n.focus===expert.field));
        if(link&&lure>0&&random(s)<lure*.007*link.access) {
          const retained=s.agents.filter(a=>a.home===n.id).length>4;
          if(retained) { expert.home=to.id; n=to; }
        }
        expert.skill=clamp(expert.skill+.00035*n.education,0,1);
      }
      impact[n.id][expert.field]+=expert.skill;
    }
    const before=s.nations.map(n=>({...n.fields}));
    for(const n of live) {
      for(const field of fields) {
        let diffusion=0;
        for(const l of s.links){
          if(l.a!==n.id&&l.b!==n.id) continue;
          const other=before[l.a===n.id?l.b:l.a];
          diffusion+=Math.max(0,other[field]-n.fields[field])*l.access*(.5+n.fields.communications*.01);
        }
        const skill=impact[n.id][field];
        const support=(.25+.009*n.education)*(.7+.006*n.fields.science)*(.64+.36*n.stability/100);
        const investment=n.research*support*(.17+.12*Math.sqrt(skill))*(field===n.focus?1.8:1);
        const v=n.fields[field];
        const insight=skill*investment>.1&&random(s)<Math.min(.07,.00087*investment*skill);
        const change=(investment+(insight?7:0))*(1-v*.01)+.048*diffusion/live.length-v*(.0028+.00085*n.war);
        n.fields[field]=clamp(v+change);
        if(insight){
          n.innovations++;
          const topic=fieldNames[fields.indexOf(field)];
          const expert=s.agents.filter(a=>a.home===n.id&&a.field===field).sort((a,b)=>b.skill-a.skill)[0];
          record(s,'science',n,[n.name[0]+' • '+topic[0],n.name[1]+' • '+topic[1]],
            ['Исследователи совершили прорыв. Инвестиции в науку составили '+n.research+'% ВВП. Индекс отрасли вырос с '+v.toFixed(1)+' до '+n.fields[field].toFixed(1)+'. Возраст ведущего учёного — '+expert.age+'.',
             'A breakthrough followed research funding of '+n.research+'% of GDP. The field index rose from '+v.toFixed(1)+' to '+n.fields[field].toFixed(1)+'. The lead scientist is '+expert.age+'.']);
        }
      }
      n.tech=mean(fields,k=>n.fields[k]);
    }
  }

  function govern(s,n) {
    if(s.player===n.id) return;
    const democracy=n.gov==='republic'||n.gov==='federation';
    const welfareGoal=clamp(7+7*n.ambition+.15*(69-n.life)+(democracy?4:1)-n.debt/n.gdp,8,24);
    const scienceGoal=clamp(1.7+n.ambition*5+.05*(65-n.tech)-1.2*n.debt/n.gdp,1,9);
    n.welfare=clamp(n.welfare+Math.sign(Math.round(welfareGoal)-n.welfare),5,28);
    n.research=clamp(n.research+Math.sign(Math.round(scienceGoal)-n.research),1,10);
    n.transport=clamp(Math.round(2.2+.034*(55-n.roads)+6*n.shortage+.65*n.ambition-n.debt/n.gdp),1,5);
    const worst=s.regions.filter(r=>r.owner===n.id).sort((a,b)=>a.roads-b.roads)[0];
    n.priority=worst&&n.roads-worst.roads>10?worst.id:null;
    const target=n.welfare+n.research+n.transport+8+2*(n.gov==='autocracy')+5*n.war+6*(n.debt/n.gdp-.37);
    n.taxes=clamp(n.taxes+clamp(Math.round(target-n.taxes),-2,2),10,48);
    if(n.health<50) n.focus='medicine';
    else if(n.net.energy<-.1*n.pop) n.focus='energy';
    else if(n.hunger>.12) n.focus='science';
    else if(n.unemployment>10) n.focus='industry';
    else if(random(s)<.37) n.focus=fields.reduce((a,b)=>n.fields[a]<n.fields[b]?a:b);
  }

  function refresh(s) {
    const live=s.nations.filter(n=>n.alive);
    market(s,collect(s),false,false);
    flows(s,live);
    for(const n of live) accounts(n,true);
  }
  function diplomacy(s,from,to,status,immediate=true) {
    if(!statusCodes.includes(status)) throw new Error('Invalid diplomatic status');
    const l=s.links.find(l=>(l.a===from&&l.b===to)||(l.b===from&&l.a===to));
    if(!l||l.status===status) return false;
    const a=s.nations[from], b=s.nations[to];
    const end=l.status==='war', cause=l.trigger;
    l.age=0; l.status=status; l.cooldown=end?84:18;
    const ru=a.name[0]+' и '+b.name[0], en=a.name[1]+' and '+b.name[1];
    const titles={
      war:['Начался конфликт','Conflict begins'],peace:end?['Заключён мир','Peace treaty']:['Отношения нормализованы','Relations restored'],
      sanction:['Торговые санкции','Trade sanctions'],trade:['Торговое соглашение','Trade agreement'],
      dispute:['Территориальный спор','Territorial dispute'],alliance:['Новый союз','New alliance']
    };
    const texts={
      war:['приостановили взаимную торговлю. Расходы бюджета выросли, доступность труда снизилась.',
        'suspended trade. Public spending rose while available labor declined.'],
      peace:['возобновили обычный обмен товарами.','resumed regular trade.'],
      sanction:['ограничили поставки до 5% свободного оборота.','limited exchange to 5% of unrestricted volume.'],
      trade:['снизили пошлины. Выросла доступность ресурсов и обмен знаниями.','lowered tariffs, improving resource access and knowledge transfer.'],
      dispute:['оспаривают границу. Растущий риск конфликта замедляет обмен.','contest their border. Conflict risk slows exchange.'],
      alliance:['открыли рынки и ускорили обмен технологиями.','opened markets and accelerated technology transfer.']
    };
    const key=status==='war'||status==='dispute'||end?'conflict':status==='alliance'?'politics':'trade';
    const entry=record(s,key,a,[titles[status][0]+' • '+a.name[0]+' — '+b.name[0],titles[status][1]+' • '+a.name[1]+' — '+b.name[1]],
      [ru+' '+texts[status][0],en+' '+texts[status][1]],b,cause);
    l.trigger=entry.id;
    if(status==='war') { entry.declaration=true; l.relation=-88; a.shock+=6; b.shock+=6; a.cause=b.cause=entry.id; }
    else if(status==='peace') l.relation=end?-17:7;
    else if(status==='alliance') l.relation=Math.max(70,l.relation);
    else if(status==='trade') l.relation=Math.max(45,l.relation);
    else l.relation=Math.min(-38,l.relation);
    if(immediate) refresh(s);
    return true;
  }

  function reconcile(s,n,regions,prior) {
    totals(n,regions);
    const share=n.pop/prior;
    n.gdp*=share;
    n.debt*=share;
    if(!regions.length) {
      n.alive=false; n.capital=-1;
      s.links=s.links.filter(l=>l.a!==n.id&&l.b!==n.id);
      if(s.player===n.id) s.player=null;
    } else if(!regions.some(r=>r.id===n.capital)){
      const center=regions.reduce((a,b)=>a.pop>=b.pop?a:b);
      n.capital=center.id; center.capital=true;
    }
    n.priorPop=n.pop; n.priorGdp=n.gdp;
  }
  function transfer(s,r,old,n) {
    r.owner=n.id; r.capital=false; s.transfers++;
    const groups=collect(s);
    reconcile(s,n,groups[n.id],n.pop||r.pop);
    reconcile(s,old,groups[old.id],old.pop);
    for(const a of s.agents) if(a.home===old.id&&(!old.alive||random(s)<r.pop/(old.pop+r.pop))) a.home=n.id;
    for(const l of s.links){
      if(l.a===old.id||l.b===old.id||l.a===n.id||l.b===n.id) {
        const a=s.nations[l.a], b=s.nations[l.b];
        l.neighbors=connected(s,a,b);
        l.distance=Math.hypot(s.regions[a.capital].x-s.regions[b.capital].x,s.regions[a.capital].y-s.regions[b.capital].y);
      }
    }
  }
  function secede(s,n,cause) {
    if(n.territory<3||s.nations.length>=names.length) return;
    const candidates=s.regions.filter(r=>r.owner===n.id&&!r.capital);
    const minority=candidates.filter(r=>r.culture[0]!==n.culture[0]);
    const region=pick(s,minority.length?minority:candidates);
    const successor=nation(s,s.nations.length);
    successor.fields={...n.fields};
    successor.culture=region.culture;
    successor.ages=[...n.ages]; successor.education=n.education; successor.health=n.health;
    successor.gdp=n.gdp*region.pop/n.pop; successor.capitalStock=n.capitalStock;
    successor.debt=n.debt*region.pop/n.pop;
    s.nations.push(successor);
    transfer(s,region,n,successor);
    for(const a of s.nations) if(a.alive&&a!==successor) s.links.push(link(s,a,successor));
    tint(s,successor);
    record(s,'politics',successor,['Независимость • '+successor.name[0],'Independence • '+successor.name[1]],
      ['Регион '+region.name[0]+' провозгласил независимость после смены власти. Население — '+successor.pop.toFixed(1)+' млн.',
       region.name[1]+' declared independence after the change of government. Population: '+successor.pop.toFixed(1)+' million.'],n,cause).major=true;
  }
  function settle(s,l,a,b) {
    const power=n=>Math.sqrt(n.gdp)*(.5+n.tech*.01)*(.5+n.stability*.01)*between(s,.65,1.35);
    const winner=power(a)>power(b)?a:b;
    const loser=winner===a?b:a;
    diplomacy(s,a.id,b.id,'peace',false);
    if(!l.neighbors||random(s)>.58) return;
    const border=s.regions.filter(r=>r.owner===loser.id&&r.neighbors.some(id=>s.regions[id].owner===winner.id));
    if(!border.length) return;
    const r=pick(s,border);
    transfer(s,r,loser,winner);
    loser.shock+=11;
    const name=winner.name;
    const entry=record(s,'conflict',winner,loser.alive?['Изменение границ','Borders redrawn']:['Распад • '+loser.name[0],'Dissolution • '+loser.name[1]],
      ['По условиям мирного договора '+name[0]+' получает регион '+r.name[0]+'.',
       'Under the peace agreement, '+name[1]+' gains '+r.name[1]+'.'],loser,l.trigger);
    entry.major=true;
  }

  function international(s) {
    // Quarterly changes use young treaties, cultural proximity, competition
    // for territory, cyclic changes of government and observed market exposure.
    for(const l of [...s.links]) {
      const a=s.nations[l.a], b=s.nations[l.b];
      if(!a.alive||!b.alive) continue;
      l.age+=3; l.cooldown=Math.max(0,l.cooldown-3);
      if(l.status==='war') {
        if(l.age>=12&&(l.age>66||random(s)<.11+.002*l.age||Math.min(a.stability,b.stability)<20)) settle(s,l,a,b);
        continue;
      }
      const borderRisk=l.neighbors?(a.rivalry+b.rivalry)*12+36*(a.shortage+b.shortage):0;
      const bonds=(a.culture[0]===b.culture[0]?17:0)+(a.gov===b.gov?14:0)+400*l.trade/(a.gdp+b.gdp);
      const shock=between(s,-8.7,8.7);
      const affinity=bonds+l.friction-borderRisk+11*(l.status==='alliance')-8*(l.status==='dispute');
      l.relation=clamp(mix(l.relation,affinity,.026)+shock,-100,100);
      if(l.cooldown>0||s.player===a.id||s.player===b.id) continue;
      let status='';
      if(l.status==='dispute') {
        if(l.relation> -19||!l.neighbors) status='peace';
        else if(l.relation< -54&&!a.war&&!b.war&&random(s)<.038*(a.rivalry+b.rivalry)) {
          status='war'; a.war++; b.war++;
        }
      } else if(l.status==='sanction') {
        if(l.relation> -24||l.age>=120) status='peace';
      } else if(l.status==='alliance') {
        if(l.relation<28) status='trade';
      } else if(l.status==='trade') {
        if(l.relation<4) status='peace';
        else if(l.relation>68&&random(s)<.3) status='alliance';
      } else {
        if(l.relation< -40&&l.neighbors) status='dispute';
        else if(l.relation< -55) status='sanction';
        else if(l.relation>48&&random(s)<.35) status='trade';
      }
      if(status) diplomacy(s,a.id,b.id,status,false);
    }
  }

  function domestic(s,n) {
    n.term--;
    if(n.rest>0) n.rest--;
    const democracy=n.gov==='republic'||n.gov==='federation'||n.gov==='council';
    if(n.stability<39&&n.rest===0&&random(s)<.02+.003*(39-n.stability)) {
      n.gov=pick(s,govs.filter(g=>g!==n.gov)); n.leader=leader(s);
      n.stability=48; n.shock*=.4; n.rest=96; n.term=48; n.ambition=between(s,.3,.85);
      const event=record(s,'politics',n,['Смена режима • '+n.name[0],'Regime change • '+n.name[1]],
        ['Из-за низкой стабильности власть перешла к новому правительству. Лидер — '+n.leader[0]+'.',
          'Low stability brought a new government to power under '+n.leader[1]+'.'],null,recentShock(s,n));
      event.major=true; n.cause=event.id;
      if(random(s)<.38) secede(s,n,event.id);
    } else if(n.term<=0) {
      n.term=democracy?48:Math.floor(between(s,120,286));
      if(!democracy||random(s)>(n.stability+n.life)/200) {
        const previous=n.leader;
        do { n.leader=leader(s); } while(previous[0]===n.leader[0]);
        n.ambition=between(s,.25,.96); n.rivalry=between(s,.42,1.66);
        const title=democracy?['Выборы • '+n.name[0],'Elections • '+n.name[1]]:['Смена власти • '+n.name[0],'Succession • '+n.name[1]];
        record(s,'politics',n,title,[n.leader[0]+' возглавляет государство. Индекс стабильности при передаче власти — '+Math.round(n.stability)+'.',
          n.leader[1]+' takes office with a stability index of '+Math.round(n.stability)+'.']);
      }
    }
  }

  function recentShock(s,n) {
    if(!n.cause) return null;
    for(let i=s.events.length-1;i>=0&&s.events[i].month>=s.month-36;i--)
      if(s.events[i].id===n.cause) return n.cause;
    return null;
  }
  function shock(s,n,regions) {
    if(n.crisis>0) n.crisis--;
    const limit=1.89-.24*n.ambition-.11*n.rivalry-.12*n.debt/n.gdp;
    const privateRisk=n.credit>limit||(n.credit>limit*.84&&(n.war||n.inflation>6||n.exposure>.06||n.growth< -5));
    if(n.crisis===0&&(n.debt>1.45*n.gdp||n.inflation>19||n.shortage>.41||privateRisk)) {
      n.crisis=36; n.shock+=22; n.capitalStock*=.92;
      const debt=n.debt/n.gdp;
      if(debt>1.45) n.debt*=.56;
      const reason=debt>1.45?['Госдолг достиг '+Math.round(100*debt)+'% ВВП. Часть обязательств списана.',
        'Sovereign debt reached '+Math.round(100*debt)+'% of GDP. A partial write-off followed.']:
        privateRisk?['Частный долг достиг '+Math.round(n.credit*100)+'% ВВП. Банки сократили кредитование.',
          'Private debt hit '+Math.round(n.credit*100)+'% of GDP. Banks tightened lending.']:
        ['Инфляция — '+n.inflation.toFixed(1)+'%, дефицит ресурсов — '+Math.round(n.shortage*100)+'%.',
          'Inflation reached '+n.inflation.toFixed(1)+'%, the resource shortfall '+Math.round(n.shortage*100)+'%.'];
      n.credit*=.54;
      const entry=record(s,'economy',n,['Финансовый кризис • '+n.name[0],'Financial crisis • '+n.name[1]],
        [reason[0]+' Инвестиции и занятость сократились.',reason[1]+' Investment and employment fell.'],null,recentShock(s,n));
      n.cause=entry.id;
    }
    const candidate=pick(s,regions);
    const exposure=Math.abs(candidate.climate-18)/35+.65;
    if(random(s)<.0017*exposure) {
      const drought=candidate.climate>=19;
      const severity=between(s,.22,.69);
      candidate.damage=clamp(candidate.damage+severity,0,.84);
      n.shock+=severity*16;
      const entry=record(s,'nature',n,[candidate.name[0]+(drought?' • Засуха':' • Наводнение'),
        candidate.name[1]+(drought?' • Drought':' • Flood')],
        ['Мощности региона сократились на '+Math.round(candidate.damage*100)+'%. Восстановление потребует времени.',
         'Regional productive capacity fell by '+Math.round(candidate.damage*100)+'%. Recovery will take time.']);
      n.cause=entry.id;
    }
  }

  function yearEnd(s,live) {
    research(s,live);
    for(const n of live) {
      govern(s,n);
      n.growth=(n.gdp/n.priorGdp-1)*100;
      const demographic=(n.pop/n.priorPop-1)*100;
      if(Math.abs(demographic)>.9&&s.month>=24&&n.nextCensus<=s.month) {
        n.nextCensus=s.month+120;
        record(s,'society',n,[n.name[0]+(demographic>0?' • Прирост населения':' • Убыль населения'),
            n.name[1]+(demographic>0?' • Population growth':' • Population decline')],
          ['Изменение за год составило '+demographic.toFixed(1)+'%. Сальдо миграции — '+n.migration.toFixed(2)+' млн в год.',
            'Population changed by '+demographic.toFixed(1)+'% this year. Net migration is '+n.migration.toFixed(2)+' million per year.']);
      }
      if(n.growth>5&&s.month>=36&&n.life>50) {
        record(s,'economy',n,['Экономический рывок • '+n.name[0],'Economic boom • '+n.name[1]],
          ['ВВП вырос на '+n.growth.toFixed(1)+'% за год. Безработица составила '+n.unemployment.toFixed(1)+'%.',
            'GDP grew '+n.growth.toFixed(1)+'% in one year. Unemployment stands at '+n.unemployment.toFixed(1)+'%.']);
      }
      n.priorGdp=n.gdp; n.priorPop=n.pop;
    }
    s.history.push(stats(s));
    if(s.history.length>1200) s.history=s.history.filter((_,i)=>i>=600||i%2===0);
  }

  // Store the lower triangle in local, dense id order even after countries disappear.
  // Low three bits carry the treaty code. The amount is rounded to $1 million.
  const pairIndex=(i,j)=>Math.max(i,j)*(Math.max(i,j)-1)/2+Math.min(i,j);
  function marketSnapshot(s,live){
    const ids=live.map(n=>n.id), index=[];
    ids.forEach((id,i)=>index[id]=i);
    const routes=new Array(live.length*(live.length-1)/2);
    for(const l of s.links){
      routes[pairIndex(index[l.a],index[l.b])]=Math.round(l.trade*1000)*8+statusCodes.indexOf(l.status);
    }
    return {prices:obj(goods,k=>round(s.prices[k])),
      supply:obj(goods,k=>round(sum(live,n=>n.production[k]))),
      demand:obj(goods,k=>round(sum(live,n=>n.demand[k]))),ids,routes};
  }
  function routeAt(frame,a,b){
    const snap=frame?.market;
    if(!snap||a===b)return null;
    const i=snap.ids.indexOf(a), j=snap.ids.indexOf(b);
    if(i===-1||j===-1)return null;
    const value=snap.routes[pairIndex(i,j)];
    return {trade:Math.floor(value/8)/1000,status:statusCodes[value%8]};
  }
  function stats(s) {
    const live=s.nations.filter(n=>n.alive);
    const pop=sum(live,n=>n.pop);
    const indices=['tech','stability','inequality','life'];
    const world={pop:round(pop),gdp:round(sum(live,n=>n.gdp)),territory:s.transfers,trade:round(sum(live,n=>n.exports))};
    for(const k of indices) world[k]=round(sum(live,n=>n[k]*n.pop)/pop);
    const keys=['pop','gdp','trade','territory',...indices];
    // Consecutive code points above U+0100. Even = hub, odd = capital.
    const borders=s.regions.map(r=>String.fromCharCode(256+2*r.owner+Number(r.capital))).join('');
    const residents=s.regions.map(r=>Math.round(r.pop*100));
    const towns=s.regions.flatMap(r=>r.towns.map(t=>Math.round(t.pop*1000)));
    const roads=s.regions.map(r=>Math.round(r.roads));
    return {month:s.month,world,borders,residents,towns,roads,market:marketSnapshot(s,live),
      nations:s.nations.map(n=>n.alive?obj(keys,k=>round(n[k])):null)};
  }

  function historicalMap(s,frame) {
    const nations=s.nations.map(n=>({id:n.id,name:n.name,color:n.color,alive:!!frame.nations[n.id],
      capital:-1,...frame.nations[n.id]}));
    let pos=0;
    const regions=s.regions.map((r,i)=>{
      const code=frame.borders.charCodeAt(i)-256;
      const owner=code>>1, capital=!!(code&1);
      if(capital) nations[owner].capital=i;
      const towns=frame.towns?r.towns.filter(t=>t.founded<=frame.month).map(t=>({...t,pop:frame.towns[pos++]/1000})):[];
      return {...r,owner,capital,towns,roads:frame.roads?.[i],pop:frame.residents[i]/100};
    });
    return {nations,regions,links:[],month:frame.month};
  }

  function step(s,months=1) {
    if(!Number.isSafeInteger(months)||months<0) throw new RangeError('Invalid duration');
    for(let i=0;i<months;i++) {
      s.month++;
      for(const r of s.regions) r.damage*=.968;
      const groups=collect(s), live=s.nations.filter(n=>n.alive);
      for(const n of live){
        shock(s,n,groups[n.id]);
        infrastructure(s,n,groups[n.id]);
      }
      market(s,groups);
      for(const n of live) { accounts(n); society(n); }
      demographics(s,live,groups);
      const before=s.nextEvent;
      for(const n of live) domestic(s,n);
      if(s.month%3===0) international(s);
      if(before!==s.nextEvent) refresh(s);
      if(s.month%12===0) yearEnd(s,s.nations.filter(n=>n.alive));
    }
    return s;
  }

  function edit(s,id,patch) {
    const n=s.nations[id];
    if(!n?.alive) throw new Error('Invalid nation');
    const regions=s.regions.filter(r=>r.owner===id);
    const limits={taxes:[10,48],research:[1,10],welfare:[5,28],transport:[0,6],debt:[0,1e7],stability:[0,100]};
    const numeric=k=>Number.isFinite(patch[k]);
    if(govs.includes(patch.gov)) n.gov=patch.gov;
    if(fields.includes(patch.focus)) n.focus=patch.focus;
    if(patch.priority===null||regions.some(r=>r.id===patch.priority))n.priority=patch.priority;
    for(const [k,bounds] of Object.entries(limits)) if(numeric(k)) n[k]=clamp(patch[k],...bounds);
    for(const r of regions) {
      for(const k of goods) if(numeric(k)) r[k]=clamp(patch[k],.1,3);
      if(numeric('temperature')) r.climate=clamp(r.climate+clamp(patch.temperature,-10,10),-55,65);
      if(numeric('roads'))r.roads=clamp(patch.roads);
      if(numeric('pop')){
        const factor=clamp(patch.pop,.1,1e5)/n.pop;
        r.pop*=factor;
        for(const town of r.towns)town.pop*=factor;
      }
    }
    if(numeric('tech')) for(const k of fields) n.fields[k]=clamp(patch.tech);
    if(numeric('gdp')) {
      const value=clamp(patch.gdp,.1,1e7);
      n.efficiency=clamp(n.efficiency*value/n.gdp,.2,6); n.gdp=value;
    }
    totals(n,regions);
    refresh(s);
    const labels=s.player===id?['Новая программа • ','Policy change • ']:['Вмешательство • ','Intervention • '];
    const changes={
      transport:['Расходы на дороги','Road spending','%'],roads:['Дороги','Road quality'],
      taxes:['Налоги','Taxes','%'],welfare:['Социальные расходы','Welfare','%'],research:['Наука','Research','%'],
      stability:['Стабильность','Stability'],tech:['Технологии','Technology'],debt:['Госдолг','Debt',' млрд $',' $bn'],
      gdp:['ВВП','GDP',' млрд $',' $bn'],pop:['Население','Population',' млн',' M'],
      temperature:['Сдвиг температуры','Temperature change',' °C'],ore:['Руда','Ore','×'],food:['Продовольствие','Food','×'],energy:['Энергия','Energy','×']
    };
    const details=[0,1].map(lang=>{
      const entries=[];
      if(patch.priority!==undefined)entries.push((lang?'Road priority — ':'Приоритет дорог — ')+(s.regions[n.priority]?.name[lang]||(lang?'all regions':'все регионы')));
      if(fields.includes(patch.focus)) entries.push((lang?'Priority — ':'Приоритет — ')+fieldNames[fields.indexOf(n.focus)][lang]);
      if(govs.includes(patch.gov)) entries.push((lang?'Government — ':'Правление — ')+govNames[govs.indexOf(n.gov)][lang]);
      for(const [k,v] of Object.entries(changes)) if(numeric(k)){
        const x=goods.includes(k)?n.resources[k]:k==='temperature'?clamp(patch.temperature,-10,10):n[k];
        entries.push(v[lang]+' — '+round(x)+(v[2+lang]||v[2]||''));
      }
      return entries.join('. ')+'.';
    });
    const event=record(s,'politics',n,[labels[0]+n.name[0],labels[1]+n.name[1]],details);
    n.cause=event.id;
    return n;
  }

  function upgrade(s){
    // Preserve legacy population, budgets and previous observations. No RNG draw and
    // no fabricated historical market/town readings. New dynamics start next month.
    if(s.deck.length===32)s.deck.push(...successors(s.seed));
    for(const frame of s.history){
      if(frame.borders!==undefined)frame.borders=Array.from(frame.borders,ch=>{
        const old=ch.charCodeAt(0)-48;
        if(old<0||old>63)throw Error('data');
        return String.fromCharCode(256+2*(old&31)+(old>>5));
      }).join('');
    }
    for(const r of s.regions){
      r.roads=initialRoads(r,s.nations[r.owner]);r.towns=[];r.expansion=0;
    }
    const groups=collect(s);
    for(const n of s.nations){
      n.transport=2;n.priority=null;
      totals(n,groups[n.id]);
    }
    refresh(s);
  }

  globalThis.Engine={create,step,stats,routeAt,historicalMap,edit,diplomacy,upgrade,townLimit,govs:[...govs],fields:[...fields]};
})();

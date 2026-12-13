// This view reads the same dated market snapshots as the simulation archive.
// A missing route (one side did not exist) must never be shown as an embargo.
(() => {
  'use strict'
  const goods = ['food','ore','energy']
  const colors = {food:'#8bd593',ore:'#efaf71',energy:'#78baff',trade:'#38d9c5'}
  const glyphs = {food:'Wheat',ore:'Pickaxe',energy:'Zap'}
  const statusColor = {peace:'#7895b6',trade:'#5ccbb6',alliance:'#ac9afa',dispute:'#edb469',war:'#ef716d',sanction:'#ed9356'}
  const clamp = (x,lo,hi) => Math.max(lo,Math.min(x,hi))
  const finite = Number.isFinite

  function observations(history,current) {
    return history.filter(s=>s.month<current.month).concat(current)
  }

  function windowAt(timeline, month, years) {
    return timeline.filter(f=>f.month<=month && (!years || month-f.month<=years*12))
  }

  function change(series) {
    const start=series[0], end=series.at(-1)
    return series.length>1&&finite(start)&&start>0&&finite(end) ? (end-start)*100/start : null
  }

  function partners(frame, nation, routeAt) {
    const rows=[]
    for(let id=0;id<frame.nations.length;id++){
      if(id===nation||!frame.nations[id])continue
      const route=routeAt(frame,nation,id)
      if(route)rows.push({id,...route})
    }
    rows.sort((a,b)=>b.trade-a.trade || a.id-b.id)
    const total=rows.reduce((v,r)=>v+r.trade,0)
    for(const r of rows)r.share=total>0?100*r.trade/total:null
    return {rows,total,top:total>0?rows.slice(0,3).reduce((v,r)=>v+r.share,0):null}
  }

  function scale(series,price) {
    const data=series.flat().filter(finite)
    if(price)data.push(100)
    if(!data.length)data.push(0)
    const hi=Math.max(...data), lo=Math.min(...data)
    const raw=Math.max(hi-lo,hi*.04,price?1:.001)/4
    const unit=10**Math.floor(Math.log10(raw))
    const step=[1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*unit>=raw)*unit
    const min=Math.max(0,Math.floor((lo-step*.12)/step)*step)
    const max=Math.ceil((hi+step*.12)/step)*step
    const ticks=Array.from({length:Math.round((max-min)/step)+1},(_,i)=>min+i*step)
    return {min,max,ticks,y:n=>100*(max-n)/(max-min)}
  }

  function line(values,x,y) {
    let path='', connected=false
    values.forEach((v,i)=>{
      if(!finite(v)){connected=false;return}
      path+=(connected?'L':'M')+Number(x(i).toFixed(2))+','+Number(y(v).toFixed(2))
      connected=true
    })
    return path
  }

  function nearest(frames,m) {
    let lo=0, hi=frames.length-1
    while(lo<hi){
      const mid=(hi+lo)>>1
      if(frames[mid].month<m)lo=mid+1
      else hi=mid
    }
    return lo && m-frames[lo-1].month<frames[lo].month-m ? lo-1 : lo
  }

  // Show observations around their true month and merge adjacent equal spans.
  // Gaps remain unpainted for former states and files without market history.
  function statusSpans(routes,x) {
    const spans=[]
    if(routes.length<2)return spans
    for(let i=0;i<routes.length;){
      const code=routes[i]?.status
      let j=i
      while(j+1<routes.length&&routes[j+1]?.status===code)j++
      const low=routes[i-1]?(x(i-1)+x(i))/20:x(i)/10
      const high=routes[j+1]?(x(j)+x(j+1))/20:x(j)/10
      if(code)spans.push({code,low,high})
      i=j+1
    }
    return spans
  }

  function mount(container,state,lang,selected,select){
    const {flag,esc,icon,label,fmt,date}=UI
    const t=(ru,en)=>lang?en:ru
    const current=Engine.stats(state), timeline=observations(state.history,current)
    const root=document.createElement('div')
    root.className='mk-root'
    container.replaceChildren(root)
    const name=id=>esc(state.nations[id].name[lang])
    const money=t('млрд $','$bn')
    const status=k=>k==='trade'?t('Договор','Treaty'):label(k)
    const ratio=n=>finite(n)?fmt(n)+'%':'—'
    const amount=n=>fmt(n,n>0&&n<1?3:1)
    const colorDot=c=>'<i style="background:'+c+'"></i>'
    const delta=values=>{
      const pct=change(values)
      if(pct===null)return '<span class="mk-neutral">—</span>'
      const d=+pct.toFixed(1)
      return '<span class="mk-delta">'+(d>0?'+':'')+fmt(d)+'%</span>'
    }
    const marketStart=timeline.find(f=>f.market)?.month
    const missing=t('За эту дату нет данных рынка','No market data for this date')
    let end=current, period=0, isolated=null, nation=selected, partner=null

    function render() {
      const was=root.querySelector('.mk-list')?.scrollTop||0
      const live=state.nations.filter(n=>end.nations[n.id])
      if(!end.nations[nation])nation=live[0].id
      const {rows,top}=partners(end,nation,Engine.routeAt)
      if(!rows.some(r=>r.id===partner))partner=rows[0]?.id??null
      const frames=windowAt(timeline,end.month,period)
      const start=frames[0].month, last=frames.length-1
      const months=end.month-start
      const x=i=>months?1000*(frames[i].month-start)/months:1000
      const range=esc(date(start))+' – '+esc(date(end.month))
      const market=end.market
      const indices=Object.fromEntries(goods.map(k=>[k,frames.map(f=>f.market?.prices[k])]))
      const routes=frames.map(f=>f.market&&partner!=null?Engine.routeAt(f,nation,partner):null)
      const volumes=routes.map(r=>r?.trade)
      const pair=routes[last]
      const connection=end===current&&pair?state.links.find(l=>(l.a===nation&&l.b===partner)||(l.a===partner&&l.b===nation)):null
      const periods=[5,10,25,100,0].filter(n=>n===0||n*12<end.month-timeline[0].month)
      const present=t('Сейчас','Now')
      const options=timeline.slice().reverse().map(f=>`<option value="${f.month}" ${f===end?'selected':''}>${date(f.month)}${f===current?' · '+present:''}${f.market?'':' · —'}</option>`).join('')
      const controls=`<div class="mk-bar">
        <div class="mk-period">${icon('Clock3',15)}${periods.length>1?periods.map(y=>`<button data-mk-years="${y}" aria-pressed="${period===y}">${y ? y+t(' лет','Y') : t('Всё время','All time')}</button>`).join(''):''}</div>
        <span class="mk-window">${range}</span>
        <label class="mk-date">${icon('CalendarDays',16)}${t('На дату','As of')}
          <select data-mk-date aria-label="${t('Конечная дата','End date')}">${options}</select>
        </label>
        ${end===current?'':`<button class="mk-now" data-mk-now>${present}</button>`}
      </div>`
      const legacy=marketStart!==timeline[0].month && start<marketStart
      const notice=legacy?`<div class="mk-notice">${icon('Info',15)} ${t('В старом сохранении нет более ранних данных. Первый доступный срез рынка','Earlier market data unavailable in this save. First available observation')} — ${date(marketStart)}.</div>`:''
      if(!market){
        root.innerHTML=controls+notice+`<div class="mk-empty">${missing}. </div>`
        return
      }

      // Each chart uses real month spacing. The overlay displays the same date on both.
      const views=[]
      function plot(price){
        const keys=price?(isolated?[isolated]:goods):['trade']
        const lines=price?keys.map(k=>indices[k]):[volumes]
        const {y,ticks}=scale(lines,price)
        const grid=ticks.map(v=>{
          const step=ticks[1]-ticks[0], digits=step>=1?1:1-Math.floor(Math.log10(step))
          const value=+v.toFixed(digits)
          return `<div class="mk-grid" style="top:${y(v)}%"><span>${fmt(value, String(value).split('.')[1]?.length||0)}</span></div>`
        }).join('')
        const xs=[]
        for(let i=0;i<=5;i++){
          const idx=nearest(frames,start+months*i/5)
          if(xs.includes(idx)||idx!==last&&x(idx)>880||xs.length&&x(idx)-x(xs.at(-1))<120)continue
          xs.push(idx)
        }
        const axis=xs.map((i,j)=>`<span class="mk-x ${j&&j<xs.length-1?'mk-mid':''}" style="left:${x(i)/10}%">${months>18?2000+Math.floor(frames[i].month/12):date(frames[i].month)}</span>`).join('')
        const paths=lines.map((values,i)=>{
          const stroke=colors[keys[i]]
          const d=line(values,x,n=>2*y(n))
          const fill=!price&&values.every(finite)?`<path fill="url(#mk-fill)" d="${d}L1000,200H0Z"/>`:''
          return fill+`<path d="${d}" stroke="${stroke}" stroke-width="1.85" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`
        }).join('')
        const points=lines.map((v,i)=>`<i class="mk-end" style="background:${colors[keys[i]]};top:${y(v[last])}%"></i>`).join('')
        const desc=price?t('Мировые цены','World prices'):t('Товарооборот','Bilateral trade')
        const indicators=!price?statusSpans(routes,x).map(({low,high,code})=>{
          return `<i style="left:${low}%;width:${high-low}%;background:${statusColor[code]}"></i>`
        }).join(''):''
        views.push({keys,lines,y,price})
        return `<div class="mk-plot ${price?'mk-prices':'mk-trade'}" role="slider" aria-label="${desc}" tabindex="0" aria-valuemin="0" aria-valuemax="${last}" aria-valuenow="${last}" aria-valuetext="${date(end.month)}">
          ${grid}${axis}
          <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
            ${price?`<path d="M0,${2*y(100)}H1000" stroke="#8da2b67a" stroke-dasharray="4 5" vector-effect="non-scaling-stroke"/>`:
            '<defs><linearGradient id="mk-fill" x2="0" y2="1"><stop stop-color="#38d9c5" stop-opacity=".22"/><stop offset="1" stop-color="#38d9c5" stop-opacity=".01"/></linearGradient></defs>'}
            ${paths}
          </svg>
          ${points}${indicators?'<div class="mk-strip">'+indicators+'</div>':''}
          <div class="mk-cross" hidden></div></div>`
      }

      const priceLegend=goods.map(k=>`<button data-mk-good="${k}" aria-pressed="${isolated===k}" style="--ink:${colors[k]}"
          title="${isolated===k?t('Все товары','All commodities'):t('Показать отдельно','Isolate series')}">
          <span>${icon(glyphs[k],15)}${label(k)}</span>
          <strong>${fmt(indices[k][last],2)}</strong>${delta(indices[k])}</button>`).join('')
      const rowsOfGoods=goods.map(k=>{
        const demand=market.demand[k],supply=market.supply[k]
        const deviation=demand>0?100*(supply-demand)/demand:null
        const short=deviation<0
        return `<div class="mk-balance" style="--ink:${colors[k]}">
          <span>${colorDot(colors[k])}${label(k)}</span>
          <b>${fmt(supply,0)}</b><b>${fmt(demand,0)}</b>
          <b class="${short?'mk-negative':'mk-positive'}">${deviation>0?'+':''}${ratio(deviation)}</b>
          <div class="mk-gauge"><i style="left:${short?50-Math.min(50,-deviation):50}%;width:${Math.min(50,Math.abs(deviation))}%;background:${short?'#ef837e':colors[k]}"></i></div>
        </div>`
      }).join('')
      const selectNation=(id,key)=>{
        const list=key==='nation'?live:live.filter(n=>n.id!==nation)
        const n=state.nations[id]
        const txt=key==='nation'?t('Страна','Nation'):t('Партнёр','Partner')
        const title=t('На карту','Locate on map')+' · '+name(id)
        return `<div class="mk-select">${flag(n)}
          <select data-mk-${key} aria-label="${txt}">${list.map(m=>`<option value="${m.id}"${m.id===id?' selected':''}>${name(m.id)}</option>`).join('')}</select>
          ${n.alive?`<button data-mk-map="${id}" title="${title}" aria-label="${title}">${icon('ArrowUpRight',15)}</button>`:`<span title="${t('Государство прекратило существование','Former nation')}">†</span>`}
        </div>`
      }
      const help=t('Изменение с начала выбранного периода. Тире означает, что нет базы сравнения.','Change from the first period observation. A dash indicates a missing or zero baseline.')
      const balances=t('Сальдо — разность выпуска и спроса в процентах от спроса.','Balance is supply minus demand as a percentage of demand.')
      const mix=t('Топ-3','Top 3')
      const mapName=t('Торговые партнёры','Trading partners')
      const partnerList=rows.map(r=>`<button data-mk-row="${r.id}" aria-pressed="${r.id===partner}">
        ${flag(state.nations[r.id])}<span class="mk-name">${name(r.id)}</span>
        <span class="mk-state" style="color:${statusColor[r.status]}">${status(r.status)}</span>
        <b>${amount(r.trade)}</b><b class="mk-share">${ratio(r.share)}</b>
        <i style="width:${r.share||0}%"></i>
      </button>`).join('')
      const empty=t('Нет других стран на выбранную дату','No other countries on this date')
      const loadTitle=t('Доля пропускной способности маршрута, занятая товарами','Share of freight capacity used by goods')
      const used=connection?.capacity>0&&finite(connection.freight)?`<span class="mk-load" title="${loadTitle}">${icon('Route',14)} ${t('Загрузка','Load')} ${ratio(100*connection.freight/connection.capacity)}</span>`:''
      const statuses=Array.from(new Set(routes.map(r=>r?.status).filter(Boolean)))
      const key=last?`<div class="mk-key" title="${t('Статус отношений на даты измерений','Diplomatic status at each observation')}">${statuses.map(k=>'<span>'+colorDot(statusColor[k])+status(k)+'</span>').join('')}</div>`:''
      root.innerHTML=controls+notice+`<div class="mk-gridbox">
        <section class="mk-panel mk-main">
          <div class="mk-title"><h4>${t('Мировые цены','World prices')}</h4><span>${t('Индекс равновесия 100','Equilibrium index 100')}</span></div>
          <div class="mk-legend" title="${help}">${priceLegend}</div>
          ${plot(true)}
        </section>
        <section class="mk-panel mk-side mk-fundamentals" title="${balances}">
          <div class="mk-title"><h4>${t('Мировой баланс','Global balance')}</h4>${icon('CircleHelp',14)}</div>
          <div class="mk-balance mk-fields"><span>${t('Товар','Commodity')}</span><span>${t('Выпуск','Supply')}</span><span>${t('Спрос','Demand')}</span><span>${t('Сальдо','Balance')}</span></div>
          ${rowsOfGoods}
          <div class="mk-caption">${t('Выпуск и спрос в млн условных единиц в год','Annual supply and demand in millions of model units')}</div>
        </section>
        <section class="mk-panel mk-pair">
          ${pair?`<div class="mk-pairbar">${selectNation(nation,'nation')}${icon('ArrowLeftRight',16)}${selectNation(partner,'partner')}${used}</div>
          <div class="mk-volume" title="${help}"><span>${t('Оборот','Trade volume')}</span><strong>${amount(pair.trade)}</strong><span>${money}</span>${delta(volumes)}${key}</div>
          ${plot(false)}`:'<div class="mk-empty">'+empty+'</div>'}
        </section>
        <section class="mk-panel mk-side mk-partners">
          <div class="mk-title"><h4>${mapName}</h4>
          <span title="${t('Доля трёх главных партнёров в торговле страны','Share of the nation’s trade held by its three largest partners')}">${mix} <b>${ratio(top)}</b></span></div>
          ${pair?`<div class="mk-list-head"><span>${name(nation)}</span><span>${t('Статус','Status')}</span><span>${money}</span><span>${t('Доля','Share')}</span></div>
          <div class="mk-list">${partnerList}</div>`:'<div class="mk-empty">'+empty+'</div>'}
        </section>
      </div>`

      const list=root.querySelector('.mk-list')
      if(list)list.scrollTop=was
      const plots=[...root.querySelectorAll('.mk-plot')]
      let index=last, activePlot=null
      function inspect(i,source){
        if(index===i&&activePlot===source)return
        activePlot=source
        index=i
        const position=x(i)/10
        plots.forEach((p,j)=>{
          const cursor=p.querySelector('.mk-cross')
          const {keys,lines,y,price}=views[j]
          const markers=keys.map((k,r)=>finite(lines[r][i])?`<i style="background:${colors[k]};top:${y(lines[r][i])}%"></i>`:'').join('')
          const info=keys.map((k,r)=>`<div>${colorDot(colors[k])}${price?label(k):money}<b>${price?fmt(lines[r][i],2):amount(lines[r][i])}</b></div>`).join('')
          const pact=!price&&routes[i]?'<div>'+colorDot(statusColor[routes[i].status])+status(routes[i].status)+'</div>':''
          cursor.hidden=false
          cursor.style.left=position+'%'
          const tipBody=`${date(frames[i].month)}${info}${pact}`
          cursor.innerHTML=markers+(p===source?`<div class="mk-tip">${tipBody}</div>`:'')
          if(p===source){
            const tip=cursor.querySelector('.mk-tip')
            const max=p.clientWidth-tip.offsetWidth+6
            const px=position*p.clientWidth/100
            tip.style.left=(clamp(px+(position>50?-tip.offsetWidth-12:12),-30,max)-px)+'px'
          }
          p.setAttribute('aria-valuenow',String(i))
          if(p===source)p.setAttribute('aria-valuetext',cursor.textContent)
        })
      }
      for(const p of plots){
        p.onpointermove=e=>{
          const rect=p.getBoundingClientRect()
          inspect(nearest(frames,start+(e.clientX-rect.left)/rect.width*months),p)
        }
        p.onpointerleave=p.onblur=()=>{
          activePlot=null
          plots.forEach(x=>x.querySelector('.mk-cross').hidden=true)
        }
        p.onfocus=()=>inspect(index,p)
        p.onkeydown=e=>{
          const keys={ArrowLeft:Math.max(index-1,0),ArrowRight:Math.min(index+1,last),Home:0,End:last}
          if(!Object.hasOwn(keys,e.key))return
          e.preventDefault();e.stopPropagation()
          inspect(keys[e.key],p)
        }
      }
    }

    // One delegated handler survives rerenders. Preserve keyboard focus on the active control.
    function update(el){
      const d=el.dataset
      if(d.mkMap!=null)return select(+d.mkMap)
      if(d.mkYears!=null)period=+d.mkYears
      else if(d.mkGood)isolated=isolated===d.mkGood?null:d.mkGood
      else if(d.mkRow!=null)partner=+d.mkRow
      else if(d.mkPartner!=null)partner=+el.value
      else if(d.mkNation!=null){nation=+el.value;partner=null}
      else if(d.mkDate!=null||d.mkNow!=null){
        end=d.mkNow!=null?current:timeline.find(f=>f.month===+el.value)
        if(period*12>=end.month-timeline[0].month)period=0
      }else return
      const focus=el.matches(':focus-visible')||el.tagName==='SELECT'
      const attr=el.getAttributeNames().find(n=>n.startsWith('data-mk-'))
      const value=el.getAttribute(attr)
      render()
      if(d.mkNation!=null||d.mkPartner!=null||d.mkDate!=null){
        const active=root.querySelector('[data-mk-row][aria-pressed=true]')
        if(active)active.parentElement.scrollTop=active.offsetTop
      }
      if(focus)root.querySelector('['+attr+'="'+value+'"]')?.focus({preventScroll:true})
    }
    root.onclick=e=>{
      const button=e.target.closest('button')
      if(button)update(button)
    }
    root.onchange=e=>{if(e.target.tagName==='SELECT')update(e.target)}
    render()
  }

  globalThis.Markets={mount}
  if(typeof module!=='undefined')module.exports={observations,windowAt,change,partners,scale,line,nearest,statusSpans}
})()

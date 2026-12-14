(() => {
  'use strict'
  const {t,icon,flag,fmt,label,pop,cash,date,signed,name,options,tip}=UI
  const metrics=['gdp','pop','life','tech','roads','stability','debt']
  const title=k=>k==='debt'?t('Долг / ВВП','Debt / GDP'):label(k)
  const value=(k,v)=>v==null?'—':k==='gdp'?cash(v):k==='pop'?pop(v):fmt(v)+(k==='debt'?'%':'')
  function delta(k,a,b){
    if(a==null||b==null)return '—'
    const rel=k==='gdp'||k==='pop'
    const n=rel?(b/a-1)*100:b-a
    if(!Number.isFinite(n))return '—'
    const cls=Math.abs(n)<.005?'':(k==='debt'?-n:n)>0?'up':'down'
    const suffix=rel?'%':k==='debt'?t(' п.п.',' pp'):''
    return '<span class="'+cls+'">'+signed(Math.abs(n)<.005?0:n,Math.abs(n)<.1?2:1)+suffix+'</span>'
  }
  const course=i=>i?t('Новый курс','New policy'):t('Без изменений','Unchanged')
  const significant=e=>e.major||['economy','nature','conflict'].includes(e.type)
  function plot(box,lines,k,month,years){
    const w=box.clientWidth,h=box.clientHeight
    if(!w||!h)return
    const values=lines.flat().filter(Boolean).map(p=>p[k])
    const min=Math.min(...values),max=Math.max(...values)
    const span=Math.max(max-min,.02*Math.abs(max),.01)
    const hi=max+span*.07,lo=Math.max(0,min-span*.07)
    const x=i=>4+i*(w-11)/years
    const y=v=>14+(hi-v)*(h-43)/(hi-lo)
    const hues=['var(--gold)','var(--accent)']
    const dot=(i,p,j,r)=>'<circle cx="'+x(i)+'" cy="'+y(p[k])+'" r="'+r+'" fill="'+hues[j]+'" stroke="#0d1420" stroke-width="1.5"/>'
    const stroke=(i)=>'<path d="M4 '+i+' H'+(w-7)+'" stroke="#29384c" stroke-dasharray="3 4"/>'
    let graph=''
    for(let i=0;i<=4;i++)graph+=stroke(y(lo+(hi-lo)*i/4))
    const marks=years===5?5:years===20?4:5
    for(let i=0;i<=marks;i++){
      const index=i*years/marks
      graph+='<text x="'+x(index)+'" y="'+(h-5)+'" text-anchor="'+(i===0?'start':i===marks?'end':'middle')+'">'+(2000+Math.floor(month/12)+index)+'</text>'
    }
    const coords=(p,i)=>x(i)+','+y(p[k])
    const active=lines.map(points=>points.filter(Boolean))
    const common=Math.min(...active.map(row=>row.length))
    const shared=active.map(row=>row.slice(0,common).map(coords))
    graph+='<polygon points="'+shared[0].concat(shared[1].reverse()).join(' ')+'" fill="var(--accent)" opacity=".085"/>'
    for(const [j,row] of active.entries()){
      graph+='<polyline fill="none" stroke="'+hues[j]+'" stroke-width="'+(j?2.5:2)+'" stroke-linejoin="round" '+(j?'':'stroke-dasharray="6 4"')+' points="'+row.map(coords).join(' ')+'"/>'
      row.forEach((p,i)=>{
        if(i===row.length-1||p.events?.some(significant))graph+=dot(i,p,j,4.5)
      })
    }
    box.innerHTML='<svg width="100%" height="100%" aria-hidden="true">'+graph+'<g></g></svg><div class="fu-tip" hidden></div>'
    const g=box.querySelector('g'),hint=box.lastChild
    let pos=years
    function inspect(idx){
      pos=Math.min(years,Math.max(0,idx))
      let dots='',text='<strong>'+date(month+12*pos)+'</strong>'
      for(const [i,row] of lines.entries()){
        const p=row[pos]
        if(p)dots+=dot(pos,p,i,4.5)
        text+='<div style="color:'+hues[i]+'">'+course(i)+'<i></i><b>'+value(k,p?.[k])+'</b></div>'
        if(!p)text+='<small>'+t('Страна распалась','Nation dissolved')+'</small>'
        else if(p.events?.length){
          const list=p.events.toSorted((a,b)=>Number(significant(b))-Number(significant(a)))
          for(const event of list.slice(0,2))text+='<small>'+date(event.month)+' · '+name(event.title)+'</small>'
          if(list.length>2)text+='<small>+ '+(list.length-2)+'</small>'
        }
      }
      g.innerHTML='<path d="M'+x(pos)+' 0 V'+(h-19)+'" stroke="#8ba1b9" stroke-dasharray="3 3"/>'+dots
      hint.innerHTML=text
      hint.hidden=false
      hint.style.left=Math.max(0,Math.min(w-hint.offsetWidth,x(pos)+(pos>years/2?-hint.offsetWidth-12:12)))+'px'
      box.setAttribute('aria-valuenow',pos)
      box.setAttribute('aria-valuetext',hint.innerText.replaceAll('\n',' '))
    }
    const locate=e=>inspect(Math.round((e.clientX-box.getBoundingClientRect().left-4)*years/(w-11)))
    box.onpointerdown=box.onpointermove=locate
    box.onpointerleave=box.onblur=()=>{hint.hidden=true;g.innerHTML=''}
    box.onfocus=()=>inspect(pos)
    box.onkeydown=e=>{
      const to={ArrowLeft:pos-1,ArrowRight:pos+1,Home:0,End:years}[e.key]
      if(to!=null){e.preventDefault();inspect(to)}
    }
    box.setAttribute('aria-valuemax',years)
    box.setAttribute('aria-valuenow',pos)
    box.setAttribute('aria-label',title(k))
  }

  function mount(el,s,id,accept){
    const n=s.nations[id],ranges=Futures.ranges
    const current=Object.fromEntries([...Object.keys(ranges),'focus'].map(k=>[k,n[k]]))
    const plans={
      transport:[label('roads'),{transport:6}],
      innovation:[label('science'),{research:Math.min(10,n.research+4),focus:'computing'}],
      society:[t('Поддержка семей','Welfare'),{welfare:Math.min(28,n.welfare+5)}],
      taxes:[t('Снижение налогов','Tax cuts'),{taxes:Math.max(10,n.taxes-5)}]
    }
    let metric='gdp',years=20,plan,baseline=[],lines,timer,revision=0
    const $=sel=>el.querySelector(sel)
    const all=sel=>el.querySelectorAll(sel)
    const labels={taxes:t('Налоги','Taxes'),welfare:t('Социальные расходы','Welfare'),transport:label('roads'),research:label('science')}
    const range=([key,[min,max]])=>'<label class="fu-range"><span>'+labels[key]+'<i></i><b>'+fmt(n[key],0)+'% → </b><output></output></span>'+
      '<input type="range" min="'+min+'" max="'+max+'" aria-label="'+labels[key]+'" data-set="'+key+'"></label>'
    el.innerHTML='<div class="fu-top">'+flag(n)+'<strong>'+name(n.name)+'</strong><span></span><i></i><div class="fu-years">'+
      [5,10,20,50].map(y=>'<button data-horizon="'+y+'">'+y+t(' лет',' yrs')+'</button>').join('')+'</div></div>'+
      '<div class="fu-columns"><section class="fu-editor"><div class="fu-head">'+icon('SlidersHorizontal',16)+course(1)+'<i></i><button class="ib" data-reset'+tip(t('Сбросить изменения','Reset changes'))+'>'+icon('RotateCcw',16)+'</button></div>'+
      '<div class="fu-presets">'+Object.entries(plans).map(([k,[text]])=>'<button data-plan="'+k+'">'+text+'</button>').join('')+'</div>'+
      '<div class="fu-group">'+t('Ставки и расходы в % ВВП','Rates and spending as % of GDP')+'</div>'+
      Object.entries(ranges).map(range).join('')+
      '<label class="fu-focus">'+t('Приоритет исследований','Research focus')+'<select data-set="focus">'+options(Engine.fields,n.focus)+'</select></label></section>'+
      '<section class="fu-results"><div class="fu-status" role="status"></div><div class="fu-data"><div class="fu-title"></div>'+
      '<div class="fu-plot" role="slider" aria-valuemin="0" tabindex="0"></div><div class="fu-events"></div>'+
      '<div class="fu-report"></div></div></section></div>'+
      '<div class="fu-footer"><p>'+t('Обе ветки моделируют ваше правление без дальнейших решений. Применение меняет курс сегодня, время останется на паузе.','Both paths assume you rule without further decisions. Applying a policy keeps the current date and pauses time.')+'</p>'+
      '<button class="action primary" data-accept disabled>'+icon('Crown')+(s.player===id?t('Применить курс','Apply policy'):t('Возглавить и применить','Take office and apply'))+'</button></div>'
    const graph=$('.fu-plot'),apply=$('[data-accept]'),status=$('.fu-status')
    function chart(){
      if(!lines)return
      const start=lines[0][0][metric],end=lines[1].at(-1)?.[metric]
      $('.fu-title').innerHTML='<strong>'+title(metric)+'</strong><b>'+value(metric,start)+' → '+value(metric,end)+'</b><i></i>'+delta(metric,lines[0].at(-1)?.[metric],end)
      plot(graph,lines,metric,s.month,years)
      for(const row of all('[data-measure]'))row.setAttribute('aria-pressed',row.dataset.measure===metric)
    }
    function render(){
      const last=lines.map(row=>row.at(-1))
      $('.fu-report').innerHTML='<div class="fu-row"><span>'+date(s.month+years*12)+'</span><span class="fu-old">'+course(0)+'</span><span class="fu-new">'+course(1)+'</span><span>'+t('Разница','Change')+'</span></div>'+
        metrics.map(k=>'<button class="fu-row" data-measure="'+k+'"><span>'+title(k)+'</span><b>'+value(k,last[0]?.[k])+'</b><b>'+value(k,last[1]?.[k])+'</b><b>'+delta(k,last[0]?.[k],last[1]?.[k])+'</b></button>').join('')
      $('.fu-events').innerHTML=lines.map((row,j)=>{
        const event=row.flatMap(p=>p?.events||[]).findLast(significant)
        const text=!row.at(-1)?t('Государство распалось','Nation dissolved'):event?date(event.month)+' · '+name(event.title):t('Без крупных потрясений','No major shocks')
        return '<span class="'+(j?'fu-new':'fu-old')+'" title="'+course(j)+' · '+text+'">'+text+'</span>'
      }).join('')
      chart()
    }
    const live=()=>el.isConnected&&el.closest('dialog')?.open
    const resize=new ResizeObserver(()=>{if(live())chart()})
    resize.observe(graph)
    el.closest('dialog').addEventListener('close',()=>{clearTimeout(timer);resize.disconnect()},{once:true})
    // Cancel obsolete jobs between yearly steps and cache the unmodified path.
    function schedule(delay=0){
      clearTimeout(timer)
      const rev=++revision
      const patch=Futures.changes(n,plan)
      const changed=Object.keys(patch).length>0
      apply.disabled=true
      lines=null
      status.textContent=t('Моделирование…','Simulating…')
      $('.fu-results').setAttribute('aria-busy','true')
      $('.fu-top span').textContent=date(s.month)+' — '+date(s.month+years*12)
      for(const btn of all('[data-horizon]'))btn.setAttribute('aria-pressed',+btn.dataset.horizon===years)
      for(const btn of all('[data-plan]')){
        const test={...current,...plans[btn.dataset.plan][1]}
        btn.setAttribute('aria-pressed',Object.keys(test).every(k=>test[k]===plan[k]))
      }
      for(const input of all('[data-set]')){
        const k=input.dataset.set
        input.value=plan[k]
        if(k!=='focus'){
          const out=input.parentElement.querySelector('output')
          out.textContent=fmt(plan[k],0)+'%'
          out.classList.toggle('changed',n[k]!==plan[k])
        }
      }
      let original=baseline.length<=years?Futures.branch(s,id,{},years):null
      const alternate=changed?Futures.branch(s,id,patch,years):null
      function batch(){
        if(!live()||revision!==rev)return
        try{
          const until=performance.now()+12
          do{
            if(original){
              const next=original.next()
              if(next.done){baseline=next.value;original=null}
            }else{
              const next=alternate?alternate.next():{done:true,value:baseline.slice(0,years+1)}
              if(next.done){
                lines=[baseline.slice(0,years+1),next.value]
                render()
                $('.fu-results').setAttribute('aria-busy','false')
                status.textContent=''
                apply.disabled=!changed
                return
              }
            }
          }while(performance.now()<until)
          timer=setTimeout(batch,0)
        }catch(e){
          console.error(e)
          status.textContent=t('Расчёт прерван. Измените курс или срок.','Simulation interrupted. Try a different policy or period.')
        }
      }
      timer=setTimeout(batch,delay)
    }
    const preset=key=>{plan={...current,...plans[key]?.[1]};schedule()}
    el.oninput=e=>{
      const k=e.target.dataset.set
      if(!k)return
      plan[k]=k==='focus'?e.target.value:+e.target.value
      schedule(115)
    }
    el.onclick=e=>{
      const btn=e.target.closest('button')
      if(!btn)return
      const d=btn.dataset
      if(d.plan)preset(d.plan)
      if('reset' in d)preset()
      if(d.horizon){years=+d.horizon;schedule()}
      if(d.measure&&lines){metric=d.measure;chart()}
      if('accept' in d&&!apply.disabled&&live())accept(Futures.changes(n,plan))
    }
    preset(n.transport===6?'innovation':'transport')
  }
  globalThis.Scenarios={mount}
})()

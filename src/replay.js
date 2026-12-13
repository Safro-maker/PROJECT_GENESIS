// Read-only historical view. This renderer never touches the current world or clock.
(() => {
  const {ctx:c,t,$,fmt,cash,pop,name,flag,icon,date,label,btn}=UI
  let atlas, timer
  function close(){
    clearInterval(timer)
    timer=null
    atlas?.destroy()
    atlas=null
  }
  function open(body,month){
    const s=c.s
    const frames=s.history.filter(y=>y.borders&&y.month<s.month).concat(Engine.stats(s))
    const last=frames.length-1
    let index=frames.findIndex(f=>f.month===month)
    if(index<0)index=last
    const changes=frames.map((f,i)=>i>0&&f.world.territory!==frames[i-1].world.territory?i:null).filter(i=>i!=null)
    let id=c.selected
    const view=Engine.historicalMap(s,frames[index])
    body.innerHTML='<div class="replayStats"><strong id="year"></strong><span id="summary"></span><i></i>'+
      '<button data-act="analytics">'+icon('ChartSpline',16)+label('analytics')+'</button></div>'+
      '<div class="replayStage"><canvas id="past"></canvas><div id="pastInfo"></div>'+
      btn('fitPast','Crosshair',t('Весь мир','Fit world'),'glass')+'</div>'+
      '<div class="replayTime">'+btn('pastPlay','Play',t('Проиграть историю','Play history'))+
      btn('pastBack','ChevronLeft',t('Назад к смене границ','Previous border change'))+
      '<small>'+date(frames[0].month)+'</small><div class="track"><input type="range" min="0" max="'+last+'" value="'+index+'" id="pastRange" aria-label="'+label('replay')+'">'+
      changes.map(i=>'<b style="left:'+100*i/last+'%"></b>').join('')+'</div><small>'+date(s.month)+'</small>'+
      btn('pastNext','ChevronRight',t('К следующей смене границ','Next border change'))+'</div>'+
      '<div id="pastChanges"></div>'
    function selected(){
      const n=view.nations[id]
      $('pastInfo').innerHTML=flag(n)+name(n.name)+'<small>'+pop(n.pop)+' &nbsp; · &nbsp; '+cash(n.gdp)+' &nbsp; · &nbsp; '+label('territory')+' '+n.territory+'</small>'
      atlas.update({selected:id,mode:'political',routes:false,labels:true,lang:c.prefs.lang,motion:c.prefs.motion,quality:c.prefs.quality})
    }
    function seek(i){
      index=i
      const frame=frames[i],prev=frames[i-1]
      $('pastRange').value=i
      Object.assign(view,Engine.historicalMap(s,frame))
      if(!view.nations[id]?.alive)id=view.nations.filter(n=>n.alive).sort((a,b)=>b.gdp-a.gdp)[0].id
      $('year').textContent=date(frame.month,true)
      $('summary').textContent=t('Стран','Nations')+' '+view.nations.filter(n=>n.alive).length+'   ·   '+pop(frame.world.pop)+'   ·   '+cash(frame.world.gdp)
      const changes=[]
      if(prev)for(const r of view.regions){
        const old=(prev.borders.charCodeAt(r.id)-256)>>1
        if(old!==r.owner)changes.push(name(r.name)+' &nbsp; '+flag(view.nations[old])+' '+name(view.nations[old].name)+' → '+flag(view.nations[r.owner])+' '+name(view.nations[r.owner].name))
      }
      $('pastChanges').innerHTML=changes.join(' &nbsp; · &nbsp; ')||(i?t('С прошлого среза границы не изменились','No border changes since the last snapshot'):t('Первый год симуляции','First year of simulation'))
      selected()
    }
    function stop(){
      clearInterval(timer)
      timer=null
      play.innerHTML=icon('Play')
      play.title=t('Проиграть историю','Play history')
    }
    const bind=(key,fn)=>{
      const el=body.querySelector('[data-act="'+key+'"]')
      el.removeAttribute('data-act')
      el.id=key
      el.onclick=fn
      return el
    }
    const play=bind('pastPlay',()=>{
      if(timer)return stop()
      if(index===last)seek(0)
      play.innerHTML=icon('Pause')
      play.title=t('Пауза','Pause')
      timer=setInterval(()=>{
        seek(index+1)
        if(index===last)stop()
      },last>100?180:520)
    })
    bind('pastBack',()=>{stop();seek(changes.findLast(x=>x<index)??0)})
    bind('pastNext',()=>{stop();seek(changes.find(x=>x>index)??last)})
    bind('fitPast',()=>atlas.home())
    $('pastRange').oninput=e=>{stop();seek(+e.target.value)}
    atlas=Atlas.create($('past'),c.geo,view,{select:n=>{id=n;selected()}})
    seek(index)
  }
  globalThis.Replay={open,close}
})()

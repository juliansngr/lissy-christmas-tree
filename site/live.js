(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const overlay=document.documentElement.classList.contains('overlay');
  const preview=overlay && location.hash==='#preview';
  const token=overlay && /^#[a-f0-9]{64}$/.test(location.hash) ? location.hash.slice(1) : '';
  const root=document.querySelector('.tree');
  const view=FamTree.mount(root,{interactive:!overlay});
  const fmt=n=>n.toLocaleString('de-DE');
  const formatTime=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});
  let current=null, events=[], prices=Baum.tiers.map(t=>t.bits), active=0, timer, failures=0, busy=false;
  const privateFeed=token||preview;
  const endpoint=privateFeed?'/api/obs':'/api/baum';
  let visiblePeople=[], detailsPending=false;

  function showMotif(idx,color=0){
    active=(idx+Baum.tiers.length)%Baum.tiers.length;
    const t=Baum.tiers[active];
    $('jewel').innerHTML=ornament(t.icon,color);
    $('motifName').textContent=t.name;
    $('range').textContent=(prices[active+1]?fmt(prices[active])+' bis '+fmt(prices[active+1]-1):'Ab '+fmt(prices[active]))+' Bits pro Cheer';
    $('where').textContent=(active+1)+' / '+Baum.tiers.length;
    $('variants').replaceChildren();
    const length=t.icon==='pink'?3:t.icon==='bauble'?4:0;
    for(let i=0;i<length;i++){
      const b=document.createElement('button');
      b.innerHTML=ornament(t.icon,i);
      b.setAttribute('aria-label','Variante '+(i+1));
      b.setAttribute('aria-pressed',String(color===i));
      b.onclick=()=>showMotif(active,i);
      $('variants').append(b);
    }
    if(!$('motif').open)$('motif').showModal();
  }
  function legend(){
    $('tiers').replaceChildren();
    for(const t of Baum.tiers){
      const b=document.createElement('button');
      b.innerHTML=ornament(t.icon)+'<span>'+t.name+'<small>'+fmt(prices[t.index])+' Bits</small></span>';
      b.onclick=()=>showMotif(t.index);
      $('tiers').append(b);
    }
    if($('motif').open)showMotif(active);
  }
  function select(e){
    $('matches').hidden=true;
    $('query').value='';
    if(!overlay)root.scrollIntoView({block:'nearest'});
    view.select(e.id);
  }
  function search(){
    const q=$('query').value.toLowerCase().trim();
    const box=$('matches');
    box.replaceChildren();box.hidden=!q;
    if(!q)return;
    for(let i=events.length-1;i>=0;i--){
      const e=events[i];
      if(!e.name?.toLowerCase().includes(q))continue;
      const b=document.createElement('button');
      b.textContent=e.name;
      const t=document.createElement('span');
      t.textContent=fmt(e.bits)+' Bits · '+e.time;
      b.append(t);b.onclick=()=>select(e);box.append(b);
    }
    if(!box.childElementCount)box.textContent='Kein sichtbarer Eintrag gefunden.';
  }
  function render(s,people=[]){
    if(current?.epoch!==s.epoch)view.hide();
    events=Array.from(s.layout,Baum.decode);
    for(const [seq,name,bits,time] of people){
      const e=events[seq-1];
      if(e)Object.assign(e,{name,bits,time:formatTime.format(time)+' Uhr'});
    }
    view.update(events,{effects:s.effects,finale:s.finale});
    if(overlay){
      root.style.opacity=(s.visible||preview)?'1':'0';
    }else{
      if(!current||s.prices.join()!==prices.join()){
        prices=s.prices;legend();
      }
      $('total').textContent=fmt(events.length);
      $('total').nextElementSibling.textContent=events.length===1?'Cheer':'Cheers';
      const kinds=new Set(events.map(e=>e.tier.icon)).size;
      $('kinds').textContent=kinds;
      $('kinds').nextElementSibling.textContent=kinds===1?'Motiv':'Motive';
      $('about').textContent=events.length?'Wähle einen Anhänger am Baum. Wenn mehrere am selben Ast hängen, kannst du durch alle Beiträge blättern.':
        'Unser Baum wartet auf den ersten Schmuck. Ab '+fmt(prices[0])+' Bits erscheint für jeden Cheer im Stream ein Anhänger.';
      $('twitch').hidden=!s.channel;
      if(s.channel)$('twitch').href='https://www.twitch.tv/'+encodeURIComponent(s.channel);
      for(const field of ['privacyLink','imprintLink']){
        $(field).hidden=!s[field];
        if(s[field])$(field).href=s[field];
      }
      $('privacy').textContent=s.names?'Für freigegebene Beiträge zeigen wir den Twitch-Anzeigenamen, die Anzahl der Bits und die Zeit der Benachrichtigung in deutscher Ortszeit für maximal 24 Stunden. Anonyme Cheers bleiben anonym.':'Aktuell werden keine persönlichen Cheer-Daten veröffentlicht. Nur die Motive sind sichtbar.';
      document.querySelector('.find').hidden=!s.names;
      if(!s.names)$('query').value='';
      if(!$('matches').hidden)search();
      const last=events.at(-1);
      $('latest').hidden=!last;
      if(last){
        $('lastmotif').innerHTML=ornament(last.tier.icon,last.color);
        $('lastlabel').textContent=last.name||last.tier.name;
        $('latest').onclick=()=>select(last);
      }
    }
    current=s;
  }
  async function get(url,auth=false){
    const res=await fetch(url,{headers:auth&&token?{authorization:'Bearer '+token}:{},
      credentials:preview?'same-origin':'omit',signal:AbortSignal.timeout(7000)});
    if(!res.ok)throw Error('Keine Antwort');
    return res.json();
  }
  async function refresh(){
    if(busy)return;
    clearTimeout(timer);
    busy=true;
    try{
      if(!overlay&&document.hidden)return;
      const s=await get(endpoint,true);
      if(!current||s.version>current.version||(detailsPending&&s.version===current.version)){
        if(!s.names||current?.epoch!==s.epoch||current?.revision!==s.revision)visiblePeople=[];
        if(!overlay && s.names && s.layout){
          const after=!detailsPending&&current?.names&&current.epoch===s.epoch&&current.revision===s.revision?current.layout.length:0;
          try{
            const records=await get('/api/details?'+new URLSearchParams({epoch:s.epoch,revision:s.revision,after}));
            if(s.epoch!==records.epoch||s.revision!==records.revision)throw Error('Stand geändert');
            if(!records.start)visiblePeople=[];
            visiblePeople=visiblePeople.concat(records.people.filter(r=>r[0]<=s.layout.length));
            detailsPending=false;
          }catch{
            // Bei einem Teil-Ausfall bleibt der Baum aktuell. Namen erst nach neuem Abruf zeigen.
            visiblePeople=[];
            detailsPending=true;
          }
        }else detailsPending=false;
        render(s,visiblePeople);
      }
      if(!overlay){
        $('status').textContent=detailsPending?'Lade Namen …':current.live?'Live':current.started?'Pausiert':'Vor dem Stream';
        $('status').classList.toggle('on',current.live);
      }
      failures=0;
    }catch{
      if(current&&visiblePeople.length){
        visiblePeople=[];
        detailsPending=true;
        render(current);
      }
      if(!overlay)$('status').textContent='Verbinde erneut …';
      failures++;
    }finally{
      if(visiblePeople.length){
        const valid=visiblePeople.filter(r=>r[3]>Date.now()-86400000);
        if(valid.length!==visiblePeople.length){
          visiblePeople=valid;
          render(current,valid);
        }
      }
      busy=false;
      const pause=failures?Math.min(30000,1500*2**Math.min(5,failures-1)):privateFeed?1000:overlay?4000:9500+Math.random()*1000;
      timer=setTimeout(refresh,pause);
    }
  }
  if(!overlay){
    $('twitch').hidden=true;
    legend();
    $('query').oninput=search;
    $('query').onfocus=search;
    document.addEventListener('pointerdown',e=>{if(!e.target.closest('.find'))$('matches').hidden=true;});
    $('previous').onclick=()=>showMotif(active-1);
    $('next').onclick=()=>showMotif(active+1);
    $('info').onclick=()=>$('notice').showModal();
    $('share').onclick=async()=>{
      try{
        await navigator.clipboard.writeText(location.origin+'/');
        $('share').querySelector('span').textContent='Kopiert ✓';
        setTimeout(()=>$('share').querySelector('span').textContent='Link kopieren',2200);
      }catch{window.prompt('Link zum Baum',location.origin+'/');}
    };
    $('zoom').onclick=()=>{
      const large=document.body.classList.toggle('enlarged');
      $('zoom').setAttribute('aria-pressed',String(large));
      $('zoom').setAttribute('aria-label',large?'Schließen':'Baum vergrößern');
      $('zoom').textContent=large?'×':'⛶';
      view.hide();
    };
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'){
        $('matches').hidden=true;
        if(document.body.classList.contains('enlarged')&&$('details').hidden)$('zoom').click();
      }
      if($('motif').open&&['ArrowLeft','ArrowRight'].includes(e.key))showMotif(active+(e.key==='ArrowRight'?1:-1));
    });
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  }
  refresh();
})();

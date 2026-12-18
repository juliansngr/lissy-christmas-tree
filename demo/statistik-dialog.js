(() => {
  'use strict';
  const trigger = document.querySelector('.open-stats');
  const dialog = document.createElement('dialog');
  const fmt = n => n.toLocaleString('de-DE');
  const icon = path => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  const chart = icon('M4 20v-6h3v6zM11 20V4h3v16zM18 20V9h3v11z');
  const cup = icon('M6 4h12v5a6 6 0 0 1-12 0zM6 6H2q0 6 5 6m11-6h4q0 6-5 6M12 15v5m-4 0h8');
  trigger.insertAdjacentHTML('afterbegin',chart);
  dialog.id = 'tree-stats';
  dialog.setAttribute('aria-labelledby','stats-title');
  dialog.innerHTML = `
    <div class="st-head">
      <img src="./assets/lissy-monogramm.png" alt="" width="50" height="50">
      <div class="st-heading"><h2 id="stats-title">Baumstatistik</h2><p id="st-totals"></p></div>
      <div class="st-trim" aria-hidden="true">${['snow','star','bauble'].map(k=>'<span>'+ornament(k,2)+'</span>').join('')}</div>
      <button class="st-round" aria-label="Statistik schließen" autofocus>${icon('M6 6l12 12M6 18L18 6')}</button>
    </div>
    <div class="st-tools">
      <div role="tablist" aria-label="Baumstatistik">
        <button role="tab" id="st-type" aria-controls="st-types">${chart}Anhängerlis</button>
        <button role="tab" id="st-cheer" aria-controls="st-people">${cup}Top-Schmücker</button>
      </div>
      <label class="st-search">${icon('M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0')}
        <input type="search" aria-label="Namen suchen" placeholder="Namen suchen" maxlength="32" autocomplete="off">
      </label>
    </div>
    <div role="tabpanel" id="st-types" aria-labelledby="st-type">
      <div class="st-scroll" tabindex="0">
        <table aria-label="Anzahl je Anhänger">
          <thead><tr><th scope="col">Anhänger</th><th scope="col">Anteil</th><th scope="col" aria-sort="descending">Anzahl</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>
    </div>
    <div role="tabpanel" id="st-people" aria-labelledby="st-cheer">
      <div class="st-scroll" tabindex="0">
        <table aria-label="Top-Schmücker">
          <thead><tr><th scope="col">Platz</th><th scope="col">Name</th>
            <th scope="col" aria-sort="descending"><button>Bits</button></th>
            <th scope="col"><button>Anzahl</button></th><th scope="col">Anhänger</th></tr></thead>
          <tbody></tbody>
        </table>
        <p id="st-empty"></p>
      </div>
      <div id="st-pages" hidden>
        <button class="st-round" aria-label="Vorige Seite">${icon('M15 5l-7 7 7 7')}</button>
        <span aria-live="polite"></span>
        <button class="st-round" aria-label="Nächste Seite">${icon('M9 5l7 7-7 7')}</button>
      </div>
    </div>
    <div id="st-tip" role="tooltip" hidden></div>`;
  document.body.append(dialog);

  const $ = selector => dialog.querySelector(selector);
  const tabs = [...dialog.querySelectorAll('[role=tab]')];
  const panels = [...dialog.querySelectorAll('[role=tabpanel]')];
  const sorters = [...dialog.querySelectorAll('th button')];
  const [prev,next] = dialog.querySelectorAll('#st-pages button');
  const search = $('input');
  const tip = $('#st-tip');
  const size = 15;
  let events = [], options, stats, page = 0, byCount = false, active = 0;

  function showTip(item) {
    if(!item){tip.hidden=true;return;}
    tip.textContent=item.getAttribute('aria-label');
    tip.hidden=false;
    const rect=item.getBoundingClientRect(), box=dialog.getBoundingClientRect();
    const x=rect.x-box.x+(rect.width-tip.offsetWidth)/2;
    tip.style.left=Math.max(8,Math.min(x,box.width-tip.offsetWidth-10))+'px';
    tip.style.top=(rect.y-box.y-tip.offsetHeight-7)+'px';
  }

  function userRow({name,items,bits},rank) {
    const row = document.createElement('tr');
    row.innerHTML = '<td><span>'+fmt(rank)+'</span></td><th scope="row"></th><td>'+fmt(bits)+'</td><td>'+fmt(items.length)+'</td><td><div class="st-items"></div></td>';
    row.querySelector('th').textContent = name;
    if(rank<=3)row.dataset.rank=rank;
    const list=row.querySelector('.st-items');
    for(const group of BaumStatistik.groupItems(items)){
      const item=document.createElement('button');
      item.setAttribute('aria-label',fmt(group.count)+' × '+group.tier.name+' · '+fmt(group.bits)+' Bits');
      item.innerHTML=ornament(group.tier.icon,group.color)+(group.count>1?'<span>×'+fmt(group.count)+'</span>':'');
      list.append(item);
    }
    return row;
  }

  function renderUsers(reset=false) {
    tip.hidden=true;
    const query=search.value.trim().normalize('NFC').toLowerCase();
    const sorted=byCount ? stats.users.toSorted((a,b)=>b.items.length-a.items.length) : stats.users;
    const matches=sorted.map((user,index)=>({user,rank:index+1}))
      .filter(({user})=>user.name.normalize('NFC').toLowerCase().includes(query));
    const pages=Math.max(1,Math.ceil(matches.length/size));
    page=Math.min(page,pages-1);
    const start=page*size;
    const scroll=$('#st-people .st-scroll');
    const top=scroll.scrollTop;
    $('#st-people tbody').replaceChildren(...matches.slice(start,start+size).map(m=>userRow(m.user,m.rank)));
    sorters.forEach((button,i)=>{
      if(i===Number(byCount))button.parentElement.setAttribute('aria-sort','descending');
      else button.parentElement.removeAttribute('aria-sort');
    });
    $('#st-empty').hidden=matches.length>0;
    $('#st-empty').textContent=!options?'Baum wird geladen …':!options.names?'Die Namen sind gerade ausgeblendet.':
      options.detailsPending?'Namen werden erneut abgerufen …':query?'Kein Name gefunden.':
      stats.total?'Zurzeit sind keine Namen sichtbar.':'Noch keine Anhänger am Baum.';
    $('#st-pages').hidden=pages===1;
    $('#st-pages span').textContent=fmt(page+1)+' / '+fmt(pages);
    prev.disabled=page===0;
    next.disabled=page===pages-1;
    scroll.scrollTop=reset?0:top;
  }

  function renderTypes(){
    const scroll=$('#st-types .st-scroll');
    const top=scroll.scrollTop;
    $('#st-types tbody').replaceChildren(...stats.types.toSorted((a,b)=>b.count-a.count).map(({tier,count})=>{
      const row=document.createElement('tr');
      const ratio=stats.total?count/stats.total:0;
      const percent=ratio>0 && ratio<.001?'< 0,1':(ratio*100).toLocaleString('de-DE',{maximumFractionDigits:1});
      row.innerHTML='<th scope="row"><div>'+ornament(tier.icon)+tier.name+'</div></th>'+
        '<td><div><span class="st-track"><i></i></span><span></span></div></td><td>'+fmt(count)+'</td>';
      row.querySelector('i').style.width=ratio*100+'%';
      row.querySelector('.st-track+span').textContent=percent+' %';
      return row;
    }));
    scroll.scrollTop=top;
  }

  function refresh(){
    const data=options?.simulation?events.map(e=>({...e,tier:Baum.tierFor(e.bits),name:e.name==='Anonym'?null:e.name})):events;
    stats=BaumStatistik.summarize(data,Baum.tiers);
    const totals=$('#st-totals');
    totals.textContent=options?.simulation?'Probe · ':'';
    for(const part of BaumStatistik.description(stats).split(/(\d[\d.]*)/)){
      if(/^\d/.test(part)){
        const number=document.createElement('strong');
        number.textContent=part;
        totals.append(number);
      }else totals.append(part);
    }
    search.disabled=!stats.users.length;
    renderUsers();
    renderTypes();
  }

  function select(index){
    active=index;
    tip.hidden=true;
    tabs.forEach((tab,i)=>{
      tab.setAttribute('aria-selected',String(index===i));
      tab.tabIndex=index===i?0:-1;
      panels[i].hidden=index!==i;
    });
    $('.st-search').hidden=$('#st-people').hidden;
    $('#st-totals').hidden=$('#st-types').hidden;
  }
  function open(){
    if(dialog.open)return;
    select(0);
    refresh();
    dialog.showModal();
  }
  function update(input,opts){
    const first=!options;
    if(!opts.names || opts.epoch!==options?.epoch){search.value='';page=0;}
    events=input;
    options=opts;
    if(dialog.open)refresh();
    else if(first&&!opts.simulation&&location.hash==='#statistik')open();
  }

  trigger.onclick=open;
  $('.st-head button').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    const rect=dialog.getBoundingClientRect();
    if(e.target===dialog && (e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))dialog.close();
    showTip(e.target.closest('.st-items button'));
  };
  dialog.onclose=()=>{
    stats=null;
    search.value='';
    page=0;
    byCount=false;
    $('#st-people tbody').replaceChildren();
    for(const panel of panels)panel.querySelector('.st-scroll').scrollTop=0;
  };
  tabs.forEach((tab,i)=>tab.onclick=()=>select(i));
  $('[role=tablist]').onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    select(e.key==='Home'?0:e.key==='End'?1:1-active);
    tabs[active].focus();
  };
  sorters.forEach((button,i)=>button.onclick=()=>{byCount=!!i;page=0;renderUsers(true);});
  search.oninput=()=>{page=0;renderUsers(true);};
  prev.onclick=()=>{page--;renderUsers(true);};
  next.onclick=()=>{page++;renderUsers(true);};
  const list=$('#st-people .st-scroll');
  list.addEventListener('pointerover',e=>showTip(e.target.closest('.st-items button')));
  list.addEventListener('focusin',e=>showTip(e.target.closest('.st-items button')));
  list.onpointerleave=list.onfocusout=list.onscroll=()=>{tip.hidden=true;};
  window.BaumDialog={update,open};
})();

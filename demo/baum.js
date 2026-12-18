(function () {
  'use strict';
  const {slots, place} = window.Baum;
  const number = n => n.toLocaleString('de-DE');
  const label = e => [e.tier.name, e.bits ? number(e.bits)+' Bits' : '', e.time].filter(Boolean).join(' · ');
  const coords = ([x,y]) => 'left:'+x/10.24+'%;top:'+(y+160)/16.96+'%';
  const tierLights = [1,12,30,65,125,180,270,360,540,750,1000,1500,2000];

  // Sichtbare Vorderseiten und Lichter bleiben begrenzt, auch bei Tausenden Cheers.
  function illuminations(level) {
    if (!level) return '';
    const html = [], wires = [];
    const rows = [[237,78],[420,164],[601,236],[775,304],[946,356],[1119,408],[1262,444]];
    rows.forEach(([y0, span], row)=>{
      const lean = row%2 ? 25 : -25;
      const n = Math.round(span/22)+4;
      function point(t){
        return [512+span*t, y0+lean*t+(44+row*6)*(1-t*t)];
      }
      if (level>=row+2){
        const path = 'M'+point(-1)+' Q512,'+(y0+2*(44+row*6))+' '+point(1);
        wires.push('<path d="'+path+'" stroke="#daa951" stroke-width="3"/>');
        if (level>=9) wires.push('<path d="'+path+'" stroke="#fff4b7" stroke-width="8" stroke-dasharray="1 17" stroke-linecap="round"/>');
      }
      for(let i=0;i<=n;i++){
        const phase = i+row*3;
        if (phase%6>=level) continue;
        const pos=point(2*i/n-1);
        html.push('<i class="ft-bulb" style="'+coords(pos)+';animation-delay:-'+phase*.36+'s"></i>');
      }
    });
    if (level>=7) {
      // Weitere Meilensteine lassen kleine Sterne bis an die äußeren Spitzen wandern.
      for(let i=0;i<(level-6)*7;i++){
        const y=275+(i*157)%1070;
        const x=512+Math.min(473,y*.38)*(i%2 ? 1 : -1)*(.7+i%7*.054);
        html.push('<i class="ft-glint" style="'+coords([x,y])+';animation-delay:-'+i*.73+'s"></i>');
      }
    }
    return '<svg class="ft-wire" viewBox="0 0 1024 1696" fill="none" aria-hidden="true"><g transform="translate(0 160)">'+wires.join('')+'</g></svg>'+html.join('');
  }

  function mount(root, {interactive=true}={}) {
    const lights=root.querySelector('#lights'), items=root.querySelector('#items');
    const tip=root.querySelector('#details');
    const nodes=new Map();
    const controller=new AbortController();
    const {signal}=controller;
    let lookup=new Map(), stacks=new Map(), current=null, previous=null, finaleId;
    let lightLevel, timer;
    root.classList.add('fam-tree');
    if (!tip) interactive=false;
    const nodeFor = entry => nodes.get(entry.slot);
    function hide(){
      if (current) nodeFor(current)?.setAttribute('aria-expanded','false');
      current=null;
      if (tip) tip.hidden=true;
    }

    function position(){
      if (!current) return;
      const target = nodeFor(current).getBoundingClientRect();
      const bounds=root.getBoundingClientRect();
      const x=target.left+target.width/2-tip.offsetWidth/2;
      const top=target.top-tip.offsetHeight-9;
      tip.style.left = Math.max(8,Math.min(x,document.documentElement.clientWidth-tip.offsetWidth-8))-bounds.left+'px';
      tip.style.top = (top < Math.max(8,bounds.top-50) ? target.bottom+9 : top)-bounds.top+'px';
    }

    function show(slot,index,lock,restoreFocus){
      const history=stacks.get(slot);
      const event=history?.[index];
      if (!interactive || !event) return;
      if (current) nodeFor(current)?.setAttribute('aria-expanded','false');
      current={slot,index,lock,id:event.id};
      nodeFor(current).setAttribute('aria-expanded','true');
      tip.classList.toggle('ft-peek',!lock);
      tip.innerHTML='<div class="ft-info"><div class="ft-portrait">'+ornament(event.tier.icon,event.color)+'</div><div><h3></h3><p></p><small></small></div></div>';
      tip.querySelector('h3').textContent=event.name||'Anonym';
      tip.querySelector('p').textContent=event.tier.name;
      tip.querySelector('small').textContent=[event.bits ? number(event.bits)+' Bits' : '',event.time].filter(Boolean).join(' · ');
      if (lock) {
        tip.insertAdjacentHTML('beforeend','<button type="button" class="close" aria-label="Schließen">×</button>');
        tip.querySelector('.close').onclick=hide;
      }
      if (history.length>1) {
        if (!lock) {
          const hint=document.createElement('span');
          hint.className='ft-hint';
          hint.textContent='Verlauf öffnen · '+number(history.length)+' Beiträge';
          tip.append(hint);
        } else {
          tip.insertAdjacentHTML('beforeend','<div class="history"><button type="button" aria-label="Älterer Beitrag">←</button><span aria-live="polite"></span><button type="button" aria-label="Neuerer Beitrag">→</button></div>');
          tip.querySelector('.history span').textContent=number(index+1)+' von '+number(history.length);
          const controls=tip.querySelectorAll('.history button');
          controls.forEach((b,i)=>{
            const next=index+(i ? 1 : -1);
            b.disabled=next<0||next>=history.length;
            b.onclick=()=>show(slot,next,true,i);
          });
          if (restoreFocus!=null) controls[controls[restoreFocus].disabled?1-restoreFocus:restoreFocus].focus({preventScroll:true});
        }
      }
      tip.hidden=false;
      position();
    }

    function select(id){
      const match=lookup.get(id);
      if (!match||!interactive) return false;
      show(match.slot,match.index,true);
      const rect=tip.getBoundingClientRect();
      if (rect.top<0||rect.bottom>window.innerHeight) root.scrollIntoView({block:'center'});
      return true;
    }

    function create(slot,xy){
      const item=document.createElement(interactive?'button':'div');
      item.id='slot-'+slot;
      item.style.cssText=coords(xy);
      if (interactive) {
        item.type='button';
        item.setAttribute('aria-expanded','false');
        const index=e=>Number(e.target.closest('[data-index]')?.dataset.index??(slot==='top'?0:stacks.get(slot).length-1));
        item.onpointerover=e=>{
          if (!current?.lock && e.pointerType==='mouse') show(slot,index(e),false);
        };
        item.onpointerleave=()=>{if (!current?.lock) hide();};
        item.onfocus=e=>{if (!current?.lock && item.matches(':focus-visible')) show(slot,index(e),false);};
        item.onblur=()=>{if (!current?.lock) hide();};
        item.onclick=e=>{
          if (current?.lock && current.slot===slot && current.index===index(e)) hide();
          else show(slot,index(e),true);
        };
      }
      nodes.set(slot,item);
      items.append(item);
      return item;
    }

    function paintStack(history,slot){
      const isTop=slot==='top';
      // Das Medaillon sitzt direkt auf den Nadeln des obersten Triebs.
      const node=nodes.get(slot)??create(slot,isTop?[512,-29]:slots[slot]);
      const event=isTop?history[0]:history.at(-1);
      const index=isTop ? 0 : history.length-1;
      const visible=isTop ? [event] : history.slice(-3).reverse();
      const stamp=visible.map(e=>e.tier.icon+'/'+e.color).join(',')+'#'+history.length;
      if (node.dataset.stamp!==stamp) {
        node.className='item ft-stack '+event.tier.icon;
        node.dataset.stamp=stamp;
        node.dataset.layers=visible.length;
        node.innerHTML=visible.map((e,i)=>
          '<span class="ft-piece ft-depth-'+i+' ft-'+e.tier.icon+'" data-index="'+(index-i)+'">'+ornament(e.tier.icon,e.color)+'</span>'
        ).reverse().join('');
      }
      if (interactive) node.setAttribute('aria-label',(event.name||'Anonym')+' · '+label(event)+' · '+number(history.length)+' '+(history.length===1?'Beitrag':'Beiträge'));
    }

    function update(events,{effects=true,finale=0}={}) {
      const state=place(events);
      const before=current && stacks.get(current.slot)?.[current.index];
      const oldLength=current&&stacks.get(current.slot)?.length;
      const next=new Map(state.branches.entries());
      if (state.crown.length) next.set('top',state.crown);
      for(const [slot,node] of nodes) {
        if (!next.has(slot)){node.remove();nodes.delete(slot);}
      }
      stacks=next;
      lookup=new Map();
      for(const [slot,history] of stacks){
        if (interactive) history.forEach((e,index)=>lookup.set(e.id,{slot,index}));
        paintStack(history,slot);
      }
      // Stufenlos verkleinern, damit die geschmückte Fläche beim Füllen weiter wächst.
      const density=Math.max(1,state.branches.length/64);
      root.style.setProperty('--ft-size',Math.max(5.45,7.65/Math.pow(density,.34)).toFixed(3)+'%');
      root.classList.toggle('ft-quiet',!effects);
      const level=tierLights.filter(n=>state.count>=n).length;
      if (lightLevel!==level){
        lights.innerHTML=illuminations(level);
        lightLevel=level;
      }

      if (current) {
        const match=lookup.get(current.id);
        const history=match && stacks.get(match.slot);
        const now=history?.[match.index];
        if (!match) hide();
        else if (history.length!==oldLength || match.slot!==current.slot || match.index!==current.index ||
          label(now)!==label(before) || now.name!==before.name || now.color!==before.color) {
          const buttons=Array.from(tip.querySelectorAll('.history button'));
          const focused=buttons.indexOf(document.activeElement);
          show(match.slot,match.index,current.lock,focused>=0?focused:undefined);
        }
      }
      if (previous!==null && effects){
        if (state.count>previous) {
          const diff=state.count-previous;
          // Kurze einzelne Impulse statt einer Warteschlange pro Cheer.
          const recent=[...stacks].filter(([,h])=>h.at(-1).seq>previous)
            .sort((a,b)=>b[1].at(-1).seq-a[1].at(-1).seq);
          for(const [slot] of recent.filter(([slot],i)=>slot==='top'||i<5)){
            const node=nodes.get(slot);
            node.classList.remove('ft-new');
            void node.offsetWidth;
            node.classList.add('ft-new');
          }
          if (diff>5) lights.classList.add('ft-burst');
        }
        if (finale && finale!==finaleId){
          root.classList.remove('ft-finale');
          void root.offsetWidth;
          root.classList.add('ft-finale');
        }
        if (state.count>previous || finale!==finaleId){
          clearTimeout(timer);
          timer=setTimeout(()=>{
            root.classList.remove('ft-finale');
            lights.classList.remove('ft-burst');
            for(const node of nodes.values()) node.classList.remove('ft-new');
          },4500);
        }
      }
      previous=state.count;
      finaleId=finale;
      return state;
    }

    if (interactive) {
      document.addEventListener('keydown',e=>{if (e.key==='Escape') hide();},{signal});
      document.addEventListener('pointerdown',e=>{
        if (!tip.contains(e.target) && !items.contains(e.target)) hide();
      },{signal});
      window.addEventListener('resize',position,{signal});
    }
    root.addEventListener('animationend',e=>{
      if (e.animationName==='ft-arrive'||e.animationName==='ft-crown') e.target.closest('.ft-stack')?.classList.remove('ft-new');
      if (e.animationName==='ft-wave') lights.classList.remove('ft-burst');
    },{signal});
    return {update,select,hide,destroy(){controller.abort();clearTimeout(timer);hide();items.replaceChildren();lights.replaceChildren();}};
  }
  window.FamTree={mount};
})();

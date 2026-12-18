(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const overlay = document.documentElement.classList.contains('overlay');
  const params = new URLSearchParams(location.hash.slice(1));
  const minutes = $('minute'), volume = $('volume');
  const tree = FamTree.mount(document.querySelector('.tree'),{interactive:!overlay});
  const obs = $('obs')?.getAttribute('href');
  const {examples, tiers, duration} = window.Baum;
  const number = n => n.toLocaleString('de-DE');
  const clock = min => [Math.floor(min / 60), min % 60].map(n=>String(n).padStart(2,'0')).join(':');
  const recordTime = e => clock(14*60 + Math.floor(e.sec/60)) + ' Uhr';
  let minute = overlay ? Math.min(480,Math.max(0,Number(params.get('t') ?? 360) || 0)) : +minutes.value;
  let amount = overlay ? Number(params.get('n') ?? 500) : +volume.value;
  if (![0,100,500,2000].includes(amount)) amount = 500;
  let data = examples(amount);
  const tests = [];
  if (overlay) {
    for (const str of params.getAll('e').slice(0,5000)) {
      const [bits,sec] = str.split(',').map(Number);
      if (tiers.some(t=>t.bits===bits) && Number.isInteger(sec)) addTest(bits,sec);
    }
  }
  function addTest(bits,sec) {
    tests.push({id:'t'+tests.length, bits, sec, name:'Test-Cheer', color:tests.length%4});
  }
  let events = [];
  function render(testId) {
    events = data.concat(tests).filter(e=>e.sec<=minute*60)
      .sort((a,b)=>a.sec-b.sec).map(e=>({...e,time:recordTime(e)}));
    const state=tree.update(events);
    if (overlay) return;

    $('clock').textContent = clock(minute)+' h';
    minutes.setAttribute('aria-valuetext',clock(minute)+' Stunden');
    $('total').textContent = number(state.count);
    $('total').nextElementSibling.textContent = state.count===1?'Cheer':'Cheers';
    $('visible').textContent = number(state.branches.reduce((count,b)=>count+Math.min(3,b.length),state.crown.length ? 1 : 0));
    window.BaumDialog?.update(events,{names:true,simulation:true});
    const hash = new URLSearchParams({t:minute,n:amount});
    tests.forEach(e=>hash.append('e',e.bits+','+e.sec));
    $('obs').href = obs+'#'+hash;
    search();
    if (testId) tree.select(testId);
  }
  function search() {
    const searchText = $('query').value.trim().toLowerCase();
    const list=$('matches');
    list.hidden=!searchText;
    list.replaceChildren();
    if (!searchText) return;
    const found=events.filter(e=>e.name.toLowerCase().includes(searchText)).reverse();
    if (!found.length) list.textContent='Kein Treffer zu dieser Streamzeit.';
    for (const e of found) {
      const hit=document.createElement('button');
      hit.textContent=e.name;
      const note=document.createElement('span');
      note.textContent=number(e.bits)+' Bits · '+recordTime(e).slice(0,5);
      hit.append(note);
      hit.onclick=()=>{
        list.hidden=true;
        $('query').value='';
        tree.select(e.id);
      };
      list.append(hit);
    }
  }
  if (!overlay) {
    for (const t of tiers) {
      const b=ornamentButton(t,t.bits);
      b.onclick=()=>{
        addTest(t.bits,Math.min(duration-1,minute*60));
        render(tests.at(-1).id);
      };
      $('tiers').append(b);
    }
    minutes.oninput=()=>{minute=+minutes.value;render();};
    volume.onchange=()=>{amount=+volume.value;data=examples(amount);render();};
    $('empty').onclick=()=>{
      minute=amount=0;
      minutes.value=volume.value='0';
      tests.length=0;
      data=[];
      $('query').value='';
      render();
    };
    $('query').oninput=search;
    $('query').onfocus=search;
    document.addEventListener('keydown',e=>{if(e.key==='Escape') $('matches').hidden=true;});
    document.addEventListener('pointerdown',e=>{
      if(!e.target.closest('.find')) $('matches').hidden=true;
    });
  }
  render();
  if(!overlay && params.has('statistik'))window.BaumDialog?.open();
})();

// SVG-Symbole mit identischer Lichtquelle für Baum und Legende.
(function () {
  'use strict';
  const gradients = [
    ['red','#ffb19a','#fb3846','#a30929','#520920'],
    ['teal','#baffff','#19d7d4','#007a8d','#053957'],
    ['honey','#fffbd4','#ffcb59','#d47517','#72300f'],
    ['pink','#ffe3fc','#f58ece','#b53681','#541744'],
    ['royal','#eefaff','#5085e5','#283a9a','#0d163d'],
    ['pearl','#ffffff','#fffbee','#b6ddf7','#5893c6']
  ];
  const svg = (id, body) => '<symbol id="o-'+id+'" viewBox="0 0 100 100">'+body+'</symbol>';
  const metal = '<path d="M50 0v7m0 1a6 6 0 1 1-.1 0" fill="none" stroke="#ffe0a2" stroke-width="2.5"/><rect x="39" y="16" width="22" height="13" rx="3" fill="url(#gold)" stroke="#ffda80" stroke-width="1"/>';
  const ball = color => metal+'<circle cx="50" cy="58" r="36" fill="url(#'+color+')" stroke="#ffda9a" stroke-width="1.5"/>';
  const shine = '<ellipse cx="35" cy="38" rx="10" ry="5" transform="rotate(-36 35 38)" fill="white" opacity=".8"/><circle cx="48" cy="32" r="3" fill="white"/><path d="M24 70 Q40 97 71 78" stroke="white" stroke-width="3" opacity=".45" fill="none"/>';
  function star() {
    const pts = Array.from({length:10},(_,i) => {
      const r = i%2 ? 22 : 48;
      const a = i*Math.PI/5;
      return [50+r*Math.sin(a),53-r*Math.cos(a)];
    });
    return '<path d="M'+pts.join('L')+'Z" stroke-linejoin="round" fill="url(#gold)" stroke="#ffedaa" stroke-width="4"/>' +
      pts.map((p,i) => '<path d="M50 53L'+p+'L'+pts[(i+1)%10]+'Z" fill="'+['#ffdc63','#be640e','#ffbd27','#ab5411','#fa9b16','#ffd344','#b36a12','#fff2ab','#ffb72a','#fff6b0'][i]+'"/>').join('')+
      '<circle cx="50" cy="52" r="6" fill="#ffffda"/>';
  }
  const arms = Array.from({length:6},(_,i)=>'<path transform="rotate('+i*60+' 50 50)" d="M50 50V7M36 17L50 30L64 17"/>').join('');
  const stick = 'M26 42V31a24 24 0 0 1 48 0V89';
  // Die drei verbleibenden Y2K-Motive teilen sich das Originalbild. Ausschnitt, Größe,
  // Fassung und Reflex sitzen für jede Silhouette an einer eigenen Position.
  const charms = [
    // ID, Bildausschnitt, Farbkanäle, Oberkante, Größe, Fassung, Glanzpunkt
    ['heart',20,445,390,[1,-.60,-.28],5,100,26,22,34], // Rubin
    ['bolt',854,432,390,[1,.08,-1],11,90,20,45,30], // Bernstein
    ['music',11,851,382,[1,-.15,.42],9,97,24,42,33], // Rosé
  ];
  function clasp(y) {
    return '<circle cx="50" cy="7.5" r="5.6" fill="none" stroke="#743e13" stroke-width="3.6"/>'+
      '<circle cx="50" cy="7.5" r="5.6" fill="none" stroke="url(#gold)" stroke-width="2.9"/>'+
      '<path d="M46 11H54L58 '+(y-2)+'Q50 '+(y+2)+' 42 '+(y-2)+'Z" fill="url(#gold)" stroke="#874919" stroke-width=".7"/>'+
      '<path d="M46 12H54M43 '+(y-3)+'Q50 '+(y-1)+' 57 '+(y-3)+'" stroke="#fff1b1" stroke-width="1.5" stroke-linecap="round" fill="none"/>';
  }
  function charm([id,x,y,w,rgb,top,size,cap,sx,sy]) {
    // Weiß bleibt Weiß. Die Farbmatrix erhält die ursprünglichen Glanzlichter,
    // Schatten und Alpha-Kanten des lackierten Motivs.
    const matrix=rgb.map(k=>[k,.8-k,.2,0,0].join(' ')).join(' ')+' 0 0 0 1 0';
    const filter='<filter id="enamel-'+id+'" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">'+
      '<feColorMatrix type="matrix" values="'+matrix+'"/></filter>';
    return filter+svg(id,
      '<g filter="url(#enamel-'+id+')"><svg x="'+(100-size)/2+'" y="'+top+'" width="'+size+'" height="'+size+'" overflow="hidden" viewBox="'+
      [x,y,w,w].join(' ')+'"><use href="#fam-charms"/></svg></g>'+clasp(cap)+
      '<path transform="translate('+sx+' '+sy+')" fill="#fffef0" d="M0 -7Q.8 -.8 6 0Q.8 .8 0 7Q-.8 .8 -6 0Q-.8 -.8 0 -7"/>');
  }
  function chain(left,y1,right,y2) {
    const d='M'+left+' '+y1+'L50 15L'+right+' '+y2;
    return '<path d="'+d+'" stroke="#8e500a" stroke-width="3.2" fill="none"/>'+
      '<path d="'+d+'" stroke="url(#gold)" stroke-width="2.6" fill="none"/>'+
      '<path d="'+d+'" stroke="#fff8d5" stroke-dasharray="1 3" stroke-width="1.4" fill="none"/>'+clasp(19);
  }
  const pictures =
    '<image id="fam-charms" href="./assets/charms.png" width="1254" height="1254"/>'+
    charms.map(charm).join('')+
    // Zwei Kettchen laufen vom Mittelring zu den äußeren Buchstaben.
    svg('pfeffi',chain(13,40,87,40)+'<image href="./assets/pfeffi.png" y="7" width="100" height="100"/>')+
    svg('samma',chain(16,45,82,47)+'<image href="./assets/samma.png" x="13" y="20" width="74" height="74" transform="rotate(-36 50 57)"/>')+
    '<clipPath id="flirt-photo"><circle cx="50" cy="57" r="36"/></clipPath>'+
    svg('flirt',clasp(22)+
      '<circle cx="50" cy="57" r="42" fill="url(#gold)" stroke="#62360a"/>'+
      '<circle cx="50" cy="57" r="38" fill="#6c2c06" stroke="#fff4ba" stroke-width="1.4"/>'+
      '<image href="./assets/flirt.png" clip-path="url(#flirt-photo)" x="14" y="21" width="72" height="72"/>'+
      '<path d="M22 48 Q25 29 47 26" fill="none" stroke="#fff" stroke-opacity=".46" stroke-linecap="round" stroke-width="3"/>'+
      '<path d="M73 24L75 31L82 33L75 35L73 42L71 35L64 33L71 31Z" fill="#fff5c8"/>')+
    svg('heartz',clasp(19)+'<path d="M50 17V34" stroke="#ffc854" stroke-width="3"/>')+
    svg('badge','<image href="./assets/badge.png" x="9" y="16" width="82" height="82"/>'+
      '<circle cx="50" cy="57" r="35.5" fill="none" stroke="url(#gold)" stroke-width="2"/>'+clasp(20))+
    svg('top','<image href="./assets/lissy-gold.png" width="100" height="100"/>')+
    svg('beer','<image href="./assets/bier.png" width="100" height="100"/>')+
    svg('emote','<image href="./assets/emote.png" width="100" height="100"/>')+
    svg('dog','<image href="./assets/elfenbein.png" width="100" height="100"/>'+
      '<image href="./assets/hund.svg" x="22" y="23" width="56" height="64"/>')+
    svg('lissy','<g stroke="url(#gold)" stroke-width="2.5" fill="none">'+
      '<circle cx="50" cy="16" r="6"/><path d="M12 47L50 21L88 47"/></g>'+
      '<image href="./assets/lissy.png" y="37" width="100" height="36"/>');
  const defs = '<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>'+
    gradients.map(([c,a,b,d,e])=>'<radialGradient id="'+c+'" cx=".32" cy=".21" r=".80"><stop stop-color="'+a+'"/><stop offset=".37" stop-color="'+b+'"/><stop offset=".84" stop-color="'+d+'"/><stop offset=".97" stop-color="'+e+'"/><stop offset="1" stop-color="'+b+'"/></radialGradient>').join('')+
    '<linearGradient id="gold"><stop stop-color="#ab510c"/><stop offset=".2" stop-color="#f8a925"/><stop offset=".4" stop-color="#fffab4"/><stop offset=".7" stop-color="#ffc74c"/><stop offset="1" stop-color="#a94810"/></linearGradient>'+
    svg('snow','<g stroke="#92e5ff" fill="none" stroke-width="10" stroke-linecap="round">'+arms+'</g><g stroke="white" stroke-width="5" stroke-linecap="round" fill="none">'+arms+'</g><circle cx="50" cy="50" r="9" fill="#fff"/>')+
    gradients.slice(0,4).map(([color], i)=>svg('bauble'+i, ball(color)+shine)).join('')+
    svg('star',star())+pictures+
    svg('cane','<g transform="translate(7 3) rotate(28 50 50) scale(.90)" stroke-linecap="round" fill="none"><path d="'+stick+'" stroke="#952632" stroke-width="23"/><path d="'+stick+'" stroke="#fff9e4" stroke-width="19"/><path d="'+stick+'" stroke="#ed203b" stroke-width="19" stroke-linecap="butt" stroke-dasharray="11 10"/><path d="'+stick+'" stroke="white" transform="translate(-4 -2)" opacity=".55" stroke-width="4"/></g>')+
    svg('royal',ball('royal')+'<path d="M15 51Q50 68 85 51M15 63Q50 80 85 63M49 24Q22 53 49 93M51 24Q78 53 51 93" fill="none" stroke="#ffda7c" stroke-width="3"/><path d="M50 41L56 54L68 60L56 66L50 80L44 66L32 60L44 54Z" fill="#ffed9c"/>'+shine)+
    svg('snowman','<circle cx="51" cy="68" r="30" fill="url(#pearl)"/><circle cx="51" cy="35" r="22" fill="url(#pearl)"/><path d="M33 51Q49 59 69 51L66 82" fill="none" stroke="#f73b38" stroke-width="10" stroke-linecap="round"/><path d="M24 24H78M39 21V7H62V21" stroke="#202945" stroke-width="10" stroke-linecap="round"/><path d="M33 15H67" stroke="#f34038" stroke-width="6"/><circle cx="42" cy="34" r="3.3"/><circle cx="58" cy="34" r="3.3"/><path d="M47 36L29 43L51 44Z" fill="#ff8021"/><circle cx="48" cy="70" r="4"/><circle cx="48" cy="85" r="4"/>')+
    svg('bell','<circle cx="50" cy="82" r="13" fill="#ff9f20"/><path d="M9 77C36 53 11 22 50 20C89 22 64 53 91 77Q50 88 9 77Z" fill="url(#gold)" stroke="#ffe39e" stroke-width="3"/><path d="M15 68Q50 76 85 68" fill="none" stroke="#ad501a" stroke-width="4"/><path d="M50 19Q9 -12 23 25Q28 40 50 19Q91 -12 77 25Q72 40 50 19" fill="#f43136" stroke="#ee4634" stroke-width="3"/><circle cx="50" cy="19" r="7" fill="#ffcf40"/>')+
    svg('kacke','<image href="./assets/kacke.png" x="7" y="13" width="86" height="86"/>'+clasp(22)+
      '<path fill="url(#gold)" stroke="#fff4b7" stroke-width=".7" d="M17 29Q18 37 25 38Q18 39 17 47Q16 39 9 38Q16 37 17 29ZM86 19Q87 30 96 31Q87 32 86 43Q85 32 76 31Q85 30 86 19Z"/>'+
      '<circle cx="76" cy="21" r="2" fill="#ffef97"/>')+
    '</defs></svg>';
  document.body.insertAdjacentHTML('afterbegin',defs);
  window.ornament = (icon, color=0) => {
    if(!/^[a-z]+$/.test(icon)) return '';
    const variant = Number(color) & 3;
    const key = icon==='bauble' ? icon+variant : icon;
    // Die animierte Bilddatei bleibt außerhalb des Symbols, damit auch OBS alle Frames zeichnet.
    const extra=icon==='heartz'?
      '<image class="heartz-motion" href="./assets/heartz.gif" x="7" y="14" width="86" height="86"/>'+
      '<image class="heartz-still" href="./assets/heartz-still.webp" x="7" y="14" width="86" height="86"/>':'';
    return '<svg class="ornament" aria-hidden="true" viewBox="0 0 100 100"><use href="#o-'+key+'"/>'+extra+'</svg>';
  };
  // Gleiche Auszeichnung in der Live-Ansicht und bei den Test-Cheers.
  window.ornamentButton = (tier, bits) => {
    const b = document.createElement('button');
    const price = bits.toLocaleString('de-DE')+' Bits';
    const art = window.ornament(tier.icon);
    if (tier.icon==='top') {
      b.className='tree-topper';
      b.innerHTML='<span class="topper-art">'+art+'</span>'+
        '<span class="topper-info"><strong>'+tier.name+'</strong><small>Ab '+price+'</small>'+
        '<span class="topper-note">Dein L kommt als riesige Spitze ganz oben auf den Baum.</span></span>';
    } else {
      b.innerHTML=art+'<span>'+tier.name+'<small>'+price+'</small></span>';
    }
    return b;
  };
})();

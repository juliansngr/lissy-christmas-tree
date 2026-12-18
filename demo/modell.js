(function () {
  'use strict';
  // Die Reihenfolge ist auch das stabile Speicherformat. Preise sind separat einstellbar.
  const tiers = [
    [50,'Schneeflocke','snow'],[100,'Glaskugel','bauble'],[150,'Herz','heart'],
    [200,'Musiknote','music'],[250,'Goldstern','star'],[300,'Samma','samma'],
    [350,'Pfeffi','pfeffi'],[400,'Blitz','bolt'],[450,'Zuckerstange','cane'],[500,'Waschi','dog'],
    [600,'Flirt','flirt'],[750,'Bierkugel','beer'],[1000,'Festtagskugel','royal'],
    [1500,'Lissy-Badge','badge'],[2000,'Emote','emote'],[2500,'Schneemann','snowman'],
    [3500,'LISSY','lissy'],[5000,'Goldglocke','bell'],[7500,'Regenbogenherz','heartz'],
    [10000,'Kack-Haufen','kacke'],[20000,'Goldenes L','top']
  ].map(([bits,name,icon],index)=>({bits,name,icon,index}));
  const tierFor = (bits,prices) => tiers.findLast(t => bits >= (prices?.[t.index]??t.bits));
  const encode = (tier,color) => String.fromCharCode(36+tier.index*4+color);
  const decode = (c,i) => {
    const n=c.charCodeAt(0)-36;
    return {tier:tiers[Math.floor(n/4)],color:n%4,id:i+1};
  };
  const duration = 8 * 3600;
  // Positionen im Koordinatensystem des unbeschnittenen PNGs (1024 × 1536).
  const anchors = [
    [511,154],
    [450,248],[571,267],
    [392,357],[507,337],[622,355],
    [329,455],[459,475],[579,436],[708,473],
    [352,561],[484,587],[610,548],[737,574],
    [270,662],[395,680],[520,664],[649,682],[775,659],
    [226,767],[373,784],[495,762],[626,799],[763,769],
    [176,884],[305,851],[448,879],[569,890],[704,866],[854,892],
    [144,968],[268,993],[382,965],[497,1000],[607,969],[730,1006],[845,983],
    [127,1086],[231,1075],[344,1089],[454,1082],[563,1108],[675,1084],[787,1100],[892,1078],
    [95,1179],[196,1198],[300,1169],[400,1204],[510,1182],[620,1209],[718,1188],[819,1201],[920,1171],
    [78,1294],[175,1282],[268,1303],[365,1295],[459,1314],[555,1288],[650,1303],[747,1281],[842,1309],[936,1303]
  ];
  // Die ersten acht Plätze sind über die Silhouette verteilt, danach immer
  // die größte freie Lücke füllen. Keine Neuberechnung bei neuen Cheers.
  function spread(points) {
    const order = [17, 1, 36, 22, 56, 12, 61, 33];
    const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
    while (order.length < points.length) {
      const gaps = points.map(p => Math.min(...order.map(i => distance(p, points[i]))));
      order.push(gaps.indexOf(Math.max(...gaps)));
    }
    return order.map(i => points[i]);
  }
  // Zusätzliche 116 Punkte liegen in den freien Lücken der deckenden Nadelmasse.
  const slots = spread(anchors).concat([
    [867,779],[951,1007],[267,533],[771,923],[573,731],[975,1109],[537,509],[303,737],[141,1355],[711,1355],
    [789,845],[591,629],[681,941],[99,869],[249,917],[885,1241],[687,749],[591,1355],[663,605],[513,839],
    [189,701],[507,413],[687,401],[609,1049],[321,1355],[231,599],[399,431],[411,605],[315,1241],[375,887],
    [465,1241],[573,191],[519,1355],[339,635],[507,929],[393,1037],[855,1139],[783,1349],[957,1235],[231,839],
    [393,503],[405,1133],[627,1139],[441,809],[315,941],[177,1031],[183,1127],[639,485],[795,1031],[399,1355],
    [639,887],[459,701],[153,821],[513,221],[663,1007],[687,1247],[327,1025],[549,575],[681,539],[813,713],
    [129,1235],[717,689],[249,1241],[213,1337],[447,959],[63,1079],[519,1061],[453,377],[561,797],[441,311],
    [207,971],[561,371],[729,1127],[243,1145],[573,1169],[501,1121],[297,587],[447,539],[459,185],[735,1067],
    [561,1013],[423,749],[279,797],[105,1013],[459,641],[687,809],[285,1103],[561,1229],[807,1259],[717,629],
    [453,1169],[891,1019],[57,1223],[357,311],[903,863],[783,1157],[285,419],[633,419],[417,1271],[357,1163],
    [351,401],[513,281],[609,1265],[321,515],[765,1223],[837,1067],[447,1025],[783,977],[843,833],[627,743],
    [357,725],[243,713],[615,299],[279,1049],[555,953],[741,821]
  ]);
  function place(events) {
    const branches=[], crown=[], seen=new Set();
    let count=0,last=null,regular=0;
    for(const e of events){
      const tier=e.tier??tierFor(e.bits);
      if(!tier || !e.id || seen.has(e.id))continue;
      seen.add(e.id);
      const entry={...e,tier,seq:++count};
      last=tier.icon==='top'?'top':regular++%slots.length;
      (last==='top'?crown:(branches[last]??=[])).push(entry);
    }
    return {branches,crown,count,last};
  }

  function examples(n) {
    let seed = 121826;
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    const starts = ['zimt','tannen','wolken','kakao','winter','glitzer','nova','fjord','moos','frost','luna','stern','snø','pixel','eis','schoko','funkel','nacht','panda','honig'];
    const ends = ['Fee','Held','Fuchs','Hase','Keks','Herz','Eule','Wirbel','Wind','Bär','Luchs','Licht','Glanz','Maus','Punsch','Flöckchen'];
    return Array.from({length:n}, (_, i) => {
      const r = random();
      const rank = [.17,.41,.49,.56,.64,.69,.73,.77,.79,.82,.85,.89,.92,.94,.955,.968,.977,.986,.995,1].findIndex(x => x > r);
      const bits = n >= 500 && (i === n*.7 || (n === 2000 && i === 1850)) ? 20000 : tiers[rank].bits;
      const name = i % 17 === 0 ? 'Anonym' : starts[i%starts.length] + ends[Math.floor(random()*ends.length)] + (i % 7 === 0 ? i%100 : '');
      return {id:'m'+i, sec:Math.floor((i+1)*duration/(n+1)), bits, name, color:Math.floor(random()*4)};
    });
  }
  const model = {tiers, tierFor, slots, encode, decode, place, examples, duration};
  if (typeof module !== 'undefined') module.exports = model;
  else window.Baum = model;
})();

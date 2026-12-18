(function () {
  'use strict';
  const names = new Intl.Collator('de', {sensitivity:'accent'});

  function summarize(events, tiers) {
    const groups = new Map();
    const types = tiers.map(tier => ({tier, count:0}));
    const byIcon = new Map(types.map(row => [row.tier.icon, row]));
    let unnamed = 0;
    for (const event of events) {
      byIcon.get(event.tier.icon).count++;
      const name = event.name?.trim();
      // Die Stufengrenze verrät nicht, wie viele Bits tatsächlich eingesetzt wurden.
      if (!name || !Number.isSafeInteger(event.bits) || event.bits <= 0) {
        unnamed++;
        continue;
      }
      const key = name.normalize('NFC').toLowerCase();
      if (!groups.has(key)) groups.set(key, {name, bits:0, items:[]});
      const user = groups.get(key);
      user.bits += event.bits;
      user.items.push(event);
    }
    const users = [...groups.values()].sort((a,b) =>
      b.bits - a.bits || b.items.length - a.items.length || names.compare(a.name,b.name)
    );
    return {users, types, total:events.length, unnamed};
  }

  function groupItems(items) {
    const groups = new Map();
    for (const {tier, color, bits} of items) {
      const variant = tier.icon==='bauble' ? color ?? 0 : 0;
      const key = tier.icon+variant;
      if (!groups.has(key)) groups.set(key, {tier,color:variant,count:0,bits:0});
      const group = groups.get(key);
      group.count++;
      group.bits += bits;
    }
    return [...groups.values()].sort((a,b)=>b.count-a.count || b.tier.index-a.tier.index);
  }

  function description({total,types}) {
    const variants=types.length.toLocaleString('de-DE');
    const used=types.filter(row=>row.count>0).length;
    if(!total)return 'An unserem Bäumchen hängt noch kein Anhänger. Welche der '+variants+' Kugelvarianten hängt ihr zuerst auf?';
    const count=total.toLocaleString('de-DE');
    if(used===types.length)return 'Ihr habt’s geschafft! Alle '+variants+' Kugelvarianten hängen an unserem Bäumchen! Insgesamt sind es schon '+count+' Anhänger.';
    const first=total===1?'An unserem Bäumchen hängt der erste Anhänger!':
      'Es hängen insgesamt schon '+count+' Anhänger an unserem Bäumchen!';
    return first+' Von den '+variants+' verschiedenen Kugelvarianten habt ihr bereits '+used.toLocaleString('de-DE')+' aufgehängt!';
  }

  if (typeof module !== 'undefined') module.exports = {summarize,groupItems,description};
  else globalThis.BaumStatistik = {summarize,groupItems,description};
})();

const renderTreePng = (function () {
  'use strict';
  const width = 1600, height = 2000;
  const scale = 1.09, left = (width - 1024 * scale) / 2, top = (height - 1696 * scale) / 2;

  function svgNode(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  async function image(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }

  // Ein als Bild geladenes SVG kann keine externen Dateien nachladen. Jedes
  // Motiv nur einmal einbetten, auch wenn es an Hunderten Ästen vorkommt.
  async function embed(picture) {
    const img = await image(picture.getAttribute('href'));
    const bitmap = document.createElement('canvas');
    const max = picture.id === 'fam-charms' ? 1254 : 384;
    const factor = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    bitmap.width = Math.round(img.naturalWidth * factor);
    bitmap.height = Math.round(img.naturalHeight * factor);
    const ctx = bitmap.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, bitmap.width, bitmap.height);
    picture.setAttribute('href', bitmap.toDataURL('image/png'));
  }

  function sparkle(x, y, size) {
    return svgNode('path', {
      d:'M0 -50 L8 -11 L46 0 L8 8 L0 50 L-8 8 L-47 0 L-8 -11 Z',
      transform:'translate('+x+' '+y+') scale('+size/100+')', fill:'#fffadf'
    });
  }

  function gradient(id, stops) {
    const node = svgNode('radialGradient', {id});
    for (const [offset, color, opacity] of stops) {
      node.append(svgNode('stop', {offset, 'stop-color':color, 'stop-opacity':opacity}));
    }
    return node;
  }

  // HTML-Lämpchen und CSS-Pseudoelemente für die eigenständige SVG-Ebene.
  function lighting(root, layer, defs, bounds) {
    const wire = root.querySelector('.ft-wire');
    if (!wire) return;
    defs.append(
      gradient('lamp', [[0,'#fffffa',1],[.21,'#fffee5',1],[.25,'#fff3a7',.96],
        [.4,'#ffc14e',.6],[.67,'#ffae22',.23],[1,'#ffae22',0]]),
      gradient('halo', [[0,'#ffdb76',.6],[.48,'#ffb432',.27],[1,'#ffb432',0]])
    );
    const lines = wire.cloneNode(true);
    lines.setAttribute('width', 1024);
    lines.setAttribute('height', 1696);
    lines.setAttribute('opacity', .78);
    layer.append(lines);
    for (const light of root.querySelectorAll('.ft-bulb, .ft-glint')) {
      const rect = light.getBoundingClientRect();
      const cx = rect.left - bounds.left + rect.width/2;
      const cy = rect.top - bounds.top + rect.height/2;
      layer.append(light.classList.contains('ft-glint') ? sparkle(cx, cy, rect.width) :
        svgNode('circle', {cx, cy, r:rect.width*2.35, fill:'url(#lamp)'}));
    }
  }

  function decorations(layout) {
    // Dieselbe Layout-Engine wie in OBS. Das unsichtbare Exemplar benötigt
    // einen echten Layoutdurchlauf, damit auch die hinteren Anhänger stimmen.
    const root = document.createElement('div');
    root.setAttribute('aria-hidden', 'true');
    root.style.cssText = 'position:fixed;left:0;top:0;width:1024px;height:1696px;opacity:0;pointer-events:none';
    root.innerHTML = '<div id="lights"></div><div id="items"></div>';
    const view = window.FamTree.mount(root, {interactive:false});
    try {
      view.update(Array.from(layout, window.Baum.decode), {effects:false});
      document.body.append(root);
      const bounds = root.getBoundingClientRect();
      const svg = svgNode('svg', {width, height});
      const defs = document.getElementById('o-top').closest('defs').cloneNode(true);
      const layer = svgNode('g', {transform:'translate('+left+' '+top+') scale('+scale+')'});
      svg.append(defs, layer);
      lighting(root, layer, defs, bounds);

      const used = new Set();
      for (const icon of root.querySelectorAll('.ft-piece .ornament')) {
        const href = icon.querySelector('use').getAttribute('href');
        used.add(href);
        const {a,b,c,d,e,f} = icon.getScreenCTM();
        const x = e - bounds.left, y = f - bounds.top;
        const use = svgNode('use', {href, width:100, height:100,
          transform:'matrix('+[a,b,c,d,x,y].join(' ')+')'});
        use.style.filter = getComputedStyle(icon).filter;
        if (href === '#o-top') {
          layer.append(svgNode('circle', {cx:x+50*a, cy:y+50*d, r:68*a, fill:'url(#halo)'}),
            use, sparkle(x+27*a, y+24*d, 18*a));
        } else {
          layer.append(use);
        }
      }
      for (const symbol of defs.querySelectorAll('symbol')) {
        if (!used.has('#'+symbol.id)) symbol.remove();
      }
      if (!defs.querySelector('use[href="#fam-charms"]')) defs.querySelector('#fam-charms')?.remove();
      // Das animierte Herz liegt im Live-Baum außerhalb des Symbols.
      if (used.has('#o-heartz')) {
        defs.querySelector('#o-heartz').append(root.querySelector('.heartz-still').cloneNode(true));
      }
      return svg;
    } finally {
      view.destroy();
      root.remove();
    }
  }

  async function renderDecorations(layout) {
    if (!layout) return null;
    const svg = decorations(layout);
    await Promise.all(Array.from(svg.querySelectorAll('image'), embed));
    const xml = new XMLSerializer().serializeToString(svg);
    // Die Content Security Policy gestattet für Bilder data:, aber kein blob:.
    return image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml));
  }

  return async function (state) {
    const [sky, fir, ornaments] = await Promise.all([
      image('./assets/winternacht.webp'), image('./assets/tanne.webp'), renderDecorations(state.layout)
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    // Linker Ausschnitt: Nordlichter über der Spitze, die Häuser neben der Tanne.
    const zoom = Math.max(width/sky.naturalWidth, height/sky.naturalHeight);
    const w = sky.naturalWidth*zoom, h = sky.naturalHeight*zoom;
    ctx.drawImage(sky, (width-w)*.02, (height-h)*.6, w, h);
    const dusk = ctx.createLinearGradient(0, 0, 0, height);
    dusk.addColorStop(0, '#00132433');
    dusk.addColorStop(.58, '#00132400');
    dusk.addColorStop(.76, '#01172f33');
    dusk.addColorStop(1, '#001129a8');
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(left + 500*scale, top + 1664*scale);
    ctx.scale(490, 85);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, '#000b1ce6');
    shadow.addColorStop(1, '#000d2100');
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    ctx.drawImage(fir, left, top + 160*scale, 1024*scale, 1536*scale);
    if (ornaments) ctx.drawImage(ornaments, 0, 0);
    return canvas;
  };
})();

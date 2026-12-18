const treePng = (() => {
  'use strict';
  const collator = new Intl.Collator('de',{sensitivity:'base',numeric:true});

  async function publicNames(state) {
    if (!state.names) throw Error('Namen sind ausgeblendet.');
    const query=new URLSearchParams({epoch:state.epoch,revision:state.revision,after:0});
    const response=await fetch('/api/details?'+query,{
      credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)
    });
    if(!response.ok)throw Error('Namen nicht verfügbar.');
    const {epoch,revision,start,people}=await response.json();
    if(epoch!==state.epoch || revision!==state.revision || start!==0)throw Error('Der Baum wurde geändert.');
    const unique=new Map();
    const cutoff=Date.now()-86400000;
    for(const [seq,name,,stamp] of people){
      if(seq<1 || seq>state.layout.length || stamp<=cutoff || !name?.trim())continue;
      const label=name.trim().normalize('NFC');
      const key=label.toLowerCase();
      if(!unique.has(key))unique.set(key,label);
    }
    return [...unique.values()].sort(collator.compare);
  }

  // Ganze Namen in zentrierte Zeilen einpassen. Bei langen Listen die
  // Schriftgröße anpassen, damit das PNG innerhalb der Browsergrenzen bleibt.
  function linesFor(ctx,names,width,fontSize){
    ctx.font='300 '+fontSize+'px Sequel, sans-serif';
    const gap=fontSize*1.6;
    // Bei Tausenden langen Namen noch vier Spalten auf der letzten Größenstufe ermöglichen.
    const maxWidth=fontSize===10?(width-3*gap)/4:width;
    const items=names.map(name=>({name,width:Math.min(maxWidth,ctx.measureText(name).width)}));
    function lines(limit){
      const rows=[];
      for(const item of items){
        let row=rows.at(-1);
        if(!row || row.width+gap+item.width>limit){
          row={items:[],width:0};
          rows.push(row);
        }
        row.width+=item.width+(row.items.length?gap:0);
        row.items.push(item);
      }
      return rows;
    }
    const full=lines(width);
    let best=full;
    for(let w=width*.97;w>width*.55;w-=width*.03){
      const shorter=lines(w);
      if(shorter.length>full.length)break;
      best=shorter;
    }
    return best;
  }

  function star(ctx,x,y,r) {
    ctx.beginPath();
    for(let i=0;i<8;i++){
      const d=i%2?r*.32:r;
      ctx.lineTo(x+d*Math.cos(i*Math.PI/4),y+d*Math.sin(i*Math.PI/4));
    }
    ctx.closePath();
    ctx.fill();
  }

  async function withCredits(tree,names){
    await Promise.all([document.fonts.load('800 48px Akira'),document.fonts.load('300 32px Sequel')]);
    const poster=document.createElement('canvas');
    const ctx=poster.getContext('2d');
    const {width,height}=tree;
    let size=names.length<24?34:names.length<100?29:names.length<400?24:20;
    let rows;
    for(;size>=10;size--){
      rows=linesFor(ctx,names,width-152,size);
      if(height+220+rows.length*size*1.65<=15500)break;
    }
    if(size<10)throw Error('Namensliste zu lang für einen einzelnen Export.');
    const step=size*1.65,center=width/2;
    poster.width=width;
    poster.height=Math.ceil(height+180+step*rows.length);
    ctx.drawImage(tree,0,0);
    const bg=ctx.createLinearGradient(0,height-170,0,poster.height);
    bg.addColorStop(0,'#06172e00');
    bg.addColorStop(165/(poster.height-height+170),'#06172e');
    bg.addColorStop(1,'#021025');
    ctx.fillStyle=bg;
    ctx.fillRect(0,height-170,width,poster.height-height+170);
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='800 48px Akira, sans-serif';
    const title='Danke, #Fam';
    const y=height+44;
    const gold=ctx.createLinearGradient(0,y-23,0,y+25);
    gold.addColorStop(0,'#ffecb3');
    gold.addColorStop(.33,'#fff6d3');
    gold.addColorStop(1,'#eaaa43');
    ctx.fillStyle=gold;
    ctx.fillText(title,center,y);
    for(const dir of [-1,1]){
      const x=center+dir*(ctx.measureText(title).width/2+45);
      star(ctx,x,y,15);
      const line=ctx.createLinearGradient(x,y,x+dir*330,y);
      line.addColorStop(0,'#ffda88');
      line.addColorStop(1,'#ffda8800');
      ctx.fillStyle=line;
      ctx.fillRect(x+dir*32,y,dir*300,2);
      ctx.fillStyle=gold;
    }
    ctx.font='300 '+size+'px Sequel, sans-serif';
    let lineY=height+110+step/2;
    for(const row of rows){
      let x=center-row.width/2;
      for(const [i,item] of row.items.entries()){
        if(i){
          ctx.fillStyle='#ffda88';
          star(ctx,x+size*.8,lineY,size*.21);
          x+=size*1.6;
        }
        ctx.fillStyle='#fff9e9';
        ctx.fillText(item.name,x+item.width/2,lineY,item.width);
        x+=item.width;
      }
      lineY+=step;
    }
    return poster;
  }

  async function poster(state,{names=false}={}){
    const tree=await renderTreePng(state);
    if(!names)return tree;
    const labels=await publicNames(state);
    return labels.length?withCredits(tree,labels):tree;
  }

  async function save(canvas){
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!png)throw Error('PNG konnte nicht gespeichert werden.');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(png);
    link.download='LissyMusic-Fam-Baum-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'Z.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }
  async function download(state,options){
    const canvas=await poster(state,options);
    await save(canvas);
    return canvas;
  }
  return {poster,download};
})();

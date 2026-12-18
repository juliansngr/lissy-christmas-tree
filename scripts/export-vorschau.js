(() => {
  const button=document.querySelector('button');
  const status=document.querySelector('p');
  const names=document.querySelector('input');
  const holder=document.getElementById('poster');
  async function render(download=false){
    button.disabled=names.disabled=true;
    status.textContent='Baum wird geladen …';
    try{
      const response=await fetch('/api/export',{credentials:'same-origin',cache:'no-store'});
      if(response.status===401){
        holder.replaceChildren();
        location.reload();
        return;
      }
      if(!response.ok)throw Error();
      const state=await response.json();
      names.parentElement.hidden=!state.names;
      if(!state.names)names.checked=false;
      const opts={names:names.checked};
      const {default:pngExport}=await import('/api/export?module');
      const canvas=await (download?pngExport.download:pngExport.poster)(state,opts);
      holder.replaceChildren(canvas);
      status.textContent=(download?'PNG-Download gestartet':'Lokale Vorschau')+' · '+state.layout.length+
        ' Anhänger · '+canvas.width+' × '+canvas.height+' px. Beim Download wird der Baum neu abgerufen.';
    }catch(error){
      holder.replaceChildren();
      status.textContent='Der Baum konnte nicht geladen werden. Bitte erneut versuchen.';
      console.error(error.name,error.message);
    }finally{
      button.disabled=names.disabled=false;
    }
  }
  names.onchange=()=>render();
  button.onclick=()=>render(true);
  render();
})();

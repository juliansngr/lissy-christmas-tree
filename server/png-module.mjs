import {readFile} from 'node:fs/promises';

// Nur nach erfolgreicher Sitzungsprüfung ausliefern, nie in public/ kopieren.
export async function pngModule(){
  const [render,download]=await Promise.all([
    readFile(new URL('./png-render.js',import.meta.url),'utf8'),
    readFile(new URL('./png-download.js',import.meta.url),'utf8')
  ]);
  return new Response(render+'\n'+download+'\nexport default treePng;',{
    headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'private, no-store',
      'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'}
  });
}

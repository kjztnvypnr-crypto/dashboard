/* Storage shim: gives the dashboard the same db API it uses inside Claude, backed by Supabase (table public.docs, row-level security: owner = auth.uid()). */
(function(){
const L={doc:{},col:{}};
const sb=()=>window.__dashSB, uid=()=>window.__dashUID;
const snapDoc=row=>({exists:!!row,data:()=>row?row.data:undefined,metadata:{fromCache:false}});
async function fireDoc(path){const ls=L.doc[path];if(!ls||!ls.length)return;const {data,error}=await sb().from('docs').select('data').eq('owner',uid()).eq('path',path).maybeSingle();if(error){ls.forEach(l=>l.err&&l.err(error));return}ls.forEach(l=>l.cb(snapDoc(data)))}
async function fireCol(col){const ls=L.col[col];if(!ls||!ls.length)return;const {data,error}=await sb().from('docs').select('path,data').eq('owner',uid()).eq('col',col);if(error){ls.forEach(l=>l.err&&l.err(error));return}
 const docs=(data||[]).map(r=>({id:r.path.slice(col.length+1),data:()=>r.data}));ls.forEach(l=>l.cb({docs}))}
function refreshAll(){Object.keys(L.doc).forEach(fireDoc);Object.keys(L.col).forEach(fireCol)}
const after=path=>{fireDoc(path);fireCol(path.split('/')[0])};
const api={
 doc(path){return{
  set:async d=>{const {error}=await sb().from('docs').upsert({owner:uid(),path,col:path.split('/')[0],data:d,updated_at:new Date().toISOString()},{onConflict:'owner,path'});if(error)throw{code:error.code||error.message};after(path)},
  delete:async()=>{const {error}=await sb().from('docs').delete().eq('owner',uid()).eq('path',path);if(error)throw{code:error.code||error.message};after(path)},
  onSnapshot(cb,err){(L.doc[path]=L.doc[path]||[]).push({cb,err});fireDoc(path);return()=>{}}}},
 collection(col){return{onSnapshot(cb,err){(L.col[col]=L.col[col]||[]).push({cb,err});fireCol(col);return()=>{}}}}};
let started=false;
window.claude={use:async cap=>{if(cap!=='db'||!sb())throw new Error('unavailable');
 if(!started){started=true;setInterval(refreshAll,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAll()})}
 return api}};
})();

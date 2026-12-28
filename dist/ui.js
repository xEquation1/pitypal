import {gemsPerWish,official} from './rules.js'

export const $=(selector,root=document)=>root.querySelector(selector)
export const $$=(selector,root=document)=>[...root.querySelectorAll(selector)]
export function esc(value){
  const codes={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}
  return String(value).replace(/[&<>"']/g,ch=>codes[ch])
}
export const fmt=n=>n.toLocaleString('en-US')
export const countText=n=>n===1?'1 copy':n+' copies'
export const kindText=k=>k==='character'?'Character':'Weapon'
export function pct(p,places=1,certain=false){
  if(p<=0) return '0%'
  if(certain) return '100%'
  if(p*100<10**-places) return '<'+(10**-places).toFixed(places)+'%'
  if(p*100>=100-.5*10**-places) return '>'+ (100-10**-places).toFixed(places)+'%'
  return (100*p).toFixed(places)+'%'
}
const paths={
 calc:'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM8 7h8M8 12h.1M12 12h.1M16 12h.1M8 16.5h.1M12 16.5h.1M16 16.5h.1',
 plan:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M7 14h.5M12 14h.5M17 14h.5M7 17.5h.5M12 17.5h.5',
 history:'M3 5v5h5M3.5 10a9 9 0 1 1 .3 5.2M12 6.5v6l3.5 2',
 share:'M8.7 10.6 15.3 7m0 10-6.6-3.6M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 5.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 18.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 book:'M12 6Q8 2 2 4.5V20q6-2.5 10 1 4-3.5 10-1V4.5Q16 2 12 6V21',
 reset:'M3 4v6h6M3.5 10a9 9 0 1 1 1 7',
 character:'M16.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM4 21v-1.4A5.6 5.6 0 0 1 9.6 14h4.8a5.6 5.6 0 0 1 5.6 5.6V21Z',
 weapon:'M6 15 17.7 3 22 2l-1 4.3L9 18M4 13l7 7M3 21l4.5-4.5M2 20l2 2M15 9l3-3',
 settings:'M3 6h3m5 0h10M3 12h10m5 0h3M3 18h4m5 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
 info:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 11v5m0-9v.3',
 close:'M6 6l12 12M6 18 18 6',
 plus:'M5 12h14M12 5v14', minus:'M5 12h14',
 pencil:'m4 15 12-12q1.5-1.5 3 0l2 2q1.5 1.5 0 3L9 20l-6 1 1-6Zm10-10 5 5',
 target:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0Zm-4.5 0a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm-4.4 0a.6.6 0 1 1-1.2 0 .6.6 0 1 1 1.2 0Z',
 chart:'M3 18l5-6 4 3 8-10M14 5h6v6',
 bars:'M5 19v-5m7 5V9m7 10V4',
 shield:'M12 2 3.5 5.5v6C3.5 16 7 20 12 22c5-2 8.5-6 8.5-10.5v-6ZM8.5 12l2.5 2.5 4.5-5',
 copy:'M10 9h9q2 0 2 2v8q0 2-2 2h-9q-2 0-2-2v-8q0-2 2-2ZM16 5q0-2-2-2H5Q3 3 3 5v9q0 2 2 2',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 upload:'M12 16V3M7 8l5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
 trash:'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7',
 lock:'M7 10V7a5 5 0 1 1 10 0v3M5 10h14q1 0 1 1v9q0 1-1 1H5q-1 0-1-1v-9q0-1 1-1ZM12 14v3',
 check:'m4 12 5 5L20 6',
 dice:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3Zm1.5 4.5h.2m4.2 4.5h.2m4.2 4.5h.2M7.5 16.5h.2m8.6-9h.2',
 wallet:'M3 8V6a2 2 0 0 1 2-2h13v4M5 8h15v12H5a2 2 0 0 1-2-2V6m17 6h-4v4h4'
}
export function icon(key,size=19){
 return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`
}
const art={
 star:'<path fill="#ffca65" d="m12 1.5 3.2 6.9 7.6 1-5.6 5.3 1.4 7.5-6.6-3.7-6.6 3.7 1.4-7.5L1.2 9.4l7.6-1Z"/>',
 gems:'<path fill="#7a70de" d="M12 0 16 8 24 12 16 16 12 24 8 16 0 12 8 8Z"/><path fill="#42abed" d="M12 0 16 8 24 12 14 13 12 24 8 16 0 12 10 10Z"/><path fill="#96dcff" d="m12 0 2 11-2 13-2-11L0 12l9-4Z"/><path fill="#eefcff" d="m12 4 1.7 6.2L20 12l-6.3 1.8L12 20l-1.8-6.2L4 12l6.2-1.8Z"/>',
 fates:'<circle cx="12" cy="12" r="10.2" fill="#9086e3"/><path fill="#ef99c4" d="M3 16A10 10 0 0 1 18 4l-6 9Z"/><path d="M4 19Q15 24 21 9L12 12Z" fill="#74d5ef"/><ellipse cx="12" cy="12" rx="12" ry="4.6" transform="rotate(-41 12 12)" stroke="#fbc17d" stroke-width="1.5" fill="none"/><path fill="white" d="m12 3 2 6 6 3-6 2-2 7-2-7-6-2 6-3Z"/>'
}
export function jewel(type,size=22){
 return `<svg width="${size}" height="${size}" class="icon" viewBox="0 0 24 24" aria-hidden="true">${art[type]}</svg>`
}
export const help=(key,title)=>`<button type="button" class="plain help" data-help="${key}" aria-label="${esc(title)}">${icon('info',15)}</button>`
export const starred=()=>`<div class="stars" aria-label="Five star">${jewel('star',16).repeat(5)}</div>`
export const heading=(title,extra='')=>`<div class="heading"><h1>${esc(title)}</h1>${extra}</div>`
export function num(id,value,max,min=0,attr=''){
 return `<input id="${id}" type="number" min="${min}" max="${max}" inputmode="numeric" step="1" value="${value}" ${attr}>`
}
export function wallet(data){
 return `<div class="pair wallet">
   <label>Intertwined Fates<span class="field">${jewel('fates',24)}${num('fates',data.wallet.fates,99999)}</span></label>
   <label>Primogems<span class="field">${jewel('gems',24)}${num('gems',data.wallet.gems,9999999)}</span></label>
 </div><div class="budget"><span>Available wishes ${help('budget','How wishes are counted')}</span><strong id="total"></strong></div>`
}
export function controls(data,k,prefix=''){
 const s=data[k], cap=official[k].hard
 const id=a=>prefix+a
 return `<div class="pity">
   <div class="split"><span><label for="${id('pity')}">Current pity</label> ${help('pity','About pity')}</span>
   <div class="field pity-value">${num(id('pity'),s.pity,cap-1)} <span>/ ${cap}</span></div></div>
   <input type="range" aria-label="${kindText(k)} pity slider" min="0" max="${cap-1}" value="${s.pity}" id="${id('slider')}">
 </div>
 <div class="split"><span><label for="${id('guaranteed')}">${k==='character'?'Guaranteed featured':'Guaranteed promo'}</label> ${help(k,'About the promotional guarantee')}</span>
   <input class="switch" type="checkbox" role="switch" id="${id('guaranteed')}" ${s.guaranteed?'checked':''}></div>
 ${k==='character'?`<div class="split"><span><label for="${id('losses')}">50/50 loss streak</label> ${help('losses','About Capturing Radiance')}</span>
   <select id="${id('losses')}">${[0,1,2,3].map(n=>`<option value="${n}" ${s.losses===n?'selected':''} ${s.guaranteed&&n===0?'disabled':''}>${n} ${n===1?'loss':'losses'}</option>`).join('')}</select></div>`:
   `<div class="split"><span><label for="${id('fate')}">Fate Point</label> ${help('fate','About Epitomized Path')}</span>
   <input class="switch" id="${id('fate')}" type="checkbox" role="switch" ${s.fate?'checked':''}></div>
   <p class="hint">Chart this weapon before pulling. Your point expires when the course or event changes.</p>`}`
}

export function bindNumber(input,update){
 const valid=()=>input.value!=='' && input.validity.valid && Number.isInteger(input.valueAsNumber)
 input.addEventListener('input',()=>{
   if(valid()){ input.defaultValue=input.value; update(input.valueAsNumber) }
 })
 input.addEventListener('change',()=>{
   if(!valid()){ input.value=input.defaultValue; toast('Use a whole number from '+input.min+' to '+input.max+'.') }
 })
 input.addEventListener('blur',()=>{if(!valid()) input.value=input.defaultValue})
}
export function bindWallet(data,update){
 for(const key of ['fates','gems']) bindNumber($('#'+key),n=>{
   data.wallet[key]=n
   data.reserve=Math.min(data.reserve,data.wallet.fates+Math.floor(data.wallet.gems/gemsPerWish))
   update()
 })
}
export function bindControls(data,k,update,prefix=''){
 const field=a=>$('#'+prefix+a)
 const s=data[k],slider=field('slider')
 const paint=()=>slider.style.setProperty('--fill',(100*slider.value/slider.max)+'%')
 paint()
 bindNumber(field('pity'),n=>{s.pity=n;slider.value=n;paint();update()})
 slider.oninput=()=>{
   s.pity=slider.valueAsNumber
   field('pity').value=field('pity').defaultValue=s.pity
   paint();update()
 }
 field('guaranteed').onchange=e=>{
   s.guaranteed=e.target.checked
   if(k==='character'){
     if(s.guaranteed&&s.losses===0) s.losses=1
     field('losses').value=s.losses
     field('losses').options[0].disabled=s.guaranteed
   }
   update()
 }
 if(k==='character') field('losses').onchange=e=>{s.losses=Number(e.target.value);update()}
 else field('fate').onchange=e=>{s.fate=Number(e.target.checked);update()}
}
let hide
export function toast(message){
 const el=$('#toast')
 el.hidden=false;el.textContent=message
 clearTimeout(hide)
 hide=setTimeout(()=>el.hidden=true,4000)
}
export function show(title,body){
 const d=$('#modal')
 d.innerHTML=`<div class="dialog-inner"><div class="split"><h2 id="dialog-title">${esc(title)}</h2><button class="plain close" aria-label="Close dialog">${icon('close',24)}</button></div>${body}</div>`
 $('.close',d).onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d)d.close()}
 if(!d.open)d.showModal()
 d.scrollTop=0
}
export function runWorker(data,done){
 const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
 worker.onmessage=e=>{worker.terminate();done(e.data)}
 worker.onerror=()=>{worker.terminate();done({error:'The calculation stopped. Refresh or try a smaller plan.'})}
 worker.postMessage(data)
 return ()=>worker.terminate()
}

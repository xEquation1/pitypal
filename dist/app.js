import {$,$$,esc,fmt,pct,icon,jewel,starred,heading,num,wallet,controls,bindNumber,bindWallet,bindControls,toast,show,runWorker,kindText} from './ui.js'
import {sources} from './rules.js'
import {state} from './chain.js'
import {distribution,chance,quantile} from './odds.js'
import {budget,schedule} from './plan.js'
import {initial,fragment,readFragment,serialize,parsePlan} from './session.js'
import {report,maxBytes} from './history.js'
let d=initial(),cancel=()=>{},hist,mode='cdf',timer
const main=$('#main'), wishes=()=>budget(d.wallet).wishes
const btn=(id,t,i='',c='plain')=>`<button id="${id}" class="${c}">${i?icon(i):''}${t}</button>`
const note='<button class="plain note" data-help="rules">'+icon('info',16)+' Model estimates include community soft pity and omit early Radiance boosts.</button>'
function go(v){d.view=v;render();scrollTo(0,0)}
function rules(){
 show('Rates & sources',`<p>Version 7.3 · Reviewed 28 December 2026</p>
 <h3>Official event rules</h3><p>Count wishes since your last five-star in each pool. Both character banners share pity and guarantee. An off-banner five-star guarantees a promotional result next.</p>
 <p><b>Character</b> · 0.6% base, 1.6% consolidated, 90 maximum. Base featured split is 50/50. Count consecutive losses including a pending guarantee. Keep the count through guaranteed wins and reset on a direct win. Three loss and guarantee pairs force the next win. The published 0.018% Radiance trigger and 55% consolidated rate do not specify individual odds. Early rescues are excluded, which can understate odds.</p>
 <p><b>Weapon</b> · 0.7% base, 1.85% consolidated, 80 maximum. Two promoted weapons split 75% equally. Chart a course before pulling. One miss guarantees your target next. The one-point update supersedes older limits. Changing courses or events clears points. Pity and promotional guarantee carry over.</p>
 <p>One wish costs 160 Primogems or one Intertwined Fate.</p>
 <h3>Community estimates</h3><p>Character odds rise six percentage points per pull from 74. Weapon odds rise seven points from 63 through 73 and 3.5 thereafter. This preserves the official cap of 80. Another estimate saturates at 77. Averages may differ from published rates.</p>
 <h3>References</h3>${Object.values(sources).map(([t,u])=>`<a href="${esc(u)}" target="_blank" rel="noreferrer">${esc(t)}</a>`).join('')}`)
}
$('#rules').innerHTML=icon('book')+'<span>Rates & sources</span>'
$('#rules').onclick=rules
$('#version').textContent='Version 7.3 · Rates & sources'
$('#version').onclick=rules
$('#share').innerHTML=icon('share')+'Share plan'
document.onclick=e=>{
 const el=e.target.closest('[data-go],[data-help]')
 if(el)el.dataset.go?go(el.dataset.go):rules()
}
$('#share').onclick=()=>{
 try{
 const url=location.origin+location.pathname+fragment(d)
 show('Share plan',`<p>Includes names, budget, priorities and pity settings. Wish records stay on this device. Links require site access. Exchange plan files between installations.</p>
 <label>Plan link<input id="url" readonly value="${esc(url)}"></label>
 <div class="buttons">${btn('copy','Copy link','copy','primary')}${btn('save','Save file','save','outline')}</div>
 <label>Open saved plan<input id="load" type="file" accept=".json"></label><p id="msg"></p>`)
 $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(url);$('#msg').textContent='Copied.'}catch{$('#url').select();$('#msg').textContent='Copy the highlighted link.'}}
 $('#save').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([serialize(d)],{type:'application/json'}));a.download='pitypal-plan.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 $('#load').onchange=async e=>{try{
 const f=e.target.files[0];if(f.size>16000)throw Error()
 d=parsePlan(await f.text());$('#modal').close();go(d.view)
 }catch{$('#msg').textContent='Choose a valid PityPal plan.'}}
 }catch(e){toast(e.message)}
}
function render(){
 cancel();clearTimeout(timer)
 $('#nav').innerHTML=[['calculator','Calculator','calc'],['planner','Planner','plan'],['history','History','history']].map(([v,t,i])=>`<button class="plain" data-go="${v}" ${d.view===v?'aria-current="page"':''}>${icon(i)}${t}</button>`).join('')
 if(d.view==='calculator')calculator()
 else if(d.view==='planner')planner()
 else historyView()
}
function calculator(){
 const k=d.kind
 main.innerHTML=heading('Wish calculator',btn('reset','Reset','reset'))+`<div class="layout">
 <section class="card inputs">
 <h2>${icon('settings',21)} Banner settings</h2>
 <div class="segment banners">${['character','weapon'].map(t=>`<button aria-pressed="${k===t}" data-kind="${t}">${icon(t)}${kindText(t)}</button>`).join('')}</div>
 <div class="pair target"><label>Target<span class="field">${jewel('star',20)}<input id="name" maxlength="40" value="${esc(d.names[k])}"></span></label>
 <label>Copies<select id="copies">${Array.from({length:k==='character'?7:5},(_,i)=>`<option ${d.copies[k]===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label></div>
 ${controls(d,k)}
 <h2 class="line">${icon('wallet',22)} Wish budget</h2>
 ${wallet(d)}
 ${btn('add','Add to planner','plus','primary full')}
 </section>
 <section class="hero" id="hero" aria-live="polite"></section>
 <section class="card results">
 <div class="split charthead"><h2>Wish probability</h2>
 <div class="segment mini"><button id="cdf">Cumulative</button><button id="pmf">Per wish</button></div></div>
 <div id="chart"></div><div class="metrics" id="metrics"></div></section>
 <div class="under">${note}${btn('check','Verify with simulation','dice','outline')}<div id="sim"></div></div></div>`
 $('#reset').onclick=()=>{d.wallet={fates:0,gems:0};d.reserve=0;d[k]={...initial()[k],pity:0};d.copies[k]=1;render()}
 $$('[data-kind]').forEach(el=>el.onclick=()=>{d.kind=el.dataset.kind;render()})
 let result
 const title=()=>{
 const n=wishes(),p=chance(result,n)
 $('#total').textContent=fmt(n)+' wishes'
 const text=pct(p,1,n>=result.cap)
 $('#hero').innerHTML=starred()+`<div class="big">${esc(text.slice(0,-1))}<span>%</span></div><div class="lead">Chance to get <b>${d.copies[k]>1?d.copies[k]+' × ':''}${esc(d.names[k])}</b></div><div class="sub">within ${fmt(n)} wishes</div>`
 }
 const draw=()=>{
 for(const m of ['pmf','cdf'])$('#'+m).setAttribute('aria-pressed',mode===m)
 plot(result,wishes())
 }
 function update(){
 cancel()
 $('#sim').innerHTML='';$('#check').disabled=false
 result=distribution(state(k,d[k]),d.copies[k]);title();draw()
 $('#metrics').innerHTML=[['target','50% chance',quantile(result,.5)],['chart','90% chance',quantile(result,.9)],['shield','Guaranteed',result.cap]].map(([i,l,x])=>`<div><i>${icon(i,22)}</i><div>${l}<strong>${x} <small>wishes</small></strong></div></div>`).join('')
 }
 bindControls(d,k,update);bindWallet(d,update)
 $('#name').oninput=e=>{if(e.target.value.trim()){d.names[k]=e.target.value.trim();title()}}
 $('#name').onblur=e=>e.target.value=d.names[k]
 $('#copies').onchange=e=>{d.copies[k]=+e.target.value;update()}
 for(const m of ['pmf','cdf'])$('#'+m).onclick=()=>{mode=m;draw()}
 $('#add').onclick=()=>{
 const rows=d.example?[]:d.targets
 if(rows.length>=6)return toast('Your planner already has six targets.')
 d.targets=[...rows,{name:d.names[k],kind:k,days:0,gems:0,fates:0,priority:5}]
 d.example=false;go('planner');toast('Added one copy. Each planner row targets one additional copy.')
 }
 $('#check').onclick=()=>{
 $('#check').disabled=true;$('#sim').textContent='Running 40,000 trials…'
 cancel=runWorker({task:'simulation',kind:k,start:d[k],copies:d.copies[k]},r=>{
 $('#check').disabled=false
 $('#sim').textContent=!r.mc?r.error:`40,000 simulated runs · ${pct(chance(r.mc,wishes()),2,wishes()>=result.cap)} at your budget. Maximum gap was ${(100*r.error).toFixed(2)} percentage points, ${r.within?'inside':'outside'} the 95% simulation band of ±${(100*r.band).toFixed(2)} points. This checks only the model calculation.`
 })
 }
 update()
}
function plot(r,b){
 const cap=r.cap, v=r[mode],cum=mode==='cdf'
 const max=cum?1:Math.ceil(Math.max(...v)*100)/100
 const path=Array.from(v,(p,n)=>[1000*n/cap,200*(1-p/max)].join(',')).join(' ')
 const ticks=Math.min(cap,5)
 $('#chart').innerHTML=`<div class="graph">
 ${[0,1,2,3,4].map(t=>`<div class="gridline" style="bottom:${25*t}%"><span>${+(max*t*25).toFixed(2)}%</span></div>`).join('')}
 <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#16b49d" stop-opacity=".29"/><stop offset="1" stop-color="#16b49d" stop-opacity=".025"/></linearGradient></defs>
 <polygon points="0,200 ${path} 1000,200" fill="url(#area)"/>
 <polyline points="${path}" stroke="#008c7b" fill="none" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
 ${Array.from({length:ticks+1},(_,j)=>Math.round(j*cap/ticks)).map(n=>`<span class="tick" style="left:${100*n/cap}%">${n}</span>`).join('')}
 <div id="marker"></div><div id="bubble"></div>
 <input type="range" min="0" max="${cap}" aria-label="Inspect probability by wish" id="inspect"></div><div class="axis">Wishes</div>`
 const slider=$('#inspect')
 function mark(n){
 const l=n/cap*100,h=v[n]/max*100
 const text=n+' · '+pct(v[n],cum?1:2,cum?n===cap:v[n]===1)
 slider.value=n;slider.setAttribute('aria-valuetext',text)
 $('#marker').style.cssText=`left:${l}%;height:${h}%`
 $('#bubble').style.cssText=`left:clamp(58px,${l}%,100% - 58px);bottom:${h>79?'calc('+h+'% - 45px)':'calc('+h+'% + 13px)'}`
 $('#bubble').textContent=text
 }
 slider.oninput=()=>mark(+slider.value)
 slider.onpointermove=e=>{if(e.pointerType==='mouse')mark(Math.min(cap,Math.max(0,Math.round(e.offsetX/slider.clientWidth*cap))))}
 slider.onpointerleave=e=>{if(e.pointerType==='mouse')mark(Math.min(b,cap))}
 mark(Math.min(b,cap))
}

function planner(){
 main.innerHTML=heading('Pull planner',btn('example','Load example','reset'))+`<div class="plans">
 <div class="card inputs"><h2>${icon('wallet')} Shared wallet</h2>${wallet(d)}
 <div class="pair"><label>Daily Primogems${num('daily',d.daily,9999)}</label><label>Reserve wishes${num('reserve',d.reserve,wishes())}</label></div>
 <details><summary>Starting pity & guarantees</summary>${['character','weapon'].map(k=>`<div class="stack"><h3>${kindText(k)}</h3>${controls(d,k,k)}</div>`).join('')}</details>
 <h2 class="line">${icon('plan')} Banner order</h2>
 <p class="hint">One copy per row, in play order. Enter extra days since the previous deadline and income available by this one. Use zero days for simultaneous targets. Each weapon row starts a new course. Only the first row can use a saved point.</p>
 ${d.targets.map((t,i)=>`<div class="row stack" data-row="${i}">
 <div class="split"><strong>Target ${i+1}</strong><div>${i?btn('move'+i,'Move up'):''}${d.targets.length>1?btn('delete'+i,'Remove','trash'):''}</div></div>
 <div class="pair"><label>Name<input maxlength="40" value="${esc(t.name)}"></label><label>Banner<select>${['character','weapon'].map(k=>`<option value="${k}" ${t.kind===k?'selected':''}>${kindText(k)}</option>`).join('')}</select></label></div>
 <div class="pair">${[['priority','Priority (1–10)',10,1],['days','Extra days',1000],['gems','Bonus gems',999999],['fates','Extra fates',9999]].map(([key,l,max,min])=>`<label>${l}${num(key+i,t[key],max,min)}</label>`).join('')}</div>
 </div>`).join('')}
 ${d.targets.length<6?btn('more','Add target','plus','outline'):''}
 ${btn('solve','Optimise plan','chart','primary')}
 </div><div id="answer"></div></div>`
 const out=$('#answer')
 function update(){
 cancel();clearTimeout(timer)
 $('#total').textContent=wishes()+' wishes'
 $('#reserve').max=wishes();$('#reserve').value=$('#reserve').defaultValue=d.reserve
 out.innerHTML='<div class="card">Calculating stopping strategy…</div>'
 timer=setTimeout(solve,350)
 }
 function solve(){
 clearTimeout(timer);cancel()
 try{schedule(d)}catch(e){out.textContent=e.message;return}
 cancel=runWorker({task:'strategy',plan:d},r=>{
 if(r.error){out.textContent=r.error;return}
 const {best:a,baseline:b,plan:p,guide:g}=r
 const target=p.rows[g.skip]
 const percent=x=>esc(pct(x,1,x>=1))
 out.innerHTML=`<div class="hero"><div class="lead">Chance of getting every target</div><div class="big">${percent(a.all)}</div>${fmt(p.available)} spendable wishes by day ${p.rows.at(-1).day}</div>
 <div class="card stack"><h2>${icon('target')} Optimal next move</h2>
 <div>${target?`${g.skip?'Skip the first '+g.skip+' target(s). ':''}By day ${target.day}, try for <b>${esc(target.name)}</b> until your first five-star or <b>${g.limit} wishes</b>, whichever comes first. Stop on success.`:'Save your wishes. No spendable pulls are available.'}</div>
 ${g.branches.length?`<label>If the first five-star misses<select id="branch">${g.branches.map(x=>`<option value="${x.extra}">Wish ${x.on} · ${x.event==='off'?'Off banner':'Other featured'}</option>`).join('')}</select></label><strong id="cont"></strong>`:''}
 <p class="hint">After this target, remove its row and update your wallet, pity and remaining days to recalculate.</p>
 <h2 class="line">Strategy comparison</h2><p class="hint">Maximises expected priority points in this order. Higher numbers matter more. The comparison pulls until success or depletion on each row.</p>
 ${p.rows.map((t,i)=>`<div><div class="split"><b>${esc(t.name)}</b><b>${percent(a.stats[i].chance)}</b></div><progress max="1" value="${a.stats[i].chance}"></progress><div class="hint">Day ${t.day} · +${t.gain} wishes · Pull until success ${percent(b.stats[i].chance)}</div></div>`).join('')}
 <div>Expected points <b>${a.score.toFixed(2)} / ${p.points}</b> vs ${b.score.toFixed(2)}<br>Average remaining <b>${a.expectedLeft.toFixed(1)} wishes</b> including reserve</div>${note}</div>`
 if($('#branch')){
 const change=()=>$('#cont').textContent=+$('#branch').value?'Try up to '+$('#branch').value+' more wishes, stopping on success.':'Stop now and move on.'
 $('#branch').onchange=change;change()
 }
 })
 }
 bindWallet(d,update)
 for(const k of ['character','weapon'])bindControls(d,k,update,k)
 for(const k of ['daily','reserve'])bindNumber($('#'+k),v=>{d[k]=v;update()})
 function changed(){d.example=false;update()}
 $$('.row').forEach((el,i)=>{
 const t=d.targets[i]
 $('input',el).oninput=e=>{if(e.target.value.trim()){t.name=e.target.value.trim();changed()}}
 $('input',el).onblur=e=>e.target.value=t.name
 $('select',el).onchange=e=>{t.kind=e.target.value;changed()}
 for(const k of ['priority','days','gems','fates'])bindNumber($('#'+k+i),v=>{t[k]=v;changed()})
 if(i)$('#move'+i).onclick=()=>{d.targets.splice(i-1,0,...d.targets.splice(i,1));d.example=false;render()}
 if(d.targets.length>1)$('#delete'+i).onclick=()=>{d.targets.splice(i,1);d.example=false;render()}
 })
 if($('#more'))$('#more').onclick=()=>{d.targets.push({...initial().targets[0],name:'New target',priority:5});d.example=false;render();$$('.row').at(-1).scrollIntoView()}
 $('#example').onclick=()=>{d=initial();go('planner')}
 $('#solve').onclick=()=>{solve();out.scrollIntoView()}
 update()
}
function historyView(){
 main.innerHTML=heading('Wish history')+`<div class="card stack"><h2>${icon('lock')} Local file import</h2>
 <p>Choose a single-account UIGF JSON export with rank_type or a CSV with id, banner, rarity and optional name. Use increasing numeric IDs from oldest to newest. One row per wish. Maximum 12 MB and 50,000 rows.</p>
 <input aria-label="Wish history file" type="file" id="file" accept=".csv,.json">
 <div><a href="./example.csv" download>Download sample CSV</a>${btn('demo','Try sample','history','outline')}${hist?btn('forget','Clear history','trash'):''}</div>
 <p class="hint">Only import contiguous records. Missing rows can change every result. Records stay in memory until cleared or refreshed. Pity can be copied manually. Guarantees are never inferred.</p></div>
 <div id="log"></div>`
 function load(text,demo=false){hist={...report(text),demo};historyView()}
 $('#file').onchange=async e=>{try{const f=e.target.files[0];if(f.size>maxBytes)throw Error('Maximum 12 MB.');load(await f.text())}catch(e){toast(e.message)}}
 $('#demo').onclick=async()=>load(await (await fetch('./example.csv')).text(),true)
 if(!hist)return
 $('#forget').onclick=()=>{hist=null;historyView()}
 $('#log').innerHTML=`<p>${hist.demo?'Sample data · ':''}${hist.skipped} other wishes excluded · ${hist.duplicates} duplicates removed</p><div class="plans">${[hist.character,hist.weapon].filter(Boolean).map(s=>{
 const l=s.luck
 return `<div class="card stack"><h2>${icon(s.kind)}${kindText(s.kind)} · ${s.pulls} wishes</h2>
 <div>${s.drops.length} five-stars · ${s.known?'':'at least '}${s.pity} pity</div>
 ${s.known&&!hist.demo?btn(s.kind,'Use pity in calculator','calc','outline'):''}
 <h3>Luck comparison</h3>
 ${l?`<p>After the first five-star you got <b>${l.observed} in ${l.pulls} wishes</b>. The middle 95% of 12,000 model runs got <b>${l.lower}–${l.upper}</b>. ${(l.below*100).toFixed(1)}% got fewer and ${(l.tied*100).toFixed(1)}% tied.</p>`:'Need an observed five-star followed by more pulls.'}
 <p class="hint">${s.mean?s.mean.toFixed(1)+' wishes per completed interval. ':''}${s.cycles<5?'Small sample. ':''}The model includes the unfinished last wait and excludes the unknown first wait. A selected history may be biased. This cannot predict future luck.</p>
 ${s.drops.slice(-15).reverse().map(x=>`<div class="split">${esc(x.name)}<b>${x.wait??'Unknown'}</b></div>`).join('')}</div>`
 }).join('')}</div>`
 for(const k of ['character','weapon'])if($('#'+k))$('#'+k).onclick=()=>{d.kind=k;d[k].pity=hist[k].pity;go('calculator');toast('Pity copied. Check your guarantee settings.')}
}
function boot(){
 if(location.hash)try{d=readFragment(location.hash)}catch{toast('Invalid plan link.')}
 render()
}
window.onhashchange=boot
boot()

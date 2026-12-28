import {state,integer} from './chain.js'
import {schedule,label} from './plan.js'

export function initial(){
  return {
    view:'calculator',kind:'character',copies:{character:1,weapon:1},
    names:{character:'Anastasya',weapon:'Silverdawn'},
    wallet:{fates:20,gems:12800},
    character:{pity:30,guaranteed:false,losses:0},weapon:{pity:0,guaranteed:false,fate:0},
    daily:0,reserve:0,
    targets:[
      {kind:'character',name:'Anastasya',priority:8,days:0,gems:0,fates:0},
      {kind:'character',name:'Danica',priority:5,days:0,gems:0,fates:0}
    ],example:true
  }
}

// Construct, never merge, an allow-listed plan. No wish records, filenames,
// account identifiers, timestamps, outcomes or arbitrary properties survive.
export function clean(raw){
  if(!raw||typeof raw!=='object'||!['calculator','planner','history'].includes(raw.view)
     ||!['character','weapon'].includes(raw.kind)) throw Error('Invalid plan settings.')
  const result=initial()
  const plan=schedule(raw)
  const {kind,view,daily,reserve}=raw
  result.kind=kind
  result.view=view==='planner'?view:'calculator'
  result.wallet={fates:raw.wallet.fates,gems:raw.wallet.gems}
  result.daily=daily
  result.reserve=reserve
  for(const k of ['character','weapon']){
    result.names[k]=label(raw.names[k])
    result.copies[k]=integer(raw.copies[k],1,k==='character'?7:5,'Copies')
    const {pity,guaranteed,losses,fate}=state(k,raw[k])
    result[k]={pity,guaranteed,...(k==='character'?{losses}:{fate})}
  }
  result.targets=plan.rows.map(({kind,name,priority,days,fates,gems})=>({kind,name,priority,days,fates,gems}))
  result.example=raw.example===true && JSON.stringify(result.targets)===JSON.stringify(initial().targets)
  return result
}
export function serialize(data){ return JSON.stringify({pitypal:1,plan:clean(data)}) }
export function parsePlan(text){
  if(typeof text!=='string'||text.length>16000) throw Error('This plan is too large.')
  const obj=JSON.parse(text)
  if(obj?.pitypal!==1) throw Error('Unsupported plan version.')
  return clean(obj.plan)
}
export function fragment(data){
  const bytes=new TextEncoder().encode(serialize(data))
  return '#plan='+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function readFragment(hash){
  if(!/^#plan=[0-9a-zA-Z_-]{1,12000}$/.test(hash)) throw Error('Invalid plan link.')
  const binary=atob(hash.slice(6).replaceAll('-','+').replaceAll('_','/'))
  return parsePlan(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,s=>s.charCodeAt(0))))
}

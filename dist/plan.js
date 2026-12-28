import {chains,state,integer,changeEvent} from './chain.js'
import {gemsPerWish,official} from './rules.js'

export const maxTargets=6
export const weaponCount=chains.weapon.states.length
export const cPool=chains.character,wPool=chains.weapon
export function budget({fates=0,gems=0}={}){
  integer(fates,0,99999,'Fates')
  integer(gems,0,9999999,'Primogems')
  return {wishes:fates+Math.floor(gems/gemsPerWish),left:gems%gemsPerWish}
}
export function label(value){
  if(typeof value!=='string'||!value.trim()||value.length>40||/[\u0000-\u001f\u007f]/.test(value))
    throw Error('Enter a target name of 1 to 40 characters.')
  return value.trim()
}

// Each row is an ordered chance to earn one copy. Its income has arrived
// before that decision, i.e. the player can wait until the banner deadline.
export function schedule({wallet={},character={},weapon={},targets,daily=0,reserve=0}){
  if(!Array.isArray(targets)) throw Error('Add a target first.')
  integer(targets.length,1,maxTargets,'Targets')
  integer(daily,0,9999,'Daily Primogems')
  const start=budget(wallet)
  integer(reserve,0,start.wishes,'Reserved wishes')
  let left=start.left,available=start.wishes-reserve,day=0
  const rows=targets.map(({kind,name,days=0,fates=0,gems=0,priority=1})=>{
    if(!['character','weapon'].includes(kind)) throw Error('Choose Character or Weapon.')
    integer(days,0,1000,'Days')
    integer(priority,1,10,'Priority')
    integer(gems,0,999999,'Bonus Primogems')
    integer(fates,0,9999,'Extra fates')
    day+=days
    const stash=left+days*daily+gems
    const gain=fates+Math.floor(stash/gemsPerWish)
    left=stash%gemsPerWish
    available+=gain
    return {kind,name:label(name),days,priority,gems,fates,day,gain,available,left}
  })
  const c=state('character',character), w=state('weapon',weapon)
  // Only a first-row weapon can be on the currently charted course.
  const initialW=rows[0].kind==='weapon'?w:changeEvent(w)
  let needsC=false,needsW=false,remaining=0,points=0
  for(let i=rows.length-1;i>=0;i--){
    const a=rows[i]
    needsC ||= a.kind==='character'
    needsW ||= a.kind==='weapon'
    remaining+=2*official[a.kind].hard
    points+=a.priority
    Object.assign(a,{needsC,needsW,remaining,points,isC:a.kind==='character'})
  }
  return {rows,c:c.id,w:initialW.id,points,reserve,start,daily,available,left}
}

const expiry=wPool.states.map(s=>changeEvent(s).id)
export function advanceWeapon(row,w){ return row.isC ? w : expiry[w] }

// Merge equal states at each total spend. A second mass tracks the event
// "all targets so far", avoiding a false independence assumption.
function add(layer,i,c,w,mass,all,arrival){
  const key=c*weaponCount+w
  const map=layer[i]
  let value=map.get(key)
  if(!value){value={c,w,mass:0,all:0,arrival:0}; map.set(key,value)}
  value.mass+=mass
  value.all+=all
  value.arrival+=arrival
}
export function evaluate(plan,shouldPull=()=>true){
  const {rows,c,w}=plan, count=rows.length
  const stats=rows.map(()=>({chance:0,spent:0,attempt:0,stop:0}))
  let all=0,total=0,expectedSpent=0,score=0
  const fresh=()=>Array.from({length:count+1},()=>new Map())
  let layer=fresh()
  add(layer,0,c,w,1,1,1)
  for(let n=0;;n++){
    const next=fresh()
    let another=false
    for(let i=0;i<count;i++){
      const row=rows[i],stat=stats[i]
      for(const node of layer[i].values()){
        const {c,w,mass,arrival}=node
        if(n>=row.available||!shouldPull(i,n,c,w)){
          stat.stop+=mass
          add(layer,i+1,c,advanceWeapon(row,w),mass,0,mass)
          continue
        }
        another=true
        stat.attempt+=arrival
        stat.spent+=mass
        const moves=row.isC?cPool.rows[c]:wPool.rows[w]
        for(const t of moves){
          const x=mass*t.p, a=node.all*t.p
          const afterC=row.isC?t.next.id:c, afterW=row.isC?w:t.next.id
          if(t.hit) stat.chance+=x
          add(next,i+Number(t.hit),afterC,t.hit?advanceWeapon(row,afterW):afterW,x,a,t.hit?x:0)
        }
      }
    }
    for(const end of layer[count].values()){
      all+=end.all
      total+=end.mass
    }
    if(!another) break
    layer=next
  }
  if(Math.abs(total-1)>1e-8) throw Error('Plan probability mass mismatch.')
  stats.forEach((s,i)=>{score+=s.chance*rows[i].priority; expectedSpent+=s.spent})
  return {stats,all,score,expectedSpent,expectedLeft:plan.available+plan.reserve-expectedSpent}
}

import {official,hazard} from './rules.js'

const limit=official.character.forcedAfterLosses
export function integer(n,min,max,field) {
  if(!Number.isInteger(n) || n<min || n>max) throw RangeError(field+' must be a whole number from '+min+' to '+max+'.')
  return n
}

// Every state belongs to a specific pool. A loss is recorded immediately,
// including when the corresponding promotional guarantee is still pending.
export function state(kind,{pity=0,guaranteed=false,losses=guaranteed&&kind==='character'?1:0,fate=0}={}) {
  if(!['character','weapon'].includes(kind) || typeof guaranteed!=='boolean') throw TypeError('Invalid pool or guarantee')
  integer(pity,0,official[kind].hard-1,'Pity')
  integer(losses,guaranteed&&kind==='character'?1:0,kind==='character'?limit:0,'Consecutive losses')
  integer(fate,0,kind==='weapon'?official.weapon.fateCap:0,'Fate Points')
  const group=kind==='character' ? losses+(guaranteed?limit:0) : Number(guaranteed)+2*fate
  return Object.freeze({kind,pity,guaranteed,losses,fate,id:group*official[kind].hard+pity})
}

export function changeEvent(s) {
  return s.fate ? state(s.kind,{...s,fate:0}) : s
}

// Conditional on a five-star. Weapon calculations always chart the target.
export function fiveStar(s) {
  const {kind,guaranteed:g,losses:l,fate}=s
  const o=official[kind]
  const hit={event:'target',next:state(kind),hit:true}
  if(kind==='character'){
    if(g) return [{...hit,p:1,next:state(kind,{losses:l})}]
    if(l===limit) return [{...hit,p:1}]
    return [{...hit,p:o.promo},
      {event:'off',p:1-o.promo,hit:false,next:state(kind,{guaranteed:true,losses:l+1})}]
  }
  if(fate) return [{...hit,p:1}]
  const promo=g?1:o.promo
  const chosen=promo/o.featuredCount
  return [{...hit,p:chosen},
    {event:'other',p:promo-chosen,hit:false,next:state(kind,{fate:1})},
    ...g?[]:[{event:'off',p:1-promo,hit:false,next:state(kind,{fate:1,guaranteed:true})}]]
}

// Sparse rows, shared by the calculator and the finite-horizon planner.
function makeChain(kind) {
  const {hard}=official[kind]
  const groups=kind==='character'?2*limit+1:4
  const states=Array.from({length:hard*groups},(_,id)=>{
    const group=Math.floor(id/hard), pity=id%hard
    return state(kind,kind==='character'?
      {pity,guaranteed:group>limit,losses:group>limit?group-limit:group}:
      {pity,guaranteed:Boolean(group&1),fate:group>>1})
  })
  const rows=states.map(s=>{
    const q=hazard(kind,s.pity+1)
    const row=fiveStar(s).map(t=>({...t,p:t.p*q,next:states[t.next.id]}))
    if(q<1) row.unshift({event:'ordinary',hit:false,p:1-q,next:states[s.id+1]})
    return row
  })
  return {states,rows}
}
export const chains={character:makeChain('character'),weapon:makeChain('weapon')}
export function transitions(s){ return chains[s.kind].rows[s.id] }

// Longest allowed path in five-star events. No inferred hazard is used here.
export function guaranteeCost(start,copies=1){
  integer(copies,1,7,'Additional copies')
  const memo=new Map()
  function cost(s,n) {
    if(n===0) return 0
    const key=s.id*8+n
    if(!memo.has(key)) memo.set(key,official[s.kind].hard-s.pity+
      Math.max(...fiveStar(s).map(t=>cost(t.next,n-Number(t.hit)))))
    return memo.get(key)
  }
  return cost(start,copies)
}

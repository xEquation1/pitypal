import test from 'node:test'
import assert from 'node:assert/strict'
import {chains,transitions,state,changeEvent,guaranteeCost} from '../dist/chain.js'
const c=opts=>state('character',opts), w=opts=>state('weapon',opts)
const take=(s,event)=>transitions(s).find(t=>t.event===event).next
test('all states have normalized positive rows and valid successors',()=>{
 for(const {states,rows} of Object.values(chains)) states.forEach((s,i)=>{
  assert.equal(s.id,i)
  assert.ok(Math.abs(rows[i].reduce((p,t)=>p+t.p,0)-1)<1e-14)
  for(const t of rows[i]){
   assert.ok(t.p>0 && t.p<=1)
   assert.equal(t.next,states[t.next.id])
   assert.equal(t.next.pity,t.event==='ordinary'?s.pity+1:0)
  }
 })
})
test('character loss, banner switch, forced Radiance and reset',()=>{
 let s=c({pity:89})
 assert.deepEqual(transitions(s).map(t=>t.p),[.5,.5])
 for(let i=1;i<=3;i++){
   s=changeEvent(take(s,'off'))
   assert.equal(s.guaranteed,true)
   assert.equal(s.losses,i)
   s=take(s,'target')
   assert.equal(s.losses,i)
 }
 assert.equal(guaranteeCost(s),90)
 assert.deepEqual(take(s,'target'),c())
 assert.deepEqual(take(c({losses:2}),'target'),c())
})
test('weapon target, other featured, standard and Fate Point expiry are different',()=>{
 const s=w({pity:79})
 assert.deepEqual(transitions(s).map(t=>t.p),[.375,.375,.25])
 const a=take(s,'other'), b=take(s,'off')
 assert.equal(guaranteeCost(a),80)
 assert.equal(guaranteeCost(b),80)
 assert.deepEqual(take(b,'target'),w())
 assert.deepEqual(changeEvent(a),w())
 assert.deepEqual(changeEvent(take(b,'ordinary')),w({pity:1,guaranteed:true}))
 assert.deepEqual(transitions(w({pity:79,guaranteed:true})).map(t=>t.p),[.5,.5])
})
test('worst-case path respects forced hits, copies and current pity',()=>{
 assert.equal(guaranteeCost(c({pity:40})),140)
 assert.equal(guaranteeCost(c({guaranteed:true,pity:89})),1)
 assert.equal(guaranteeCost(c(),4),630)
 assert.equal(guaranteeCost(w({guaranteed:true})),160)
 assert.equal(guaranteeCost(w({fate:1,pity:10}),2),230)
})
test('invalid states are rejected',()=>{
 for(const f of [()=>c({pity:90}),()=>w({pity:80}),()=>w({pity:-1}),()=>c({fate:1}),()=>w({fate:2}),()=>c({guaranteed:true,losses:0}),()=>c({losses:4})]) assert.throws(f)
})

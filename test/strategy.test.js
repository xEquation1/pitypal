import test from 'node:test'
import assert from 'node:assert/strict'
import {schedule} from '../dist/plan.js'
import {optimise,policy} from '../dist/strategy.js'
import {transitions,state,changeEvent,chains} from '../dist/chain.js'
import {distribution,chance} from '../dist/odds.js'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const c={kind:'character',name:'A'},w={kind:'weapon',name:'W'}

// Exhaust the actual decision tree for tiny budgets. No state merging,
// precomputed decisions, backward arrays or budget pruning.
function exhaustive({rows,c:ci,w:wi}){
 function solve(i,n,a,b){
  if(i===rows.length) return 0
  const row=rows[i]
  const save=solve(i+1,n,a,row.isC?b:changeEvent(b))
  if(n>=row.available) return save
  let pull=0
  for(const step of transitions(row.isC?a:b)){
    const x=row.isC?step.next:a,y=row.isC?b:step.next
    pull+=step.p*(step.hit ? row.priority+solve(i+1,n+1,x,changeEvent(y)) : solve(i,n+1,x,y))
  }
  return Math.max(pull,save)
 }
 return solve(0,0,chains.character.states[ci],chains.weapon.states[wi])
}
test('Markov DP equals exhaustive mixed trees with changed deadlines and guarantees',()=>{
 for(const order of [[c,c],[w,w],[w,c,w],[c,w,c],[w,w,c],[c,c,w,c]]){
   const p=schedule({wallet:{fates:3},character:{pity:88,losses:2},weapon:{pity:78},targets:order.map((r,i)=>({...r,priority:(i+1)*2,fates:i===1?1:0}))})
   close(policy(p).value,exhaustive(p))
 }
})
test('for one target value is priority times the CDF',()=>{
 for(const k of [w,c]){
  const p=schedule({wallet:{fates:80},targets:[{...k,priority:7}]})
  close(policy(p).value,7*chance(distribution(state(k.kind)),80))
 }
})
test('skips a low priority when one guaranteed wish would consume everything',()=>{
 const r=optimise(schedule({character:{guaranteed:true,pity:89},wallet:{fates:1},targets:[c,{...c,priority:10}]}))
 assert.equal(r.guide.skip,1)
 close(r.best.score,10)
 close(r.baseline.score,1)
})
test('an interior stopping rule can beat both pulling to depletion and skipping',()=>{
 const p=schedule({wallet:{fates:100},targets:[{...c,priority:3},{...c,priority:6}]})
 const r=optimise(p)
 assert.equal(r.guide.limit,20)
 assert.equal(r.guide.branches[0].extra,19)
 assert.ok(r.best.score>r.baseline.score)
 assert.ok(r.best.score>6*chance(distribution(state('character')),100))
 close(r.best.stats[0].chance,chance(distribution(state('character')),20))
})
test('no budget and abundant budget give the expected policies',()=>{
 const p=fates=>schedule({wallet:{fates},targets:[w,c]})
 assert.equal(optimise(p(0)).guide.skip,2)
 const r=optimise(p(340))
 close(r.best.all,1)
 close(r.best.score,2)
 assert.ok(r.guide.branches.some(x=>x.event==='off' && x.extra===80))
})

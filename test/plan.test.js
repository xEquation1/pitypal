import test from 'node:test'
import assert from 'node:assert/strict'
import {schedule,evaluate,budget} from '../dist/plan.js'
import {distribution,chance} from '../dist/odds.js'
import {state} from '../dist/chain.js'
const c={kind:'character',name:'A'}, w={kind:'weapon',name:'Bow'}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b)
test('calendar adds only incremental income, rolls loose gems forward, protects reserve',()=>{
 const p=schedule({wallet:{gems:150,fates:10},reserve:2,daily:60,targets:[{...c,days:1,fates:2},{...w,days:2,gems:160},c]})
 assert.deepEqual(p.rows.map(x=>[x.day,x.available,x.gain,x.left]),[[1,11,3,50],[3,13,2,10],[3,13,0,10]])
 const e=evaluate(p,()=>false)
 close(e.expectedLeft,15)
 assert.equal(e.score,0)
 assert.equal(e.all,0)
 assert.deepEqual(budget({gems:159}),{wishes:0,left:159})
})
test('sequential character goals match the multi-copy chain',()=>{
 const p=schedule({wallet:{fates:135},targets:[c,{...c,name:'B',priority:4}]})
 const e=evaluate(p)
 const first=chance(distribution(state('character')),135)
 const both=chance(distribution(state('character'),2),135)
 close(e.all,both)
 close(e.stats[1].chance,both)
 close(e.score,first+4*both)
})
test('miss carries into the second character while spent wishes stay spent',()=>{
 const e=evaluate(schedule({wallet:{fates:1},character:{pity:89},targets:[c,{...c,fates:1}]}))
 close(e.stats[1].chance,.5*.006+.5*.003)
 close(e.all,.5*.003)
 close(e.expectedSpent,2)
})
test('a spent path expires while ordinary weapon guarantee survives',()=>{
 const p=schedule({wallet:{fates:1},weapon:{pity:79},targets:[w,{...w,fates:1}]})
 close(evaluate(p).stats[1].chance,.007*(.75*.375+.25*.5))
 const later=schedule({wallet:{fates:1},weapon:{pity:79,fate:1},targets:[c,w]})
 close(evaluate(later,i=>i===1).stats[1].chance,.375)
})
test('zero wishes today can still fund future banners',()=>{
 const e=evaluate(schedule({targets:[c,{...w,fates:160}]}))
 close(e.stats[0].attempt,0)
 close(e.stats[1].chance,1)
 close(e.all,0)
})
test('no silent invalid currency, priority or pool coercions',()=>{
 for(const p of [{targets:[]},{targets:[{...w,days:-1}]},{targets:[{...c,priority:11}]},{targets:[w],reserve:1},{targets:[w],wallet:{gems:1.2}},{targets:[{...c,kind:'standard'}]}]) assert.throws(()=>schedule(p))
})

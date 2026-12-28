import test from 'node:test'
import assert from 'node:assert/strict'
import {state} from '../dist/chain.js'
import {chance,distribution,simulate,compare,quantile} from '../dist/odds.js'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' vs '+b)
test('two-pull worked example, zero, cap and threshold inversion',()=>{
 const d=distribution(state('character',{pity:89}))
 assert.equal(chance(d,0),0)
 close(chance(d,1),.5)
 close(chance(d,2),.503)
 assert.equal(chance(d,500),1)
 assert.equal(quantile(d,.5),1)
 assert.equal(quantile(d,1),91)
 assert.throws(()=>chance(d,-1))
})
test('guaranteed early character CDF is geometric',()=>{
 const d=distribution(state('character',{guaranteed:true}))
 for(let i=0;i<=73;i++) close(d.cdf[i],1-.994**i)
})
test('fresh weapon, promotional guarantee and path cases',()=>{
 for(const [params,p] of [[{},.375],[{guaranteed:true},.5],[{fate:1},1]]){
  const d=distribution(state('weapon',{...params,pity:79}))
  close(chance(d,1),p)
  close(chance(d,2),p+(1-p)*.007)
 }
})
test('all CDFs are monotone and preserve mass, including max copies',()=>{
 for(const k of ['character','weapon']) for(const copies of [1,2,5,7]){
  const d=distribution(state(k),copies)
  close(d.pmf.reduce((x,y)=>x+y),1)
  assert.ok(d.cdf.every((x,n)=>!n || x>=d.cdf[n-1] && x<=1))
  close(d.cdf.slice(0,-1).reduce((x,y)=>x+1-y,0),d.mean)
  assert.equal(d.cdf[copies-1],0)
 }
})
for(const [kind,initial,copies] of [
 ['character',{},1],['weapon',{},1],['weapon',{guaranteed:true,pity:59},2],
 ['character',{pity:73,guaranteed:true,losses:3},3],['weapon',{fate:1,pity:79},1]
]) test('independent Monte Carlo vs full distribution '+kind+' x'+copies+' at pity '+(initial.pity||0),()=>{
 const s=state(kind,initial)
 const exact=distribution(s,copies),mc=simulate(s,copies,60000,20261228)
 const check=compare(exact,mc,.001)
 assert.ok(check.within,JSON.stringify(check))
})

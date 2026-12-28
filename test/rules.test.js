import test from 'node:test'
import assert from 'node:assert/strict'
import {official,community,sources,hazard} from '../dist/rules.js'
test('every rate table has references, valid support and increasing hazard',()=>{
 for(const k of ['character','weapon']){
  for(const r of [...official[k].refs,...community[k].refs]) assert.equal(new URL(sources[r][1]).protocol,'https:')
  let p=0
  for(let n=1;n<official[k].hard;n++){
    const q=hazard(k,n)
    assert.ok(q>0 && q>=p && q<1)
    p=q
  }
  assert.equal(hazard(k,official[k].hard),1)
  assert.throws(()=>hazard(k,0))
 }
})
test('ramp boundaries and published rates remain distinct',()=>{
 for(const [k,n,p] of [['character',73,.006],['character',74,.066],['character',89,.966],['weapon',62,.007],['weapon',63,.077],['weapon',73,.777],['weapon',74,.812],['weapon',79,.987]])
  assert.ok(Math.abs(hazard(k,n)-p)<1e-12)
 assert.equal(official.character.promo,.5)
 assert.equal(official.character.consolidatedPromo,.55)
 assert.equal(official.weapon.fateCap,1)
})

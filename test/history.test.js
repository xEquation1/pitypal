import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseHistory,report,comparison} from '../dist/history.js'

test('template, two pools, first interval excluded, unfinished interval retained',()=>{
 const r=report(readFileSync('dist/example.csv','utf8'))
 assert.equal(r.character.mean,4)
 assert.equal(r.character.luck.pulls,5)
 assert.equal(r.character.luck.observed,1)
 assert.equal(r.character.pity,1)
 assert.equal(r.weapon.pity,1)
 assert.equal(r.weapon.mean,null)
 assert.equal(r.weapon.luck.observed,0)
})
test('UIGF v4, descending 19-digit IDs, same time, pooled 400 and 301',()=>{
 const list=['400','301','301','302','200'].map((type,i)=>({id:String(2100000000000000004n-BigInt(i)),time:'2026-01-01 02:03:04',rank_type:i===1?'5':'3',gacha_type:type}))
 const r=report(JSON.stringify({hk4e:[{uid:'private',list}]}))
 assert.equal(r.skipped,1)
 assert.equal(r.character.pity,1)
 assert.equal(r.weapon.known,false)
 assert.equal(r.weapon.luck,null)
 assert.ok(!JSON.stringify(r).includes('private'))
})
test('UIGF v3, CSV quoting and duplicate suppression',()=>{
 const csv='\ufeffid,banner,rarity,name\r\n2,character,5,"a, ""b""\nc"\r\n1,301,3,d\r\n1,301,3,d'
 const r=report(csv)
 assert.equal(r.duplicates,1)
 assert.equal(r.character.drops[0].name,'a, "b"\nc')
 assert.equal(parseHistory('{"list":[{"id":"10","gacha_type":"302","rank_type":"5"}]}').weapon.length,1)
})
test('invalid import rejects unsafe numeric IDs, ambiguous histories and impossible gaps',()=>{
 const a='id,banner,rarity\n'
 for(const input of ['',a+'1,301,5\n1,301,3',a+'1,301,2',a+'1,301,"3',a+'1,999,4',a+'1,200,3',
   '{"hk4e":[{},{}]}','[{"id":9007199254740999,"banner":"301","rarity":"5"}]',
   '[{"id":1,"gacha_type":"301","item_id":"123"}]',
   a+Array.from({length:80},(_,i)=>i+',302,3').join('\n')]) assert.throws(()=>report(input))
})
test('model reference is reproducible, respects caps and reports ties',()=>{
 const r=comparison('character',90,1)
 assert.equal(r.lower,1)
 assert.equal(r.below,0)
 assert.ok(r.tied>0 && r.tied<1)
 assert.deepEqual(r,comparison('character',90,1))
})

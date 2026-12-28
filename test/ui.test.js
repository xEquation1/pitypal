import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initial,fragment,readFragment,serialize,parsePlan} from '../dist/session.js'
import {esc,pct} from '../dist/ui.js'
import {readFileSync} from 'node:fs'
test('links and files preserve Unicode, strip private data',()=>{
 const d=initial()
 d.names.character='夜&<Archer>'
 d.uid='private'
 d.targets[0].raw='private'
 d.history=['private']
 assert.ok(!serialize(d).includes('private'))
 assert.deepEqual(readFragment(fragment(d)),parsePlan(serialize(d)))
 assert.equal(readFragment(fragment(d)).names.character,d.names.character)
 assert.ok(!esc(d.names.character).includes('<'))
})
test('bad inputs and extreme probabilities',()=>{
 assert.throws(()=>readFragment('#plan=!'))
 const d=initial()
 d.wallet.gems=-5
 assert.throws(()=>fragment(d))
 assert.equal(pct(.99999),'>99.9%')
 assert.equal(pct(1,1,true),'100%')
})
test('static assets exist and modules load',async()=>{
 for(const f of ['index.html','logo.svg','horizon.webp','style.css','DMSans_400Regular.ttf','DMSans_700Bold.ttf'])assert.ok(readFileSync('dist/'+f).length)
 await import('../dist/history.js')
 await import('../dist/strategy.js')
})

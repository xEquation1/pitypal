import {readFileSync,statSync} from 'node:fs'
import {maxBytes,report} from '../dist/history.js'
const file=process.argv[2]
if(!file||statSync(file).size>maxBytes) throw Error('Pass one CSV or JSON file up to 12 MB.')
const data=report(readFileSync(file,'utf8'))
for(const kind of ['character','weapon']){
 const summary=data[kind]
 if(!summary) continue
 const {pulls,known,pity,mean,cycles,luck}=summary
 console.log({kind,pulls,pity:known?pity:'at least '+pity,completedIntervals:cycles,mean,luck})
}
console.log('Model reference only. Assumes contiguous records in numeric ID order. The first partial wait is excluded.')

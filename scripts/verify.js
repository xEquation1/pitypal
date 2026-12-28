import {state} from '../dist/chain.js'
import {distribution,simulate,compare} from '../dist/odds.js'
for(const pool of ['character','weapon']){
  const s=state(pool)
  const exact=distribution(s),mc=simulate(s,1,100000,7301)
  const stats=compare(exact,mc)
  console.log({pool,mean:exact.mean,median:exact.cdf.findIndex(x=>x>=.5),simulatedMean:mc.mean,...stats})
  if(!stats.within) process.exitCode=1
}

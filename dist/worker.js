import {schedule} from './plan.js'
import {optimise} from './strategy.js'
import {distribution,simulate,compare} from './odds.js'
import {state} from './chain.js'

self.onmessage=({data})=>{
  try{
    if(data.task==='strategy'){
      const plan=schedule(data.plan)
      self.postMessage({plan,...optimise(plan)})
    }else if(data.task==='simulation'){
      const s=state(data.kind,data.start)
      const exact=distribution(s,data.copies)
      const mc=simulate(s,data.copies)
      self.postMessage({mc,...compare(exact,mc)})
    }else throw Error('Unknown calculation')
  }catch(error){self.postMessage({error:error.message})}
}

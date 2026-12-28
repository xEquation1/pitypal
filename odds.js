import {chains,guaranteeCost,integer} from './chain.js'
import {official,hazard} from './rules.js'

function summary(pmf) {
  const cdf=new Float64Array(pmf.length)
  let mass=0,mean=0
  for(let n=1;n<pmf.length;n++){
    mass+=pmf[n]
    mean+=n*pmf[n]
    cdf[n]=Math.min(1,mass)
  }
  if(Math.abs(1-mass)>1e-10) throw Error('Probability mass did not sum to one')
  cdf[cdf.length-1]=1
  return {pmf,cdf,mean,cap:pmf.length-1}
}

export function chance(result,wishes) {
  integer(wishes,0,Number.MAX_SAFE_INTEGER,'Wishes')
  return result.cdf[Math.min(result.cap,wishes)]
}
export function quantile(result,level) {
  if(!(level>0&&level<=1)) throw RangeError('Invalid percentile')
  return level===1 ? result.cap : result.cdf.findIndex(x=>x>=level)
}

// Track only unfinished states. Every absorbing path contributes its mass
// exactly once, on the pull that delivers the last requested copy.
export function distribution(s,copies=1) {
  const cap=guaranteeCost(s,copies)
  const {rows}=chains[s.kind]
  const size=rows.length
  const pmf=new Float64Array(cap+1)
  let active=new Float64Array(copies*size),next=active.slice()
  active[s.id]=1
  for(let n=1;n<=cap;n++){
    next.fill(0)
    for(let j=0;j<copies;j++){
      const base=j*size
      for(let id=0;id<size;id++){
        const mass=active[base+id]
        if(mass===0) continue
        for(const t of rows[id]){
          const amount=mass*t.p
          if(t.hit && j+1===copies) pmf[n]+=amount
          else next[base+(t.hit?size:0)+t.next.id]+=amount
        }
      }
    }
    const prev=active
    active=next
    next=prev
  }
  return summary(pmf)
}

// Mulberry32. Only for reproducible sampling.
export function randomStream(seed) {
  return ()=>{
    seed=(seed+0x6d2b79f5)|0
    let t=Math.imul(seed^seed>>>15,seed|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return ((t^t>>>14)>>>0)/4294967296
  }
}

// Independent trial logic, with the same rate specification but no transition rows.
export function simulate(s,copies=1,trials=40000,seed=7301){
  integer(trials,1,1000000,'Trials')
  const {kind}=s, o=official[kind], cap=guaranteeCost(s,copies)
  const rng=randomStream(seed)
  const q=Array.from({length:o.hard},(_,i)=>hazard(kind,i+1))
  const counts=new Float64Array(cap+1)
  for(let trial=0;trial<trials;trial++){
    let {pity,guaranteed,losses,fate}=s
    let n=0,hits=0
    while(hits<copies){
      if(++n>cap) throw Error('Trial exceeded the guaranteed budget')
      if(rng()>=q[pity++]) continue
      pity=0
      if(kind==='character'){
        if(guaranteed){guaranteed=false; hits++}
        else if(losses===o.forcedAfterLosses || rng()<o.promo){losses=0; hits++}
        else {guaranteed=true; losses++}
      }else{
        const promoted=fate || guaranteed || rng()<o.promo
        const target=fate || (promoted && rng()<1/o.featuredCount)
        guaranteed=!promoted
        fate=target?0:1
        if(target) hits++
      }
    }
    counts[n]++
  }
  return {...summary(counts.map(n=>n/trials)),trials,seed}
}

// Two-sided Dvoretzky-Kiefer-Wolfowitz bound, simultaneous over all pull counts.
export function compare(exact,mc,alpha=.05){
  if(mc.cap!==exact.cap || !(alpha>0&&alpha<1)) throw RangeError('Mismatched distributions or invalid alpha')
  const error=exact.cdf.reduce((d,v,n)=>Math.max(d,Math.abs(v-mc.cdf[n])),0)
  const band=Math.sqrt(Math.log(2/alpha)/(2*mc.trials))
  return {error,band,within:error<=band}
}

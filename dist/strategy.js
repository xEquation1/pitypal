import {cPool,wPool,advanceWeapon,evaluate,weaponCount} from './plan.js'

const stride=cPool.states.length*weaponCount

// Compile a sparse acyclic graph. At fixed i, non-hits strictly increase the
// relevant id (either pity or guarantee group). Hits and stops advance i.
// A spent interval may include unreachable holes, which cost time but do not
// change a reachable value. Pool states with no future use are identified.
function graph(plan){
  const {rows}=plan, nrows=rows.length
  const key=(i,c,w)=>{
    const row=rows[i]
    return !row ? 0 : 1+i*stride+(row.needsC?c*weaponCount:0)+(row.needsW?w:0)
  }
  const length=nrows*stride+1
  const lo=new Int16Array(length).fill(32767),hi=new Int16Array(length).fill(-1)
  const rank=new Uint32Array(length)
  const initial=key(0,plan.c,plan.w)
  lo[initial]=hi[initial]=0
  let count=0,last=0
  function reach(dest,a,b) {
    if(!dest) return
    if(a<lo[dest]) lo[dest]=a
    if(b>hi[dest]) hi[dest]=b
  }
  function edges(i,k,visit){
    const row=rows[i], code=(k-1)%stride
    const c=Math.floor(code/weaponCount),w=code%weaponCount
    visit(key(i+1,c,advanceWeapon(row,w)),null)
    if(lo[k]>=row.available) return
    const moves=row.isC?cPool.rows[c]:wPool.rows[w]
    for(const t of moves){
      const a=row.isC?t.next.id:c, b=row.isC?w:t.next.id
      visit(key(i+Number(t.hit),a,t.hit?advanceWeapon(row,b):b),t)
    }
  }
  for(let i=0;i<nrows;i++){
    for(let k=i*stride+1;k<=(i+1)*stride;k++){
      if(hi[k]<0) continue
      rank[k]=++count
      last=Math.max(last,hi[k])
      edges(i,k,(dest,t)=>{
        if(!t) reach(dest,lo[k],hi[k])
        else reach(dest,lo[k]+1,Math.min(hi[k],rows[i].available-1)+1)
      })
    }
  }
  // Compact the graph so that the solve loop needs no map lookups.
  const m=count+1
  const stop=new Uint32Array(m), start=new Int16Array(m),end=new Int16Array(m)
  const reward=new Float64Array(m), offset=new Int32Array(m)
  const dest=new Uint32Array(m*4), prob=new Float64Array(m*4)
  const slices=[]
  let bits=0,index=0
  for(let i=0;i<nrows;i++){
    const first=index+1
    for(let k=i*stride+1;k<=(i+1)*stride;k++){
      if(!rank[k]) continue
      index=rank[k]
      start[index]=lo[k]
      end[index]=hi[k]
      offset[index]=bits-lo[k]
      bits+=hi[k]-lo[k]+1
      let pos=index*4
      edges(i,k,(d,t)=>{
        if(!t) stop[index]=rank[d]
        else {
          dest[pos]=rank[d]
          prob[pos++]=t.p
          if(t.hit) reward[index]=rows[i].priority*t.p
        }
      })
    }
    slices.push({first,final:index})
  }
  return {rank,key,count,last,initial,stop,start,end,reward,offset,dest,prob,slices,bits}
}

// n counts pulls spent across ALL deadlines. A pull reads V(n+1), a stop
// reads V(n) in the following row. Store two value layers and one action bit
// per subproblem. This avoids keeping a huge floating-point policy tree.
export function policy(plan){
  const {rank,key,count,last,initial,stop,start,end,reward,offset,dest,prob,slices,bits}=graph(plan)
  const choices=new Uint8Array(Math.ceil(bits/8))
  let current=new Float64Array(count+1),future=current.slice()
  for(let n=last;n>=0;n--){
    for(let i=slices.length-1;i>=0;i--){
      const {first,final}=slices[i],row=plan.rows[i]
      for(let r=first;r<=final;r++){
        if(n<start[r] || n>end[r]) continue
        const save=current[stop[r]]
        if(n>=row.available){ current[r]=save; continue }
        const pos=r*4
        const pull=reward[r]+prob[pos]*future[dest[pos]]+prob[pos+1]*future[dest[pos+1]]
          +prob[pos+2]*future[dest[pos+2]]+prob[pos+3]*future[dest[pos+3]]
        if(pull>save+1e-12){
          const bit=offset[r]+n
          choices[bit>>3]|=1<<(bit&7)
          current[r]=pull
        }else current[r]=save
      }
    }
    const swap=future
    future=current
    current=swap
  }
  function choose(i,n,c,w){
    const r=rank[key(i,c,w)]
    if(!r || n<start[r] || n>end[r]) throw Error('Decision outside the schedule')
    const bit=offset[r]+n
    return Boolean(choices[bit>>3] & (1<<(bit&7)))
  }
  return {value:future[rank[initial]],choose,subproblems:bits}
}

// A readable policy trace. Report how long to continue without any five-star,
// then a distinct contingent stop rule for each possible first miss.
export function guidance(plan,choose) {
  const {rows}=plan
  let i=0,c=plan.c,w=plan.w
  while(i<rows.length && !choose(i,0,c,w)){
    w=advanceWeapon(rows[i],w)
    i++
  }
  if(i===rows.length) return {skip:i,limit:0,branches:[]}
  const row=rows[i], pool=row.isC?cPool:wPool, start=row.isC?c:w
  const decide=(n,id)=>choose(i,n,row.isC?id:c,row.isC?w:id)
  const branches=[]
  let id=start,n=0
  while(decide(n,id)){
    const moves=pool.rows[id]
    n++
    for(const t of moves) if(!t.hit && t.event!=='ordinary'){
      let j=n,after=t.next.id
      while(decide(j,after)){
        j++
        const step=pool.rows[after].find(x=>x.event==='ordinary')
        if(!step) break
        after=step.next.id
      }
      branches.push({on:n,event:t.event,extra:j-n})
    }
    const step=moves.find(t=>t.event==='ordinary')
    if(!step) break
    id=step.next.id
  }
  return {skip:i,limit:n,branches}
}

export function optimise(plan){
  const solution=policy(plan)
  const best=evaluate(plan,solution.choose)
  if(Math.abs(solution.value-best.score)>1e-7) throw Error('Policy verification failed')
  const baseline=evaluate(plan)
  return {best,baseline,guide:guidance(plan,solution.choose),subproblems:solution.subproblems}
}

import {official,hazard} from './rules.js'
import {randomStream} from './odds.js'

export const maxBytes=12*1024*1024
// RFC-style cells with quoted commas, CRLF, embedded newlines and doubled quotes.
function readCSV(text){
  const rows=[]
  let row=[],cell='',quoted=false,closed=false
  for(let i=0;i<text.length;i++){
    const ch=text[i]
    if(quoted){
      if(ch==='"'){
        if(text[i+1]==='"'){cell+='"';i++}
        else {quoted=false;closed=true}
      }else cell+=ch
    }else if(ch===',' || ch==='\n'|| ch==='\r'){
      row.push(cell.trim())
      if(row.length>100) throw Error('Too many CSV columns.')
      closed=false
      cell=''
      if(ch!==','){
        if(row.some(Boolean)) rows.push(row)
        row=[]
        if(ch==='\r'&&text[i+1]==='\n') i++
      }
    }else if(ch==='"' && !cell && !closed) quoted=true
    else if(closed || ch==='"') throw Error('Check the quoting in your CSV.')
    else cell+=ch
    if(rows.length>50001) throw Error('Limit the export to 50,000 rows.')
  }
  if(quoted) throw Error('Unclosed CSV field.')
  if(row.length||cell||closed) rows.push([...row,cell.trim()])
  const keys=(rows.shift()??[]).map(k=>k.toLowerCase())
  if(keys.some(k=>!k)||new Set(keys).size!==keys.length) throw Error('Check the CSV column headings.')
  return rows.map((r,i)=>{
    if(r.length!==keys.length) throw Error('Wrong column count in record '+(i+1)+'.')
    return Object.fromEntries(keys.map((k,j)=>[k,r[j]]))
  })
}
function unpack(text){
  if(!/^[\[{]/.test(text)) return readCSV(text)
  let data
  try{data=JSON.parse(text)}catch{ throw Error('Invalid JSON. Use a complete export.') }
  if(Array.isArray(data)) return data
  if(Array.isArray(data.hk4e)){
    if(data.hk4e.length!==1) throw Error('Export one Genshin account at a time.')
    return data.hk4e[0]?.list
  }
  return data.list ?? data.data?.list
}
const aliases=new Map([
  ['301','character'],['400','character'],['character','character'],['character event wish','character'],
  ['character event wish-2','character'],['302','weapon'],['weapon','weapon'],['weapon event wish','weapon'],
  ...['100','200','500','standard','beginner','chronicled'].map(x=>[x,'ignore'])
])

export function parseHistory(input){
  if(typeof input!=='string'||input.length>maxBytes) throw Error('Choose a CSV or JSON file up to 12 MB.')
  const rows=unpack(input.replace(/^\uFEFF/,'').trim())
  if(!Array.isArray(rows)||!rows.length||rows.length>50000) throw Error('Expected 1–50,000 wish records.')
  const map=new Map(), accounts=new Set()
  let skipped=0,duplicates=0
  for(const [i,r] of rows.entries()){
    const where='Record '+(i+1)+'. '
    if(!r||typeof r!=='object') throw Error(where+'Expected a wish record.')
    if(r.uid!=null) accounts.add(String(r.uid))
    if(accounts.size>1) throw Error('Export one account at a time.')
    const kind=aliases.get(String(r.gacha_type??r.uigf_gacha_type??r.banner??r.kind).toLowerCase().trim())
    if(!kind) throw Error(where+'Unknown banner. Use character, weapon, 301, 400 or 302.')
    if(kind==='ignore'){skipped++; continue}
    if(typeof r.id==='number'&&!Number.isSafeInteger(r.id)) throw Error(where+'Quote long IDs in JSON to preserve their digits.')
    if(!/^\d{1,30}$/.test(String(r.id))) throw Error(where+'Use numeric wish IDs increasing from oldest to newest.')
    const id=BigInt(r.id)
    const rank=String(r.rank_type??r.rarity??r.rank)
    if(!/^[345]$/.test(rank)) throw Error(where+'Include rank_type or rarity (3, 4 or 5). Item IDs alone are insufficient.')
    if(r.count!==undefined&&String(r.count)!=='1') throw Error(where+'Use one row per wish.')
    const name=typeof r.name==='string'?r.name.slice(0,100):''
    const old=map.get(id)
    if(old){
      if(old.kind!==kind||old.rank!==rank||old.name!==name||old.time!==r.time||old.item!==r.item_id)
        throw Error(where+'Conflicting records with the same wish ID.')
      duplicates++
    }else map.set(id,{kind,rank,name,time:r.time,item:r.item_id})
  }
  if(!map.size) throw Error('No character or weapon event wishes found.')
  const result={character:[],weapon:[],duplicates,skipped}
  for(const id of [...map.keys()].sort((a,b)=>a<b?-1:a>b?1:0)){
    const {kind,rank,name}=map.get(id)
    result[kind].push({rank:Number(rank),name})
  }
  return result
}

// Compare equal-length windows starting immediately after an observed reset.
// Invert the five-star waiting-time CDF, including the unfinished final wait.
export function comparison(kind,pulls,observed,trials=12000){
  const rng=randomStream(713)
  const cdf=[0]
  let survival=1
  for(let i=1;i<=official[kind].hard;i++){
    survival*=1-hazard(kind,i)
    cdf.push(1-survival)
  }
  function draw(){
    let left=1,right=cdf.length-1
    const u=rng()
    while(left<right){
      const mid=(left+right)>>1
      if(cdf[mid]<=u) left=mid+1
      else right=mid
    }
    return left
  }
  const outcomes=new Uint32Array(trials)
  let below=0,tied=0,sum=0
  for(let j=0;j<trials;j++){
    let spent=0,count=0
    while((spent+=draw())<=pulls) count++
    outcomes[j]=count
    sum+=count
    if(count<observed) below++
    if(count===observed) tied++
  }
  outcomes.sort()
  return {pulls,observed,trials,mean:sum/trials,lower:outcomes[Math.ceil(.025*trials)-1],
    upper:outcomes[Math.ceil(.975*trials)-1],below:below/trials,tied:tied/trials}
}

export function analyse(kind,items){
  if(!items.length) return null
  const hard=official[kind].hard
  const drops=[]
  let since=0,first=null
  items.forEach(({rank,name},index)=>{
    since++
    if(rank===5){
      drops.push({name:name||'Unnamed five-star',wait:first===null?null:since})
      first??=index
      since=0
    }else if(since>=hard) throw Error('A '+kind+' gap exceeds hard pity. Check the record order and missing rows.')
  })
  const waits=drops.slice(1).map(d=>d.wait)
  const after=first===null?0:items.length-first-1
  return {kind,pulls:items.length,drops,known:first!==null,pity:since,cycles:waits.length,
    mean:waits.length?waits.reduce((x,y)=>x+y)/waits.length:null,
    luck:after>0?comparison(kind,after,waits.length):null}
}
export function report(text){
  const {character,weapon,duplicates,skipped}=parseHistory(text)
  return {character:analyse('character',character),weapon:analyse('weapon',weapon),duplicates,skipped}
}

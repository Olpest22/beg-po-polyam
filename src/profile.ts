import type {Course} from './course'

export function styleSample(q:Course,ticks:number){
  const {score,best,boostTicks,perfects,insane,caught,counters,blocks,fed,throws,spent}=q
  return {score,best,boostTicks,perfects,insane,caught,counters,blocks,fed,throws,spent,ticks}
}
type Sample=ReturnType<typeof styleSample>
export type Profile=Array<Sample|null>
export const styleKey=(level:number)=>'tetrad-style-v1-'+level
export function readSample(raw:string|null):Sample|null{
  if(!raw)return null
  try{
    const row=JSON.parse(raw)
    const fields=['score','best','boostTicks','perfects','insane','caught','counters','blocks','fed','throws','spent','ticks']
    return fields.every(k=>Number.isSafeInteger(row[k])&&row[k]>=0)?row:null
  }catch{return null}
}
export function recordFinish(profile:Profile,q:Course,ticks:number,metres:number,training:boolean){
  if(q.endless||training||q.training||metres<1000||q.mistakes||!q.ended)return null
  const sample=styleSample(q,ticks)
  profile[q.level-1]=sample
  return sample
}
export function totals(profile:Profile){
  const rows=profile.filter((r):r is Sample=>r!==null)
  const sum=(k:keyof Sample)=>rows.reduce((v,r)=>v+r[k],0)
  return {count:rows.length,score:sum('score'),best:Math.max(0,...rows.map(r=>r.best)),
    boostTicks:sum('boostTicks'),perfects:sum('perfects'),insane:sum('insane'),
    caught:sum('caught'),counters:sum('counters'),blocks:sum('blocks'),
    fed:sum('fed'),throws:sum('throws'),spent:sum('spent'),ticks:sum('ticks')}
}

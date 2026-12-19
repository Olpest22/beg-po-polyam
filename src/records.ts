import type {Settings} from './physics'

export type Stats={metres:number,score:number,combo:number,seconds:number}
export const blank:Stats={metres:0,score:0,combo:0,seconds:0}
export function recordKey(s:Settings,ink:boolean,level=1){
  const {risk,dynamic,speed,duration,push,buffer,minFlight,topSpeed,peak,coast}=s
  return 'tetrad-km-'+level+(level>=2?'-enemy-risk:':':')+ [risk,dynamic,speed,duration,push,buffer,minFlight,topSpeed,peak,coast,ink].join('-')
}
export function improve(old:Stats,now:Stats,training:boolean):Stats{
  if(training)return old
  return {
    metres:Math.max(old.metres,now.metres),
    score:Math.max(old.score,now.score),
    combo:Math.max(old.combo,now.combo),
    seconds:now.metres===1000&&(!old.seconds||now.seconds<old.seconds)?now.seconds:old.seconds
  }
}

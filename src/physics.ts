export const hz = 120
export const boostRange=90*18
// Continuous distance bonus, independent of the player's combo.
export function endlessSpeed(height:number){
  return 1+.30*(1-Math.exp(-Math.max(0,height/18-300)/3900))
}
export const left = 53, right = 337
export const defaults = { speed:330, duration:290, push:25, buffer:120, stretch:22, trail:240, ink:8,
  risk:1, dynamic:1, minFlight:150, topSpeed:160, peak:75, coast:2500, effects:100 }
export type Settings = typeof defaults

// Combo, milliseconds saved, extra vertical speed in percentage points.
const curve=[[0,0,0],[5,10,3],[10,25,8],[20,50,15],[30,75,25],[40,100,35],[50,125,50],[75,140,60]]
export function paceAt(combo:number,s:Settings){
  const x=Math.min(75,combo<=50?combo:50+25*(combo-50)/(s.peak-50))
  let i=1
  while(i<curve.length-1 && x>curve[i][0])i++
  const a=curve[i-1],b=curve[i],t=(x-a[0])/(b[0]-a[0])
  return {flight:(a[1]+t*(b[1]-a[1]))/140,run:(a[2]+t*(b[2]-a[2]))/60}
}

export class Run {
  tick = 0
  height = 0
  side = -1
  x = left
  contacts = 0
  combo = 0
  boost = 0
  private lastRisk?:number
  get boostLeft(){
    return Math.max(0,1-(this.height-(this.lastRisk??this.height))/boostRange)
  }
  multiplier = 1
  parasite = false
  shedAt = -1000
  shedX = 0
  stickyUntil = 0
  pace = 0
  perfect = -1000
  burst = -1000
  burstX = 0
  burstY = 0
  private early = 0
  flightMs(s:Settings){
    return s.duration-Math.max(0,s.duration-s.minFlight)*paceAt(this.pace,s).flight
  }
  award(points:number,s:Settings){
    const before=this.combo
    this.combo=Math.max(0,this.combo+points)
    if(s.risk&&points>0&&this.combo>=50)this.lastRisk=this.height
    if(before<50 && this.combo>=50 && s.dynamic){
      this.burst=this.tick;this.burstX=this.x;this.burstY=this.height
    }
  }
  private launch(s:Settings,offset:number){
    if(!s.risk && this.contacts && Math.abs(offset)<=6){
      this.award(1,s)
      this.perfect=this.tick
    }
    if(this.parasite){
      this.shedAt=this.tick
      this.shedX=this.x
      this.parasite=false
    }
    this.elapsed=0
    this.length=Math.round(this.flightMs(s)*hz/1000)
    this.curve=s.push/100
  }
  elapsed = 0
  length = 0
  curve = 0
  queued = false
  impact = -100
  get flying(){return this.length > 0}
  get progress(){return this.length ? this.elapsed / this.length : 0}

  tap(s:Settings,preview?:number){
    if(this.flying){
      const left=this.length-this.elapsed
      if(!this.queued && left<=Math.min(s.buffer*hz/1000,this.length*.42)){
        this.queued=true
        this.early=left
      }
      return
    }
    if(preview!==undefined){
      this.combo=preview
      this.pace=s.dynamic?Math.min(preview,s.peak):0
    }
    this.launch(s,preview===undefined?this.tick-this.impact:Infinity)
  }

  step(s:Settings, preview?:number,distanceSpeed=1){
    this.tick++
    if(s.risk&&s.dynamic&&preview===undefined&&this.combo>=50){
      this.lastRisk??=this.height
      if(this.boostLeft<=0){
        this.combo=this.boost=0
        this.burst=this.perfect=-1000
      }
    }else this.lastRisk=undefined
    const waiting=this.tick-this.impact
    if(!s.risk && !this.flying && waiting>24)this.combo=0
    if(preview!==undefined)this.combo=preview
    const target=s.dynamic?Math.min(this.combo,s.peak):0
    const change=target-this.pace
    this.pace=preview!==undefined||!s.dynamic?target:this.pace+Math.max(-s.peak*1000/(hz*s.coast),Math.min(change,.25))
    this.multiplier=distanceSpeed*(1+(s.topSpeed-100)*paceAt(this.pace,s).run/100)
    if(!this.flying&&(this.parasite||this.tick<this.stickyUntil))this.multiplier*=.72
    this.boost=Math.max(0,Math.min(1,this.boost+(target>=50?1/36:-1/72)))
    this.height += s.speed*this.multiplier / hz
    if(!this.flying) return false
    this.elapsed++
    const t = this.progress
    const fraction = t + this.curve*t*(1-t)
    this.x = this.side < 0 ? left+(right-left)*fraction : right-(right-left)*fraction
    if(this.elapsed < this.length) return false
    this.side *= -1
    this.contacts++
    this.impact = this.tick
    this.length = 0
    if(this.queued) this.launch(s,preview===undefined?-this.early:Infinity)
    if(preview!==undefined)this.combo=preview
    this.queued = false
    return true
  }
}

export class Clock {
  remainder = 0
  advance(ms:number,step:()=>void){
    this.remainder += Math.min(100,Math.max(0,ms))*hz
    while(this.remainder >= 1000-1e-7){
      this.remainder -= 1000
      step()
    }
  }
}

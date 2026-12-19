import type { Run } from './physics'

export const economy={drain:32,spacing:14,refill:9}
export type Balance=typeof economy
type Drop={x:number,y:number}
const lanes=[195,135,244,195,257,155,222,125]
const warmup=200*18

export class Reservoir {
  amount=100
  collected=0
  drops:Drop[]=[]
  splash?:Drop & {tick:number,gain:number}
  private next=15*18
  private index=0
  private spacing=0
  get dry(){return this.amount<=0}
  get density(){return Math.min(1,this.amount/65)}

  step(r:Run,previous:number,b:Balance){
    if(this.dry)return false
    if(this.spacing!==b.spacing){
      // Keep the approaching drop in place when tuning the spacing.
      this.spacing=b.spacing
      if(this.drops.length){
        this.index-=this.drops.length-1
        this.drops.length=1
        this.next=this.drops[0].y+b.spacing*18
      }else this.next=previous+Math.min(15,b.spacing)*18
    }
    while(this.next<r.height+560){
      this.drops.push({x:lanes[this.index++%lanes.length],y:this.next})
      this.next+=b.spacing*18
    }
    const easy=Math.max(0,Math.min(r.height,warmup)-Math.min(previous,warmup))
    this.amount-=(r.height-previous-.75*easy)*b.drain/1800
    while(this.drops.length && this.drops[0].y<r.height-90)this.drops.shift()
    const d=this.drops[0]
    if(d && Math.hypot(d.x-r.x,d.y-r.height)<=34+40*r.boost){
      this.drops.shift()
      const gain=Math.min(b.refill,100-this.amount)
      this.amount+=gain
      this.collected++
      this.splash={...d,tick:r.tick,gain}
      return true
    }
    if(this.amount<1e-8)this.amount=0
    return false
  }
}

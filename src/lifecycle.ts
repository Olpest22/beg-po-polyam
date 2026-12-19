// The run clock stops on impact. Keep the ink moving on the render clock.
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
const ink='#182e50'
type Context=CanvasRenderingContext2D

function spot(c:Context,x:number,y:number,r:number,angle=0,stretch=1){
  c.beginPath()
  c.ellipse(x,y,r*stretch,r,angle,0,Math.PI*2)
  c.fill()
}

function ribbon(c:Context,t:number){
  const wave=Math.sin(t*Math.PI)
  c.save()
  c.translate(9+72*t,9-33*wave+73*t*t)
  c.rotate(-.25+1.75*t+.3*Math.sin(9*t))
  c.fillStyle='#e04932'
  c.beginPath()
  c.moveTo(-7,-3)
  c.bezierCurveTo(-19,1,-22,18+wave*13,-42,12)
  c.lineTo(-36,20);c.lineTo(-41,24)
  c.bezierCurveTo(-19,29+wave*9,-16,7,-4,4)
  c.fill()
  c.fillStyle='#ad3224'
  c.fill(new Path2D('M-4 0 Q1 9 -10 19 L-3 17 0 24 Q9 12 4 0Z'))
  c.fillStyle='#f35839'
  spot(c,0,0,5,-.3,1.65)
  c.restore()
}

export class Life {
  private birth:number|undefined
  private launch:number|undefined
  private death:number|undefined

  spawn(c:Context,now:number,x:number,y:number,moving:boolean){
    this.birth??=now
    if(moving)this.launch??=now
    const t=clamp(Math.max((now-this.birth)/540,
      this.launch===undefined?0:.52+(now-this.launch)/210))
    if(t===1)return 1
    c.save();c.translate(x,y+8)
    c.fillStyle=ink
    for(let i=0;i<17;i++){
      const u=clamp((t-i%5*.036)/.6)
      const a=i*2.4+u*1.65
      const d=(1-u*u)*(34+i%6*11)
      c.globalAlpha=clamp((1-u)*5)*.9
      spot(c,Math.cos(a)*d*.72+Math.max(0,d-24)*.54,Math.sin(a)*d,
        1.4+i%4*.68,a,1+u*.9)
    }
    c.globalAlpha=1
    const pool=clamp(t*3)*clamp((.8-t)*5)
    if(pool>0)spot(c,0,0,13*pool,0,1.12)
    c.restore()
    const u=clamp((t-.24)/.76)
    return 1+(u-1)**3*2.8+(u-1)**2*1.8
  }

  disperse(c:Context,now:number,x:number,y:number,dry:boolean){
    this.death??=now
    const t=clamp((now-this.death)/720)
    c.save()
    c.translate(x,y);c.scale(x<195?1:-1,1)
    c.fillStyle=ink
    if(dry){
      // Fine dry flecks lift off the paper instead of leaving wet splashes.
      for(let i=0;i<58;i++){
        const u=clamp((t-i%7*.044)/.69)
        c.globalAlpha=(1-u)*.9
        spot(c,Math.sin(i*11)*15+u*(12+i%8*6),i%40-20-u*(35+i%12*6),1+i%3*.6)
      }
    }else{
      const spread=1-(1-clamp(t*3))**3
      c.globalAlpha=1-.76*spread
      spot(c,0,0,18-7*spread,0,1+.5*spread)
      for(let i=0;i<32;i++){
        const a=(i*.618%1-.5)*3.9
        const speed=48+(i*37%115)
        const u=clamp(t/(.43+i%6*.085))
        const travel=speed*u*(1-.46*u)
        const dx=Math.cos(a)*travel,dy=Math.sin(a)*travel+54*u*u
        c.globalAlpha=1-.67*u
        spot(c,dx,dy,(2+i%5*.84)*(1-.43*u),a,1+1.9*Math.sin(u*Math.PI))
      }
    }
    c.globalAlpha=1
    ribbon(c,1-(1-t)**2)
    c.restore()
    return 1-clamp(t/(dry?.48:.13))
  }
}

import type {Run,Settings} from './physics'
import {generateRoute} from './routes.ts'
// Coordinates are in the same 390 × 740 world as the runner.
export const finish=1000*18
export type Spike={x:number,y:number,dir:number,end:number}
export const pitch=48
// Signed metres from the start: negative is left, positive is right.
// Each group, regardless of length, counts as one decision for scoring.
const sections:number[][][]=[
  [[23],[-46],[69],[-92],[118],[137],[-160],[182]],
  [[-205,2],[228],[-245],[261,2],[-282,2],[-304],[320],[-336],[352],[-372,2]],
  [[403,4],[-429],[443],[-457],[476,3],[-501,4],[527],[-542],[557],[573,2]],
  [[-606],[619],[-632],[645],[-669,3],[690,2],[-709],[722],[735],[-749,4],[775],[-788]],
  [[810,2],[-826],[839],[-852],[-865,3],[887],[-900],[913,2],[-930,4],[956],[-969],[982]]
]
function build(groups:number[][][]){
 const spikes:Spike[]=[]
 for(const section of groups)for(const [m,count=1] of section){
  const y=Math.abs(m)*18,dir=m<0?1:-1
  spikes.push({x:dir===1?34:356,y,dir,end:y+(count-1)*pitch})
 }
 return spikes
}
export const spikes=build(sections)
const second=build([
  [[34],[-55],[74],[-93],[119],[-142,2],[165],[-181]],
  [[204],[-226],[247],[-269],[292]],
  [[-411,2],[430],[-487],[-541],[597]],
  [[-615],[632],[-684],[702],[-722],[778]],
  [[-856],[880,2],[-932],[989]]
])
const third=build([
 [[23],[-45],[66],[-86],[102],[-148],[193]],
 [[-251],[290],[-353],[441],[-475]],
 [[-540],[557],[-575],[591]],
 [[641],[-657],[731],[811],[982]]
])
// Signed positions indicate the wall. Mutants move down as the runner approaches.
const parasites=[-120,176,-274,374,-498,667,-741,828,936]
const mutants=[-620,690,760,791,-872,-957]
const crawlers=[...parasites,...mutants].sort((a,b)=>Math.abs(a)-Math.abs(b))
  .map(m=>({y:Math.abs(m)*18,x:m<0?53:337,mutant:mutants.includes(m)}))
const thirdWaves=[224,321,389,414,458,508,707,839,894,919]
const thirdShots=new Set([321,458,508,839,919])
// Attackers replace a spike group, leaving either wall available for dodging.
const ambushes=[333,380,461,518,574,659,748,829,910,969]
const shots=new Set([748,910,969])
// Extra attacks in gaps between the original walls, only in endless mode.
const extraDives=[12,106,192,258,802]
const extraShots=[355,941]
const swarm=[12,25,52,71,90,119,139,158,175,192,215,226,251,265,277,296,
  311,333,346,363,380,406,424,443,461,470,493,507,518,535,552,574,585,601,
  614,624,640,659,669,679,696,714,732,754,776,794,806,829,839,852,
  861,881,894,916,940,953,975,993]
export function flyerX(index:number,tick:number){
  const travel=index<2?0:index<10?32:index<30?59:83
  return 195+Math.sin(index*2.17+tick*(.019+index%3*.004))*travel
}
export const puddles=[-188,394,-589,798,-947]
export const depth=39,half=28
// A small circle around the torso. Ears, scarf and ink trail are harmless.
// Vertical clearance to the sloping edge or rounded tip of the expanded triangle.
const radius=11,edge=Math.hypot(depth,half)
function clearance(x:number,y:number,p:Spike){
  const dx=(x-p.x)*p.dir
  if(dx>depth+radius)return Infinity
  const limit=dx>depth+radius*half/edge
    ? Math.sqrt(Math.max(0,radius**2-(dx-depth)**2))
    : ((depth-dx)*half+radius*edge)/depth
  const nearest=p.y+Math.min(p.end-p.y,Math.max(0,Math.round((y-p.y)/pitch)*pitch))
  return Math.abs(y-nearest)-limit
}
export function touches(x:number,y:number,p:Spike){
  return clearance(x,y,p)<=0
}
export function grade(ms:number){
  if(ms<=35)return {label:'Insane',points:5}
  if(ms<=85)return {label:'Perfect',points:3}
  if(ms<=145)return {label:'Good',points:1}
  if(ms<=200)return {label:'Близко',points:0}
  return undefined
}
export class Course{
  readonly level:number
  get endless(){return this.level===0}
  private built=0
  private flyerOffset=0
  private routeSeed=0
  stage(height:number){return this.endless?Math.min(4,1+Math.floor(height/finish)):this.level}
  flyerPosition(index:number,tick:number){return flyerX(index+this.flyerOffset,tick)}
  readonly spikes:Spike[]
  readonly puddles:number[]
  readonly flyers:number[]
  caught=0
  target=0
  smash?:{x:number,y:number,tick:number,points:number}
  private wave=0
  attack?:{index:number,start:number,wall:number,x:number,from:number,progress:number,shooter:boolean,aimY:number}
  bullet?:{x:number,y:number,dx:number,dy:number,close?:boolean}
  private nearMutant=false
  enemyCombo=0
  private reward(r:Run,s:Settings,preview:boolean,label:string,points:number){
    if(!s.risk||preview)return
    r.award(points,s)
    this.enemyCombo+=points
    this.best=Math.max(this.best,r.combo)
    this.verdict={label,points,tick:r.tick,dir:-r.side,enemy:true}
  }
  fired=-1000
  blocked=-1000
  // Snapshots for drawing after collision processing has moved to the next enemy.
  passedCrawler?:{index:number,tick:number,bit:boolean}
  passedFlyer?:{index:number,tick:number,x:number,shooter:boolean,dive:boolean}
  private lastAttack?:NonNullable<Course['attack']>
  loose?:{tick:number,x:number,y:number,blocked:boolean}
  latchY=0
  canBlock(r:Run){
    return r.parasite&&this.attack?.shooter&&this.attack.wall===r.x&&this.attack.aimY>r.height
  }
  private aim(r:Run,s:Settings){
    const m=this.waves[this.wave],y=m*18
    if(!Number.isFinite(y))return
    const shooter=this.guns.has(m)
    const index=this.flyers.indexOf(shooter?y+108:y)
    if(!this.flyerVisible(index,r.height))return
    if(r.height>this.flyers[index]+32||this.target>index){
      this.lastAttack=this.attack
      this.wave++;this.attack=undefined;return
    }
    const distance=y-r.height
    const range=this.endless&&y>=3*finish?(shooter?450:500):(shooter?365:425)
    if(!this.attack&&distance<=Math.min(range,160+s.speed*r.multiplier*.55)){
      const from=this.flyerPosition(index,r.tick)
      this.attack={index,start:r.tick,wall:r.x<195?53:337,from,x:from,progress:0,shooter,aimY:y}
    }
    const a=this.attack
    if(!a)return
    if(a.shooter){
      // Lock the shot at release. A jump never redirects the projectile.
      if(!a.progress&&r.tick-a.start>=60&&distance<=s.speed*r.multiplier*.30){
        const ticks=Math.max(18,Math.round(distance*120/(s.speed*r.multiplier)))
        a.progress=1
        this.fired=r.tick
        this.bullet={x:a.x,y:this.flyers[index],dx:(a.wall-a.x)/ticks,dy:-108/ticks}
      }
      return
    }
    // Keep the original target and at least half a second of warning.
    const t=Math.max(0,Math.min(1,(r.tick-a.start-60)/18,(155-distance)/155))
    a.progress=t*t*(3-2*t)
    a.x=a.from+(a.wall-a.from)*a.progress
  }
  private shotHits(r:Run,s:Settings,practice:boolean,preview:boolean){
    const b=this.bullet
    if(!b||this.fired===r.tick)return false
    b.x+=b.dx;b.y+=b.dy
    if(b.x<34||b.x>356||b.y<r.height-32){
      if(b.close)this.reward(r,s,preview,'Уворот',3)
      this.bullet=undefined
      return false
    }
    const distance=Math.hypot(b.x-r.x,b.y-r.height)
    if(distance>20){
      if(distance<=56&&r.flying&&r.side===Math.sign(b.dx))b.close=true
      return false
    }
    this.bullet=undefined
    if(r.parasite){
      r.parasite=false
      this.blocks++
      this.blocked=r.tick
      this.loose={tick:r.tick,x:r.x,y:r.height,blocked:true}
      return false
    }
    this.lastHit=r.tick
    this.mistakes++
    if(!practice)this.ended='Попал под выстрел'
    return true
  }
  readonly crawlers:typeof crawlers
  private readonly waves:number[]
  private readonly guns:Set<number>
  crawler=0
  latched=-1000
  fed=0
  meal?:{tick:number,x:number,y:number,points:number,thrown:boolean,spent:number}
  private throwReady=-1000
  toss?:{tick:number,x:number,y:number,duration:number}
  private feedingTarget(r:Run){
    const e=this.crawlers[this.crawler]
    return !!e?.mutant&&e.y>=r.height&&e.y-r.height<=360
  }
  canFeed(r:Run){
    return r.parasite&&this.feedingTarget(r)
  }
  canThrow(r:Run){
    return this.canFeed(r)&&this.crawlers[this.crawler].x!==r.x
  }
  crawlerY(i:number,height:number){
    const e=this.crawlers[i]
    return e.y+(e.mutant?Math.max(-130,Math.min(130,(e.y-height)*.4)):0)
  }
  isGunner(i:number){
    if(this.endless)return this.guns.has(this.flyers[i]/18-6)
    return this.level===3&&this.guns.has(this.waves[i])
  }
  hostile(i:number){
    if(!this.endless)return this.level===3
    const m=this.flyers[i]/18
    return this.isGunner(i)||this.waves.includes(m)
  }
  flyerEntry(i:number){
    return this.level===3&&this.seed===undefined?(this.isGunner(i)?300:200)*18:-1000
  }
  flyerVisible(i:number,height:number){
    return height>=this.flyerEntry(i)
  }
  private crawl(r:Run,s:Settings,practice:boolean,preview:boolean){
    const e=this.crawlers[this.crawler]
    if(r.shedAt===r.tick-1){
      if(this.throwReady===r.shedAt){
        this.toss={tick:r.tick,x:r.shedX,y:r.height,duration:Math.min(20,Math.max(1,r.length-4))}
      }else this.loose={tick:r.tick,x:r.shedX,y:r.height,blocked:false}
    }
    if(!e)return
    const dy=this.crawlerY(this.crawler,r.height)-r.height
    if(this.toss&&r.tick-this.toss.tick<this.toss.duration)return
    if(this.toss||(this.canFeed(r)&&e.x===r.x&&dy<=84)){
      this.crawler++
      r.parasite=false
      this.fed++
      const spent=preview?0:r.combo
      this.meal={tick:r.tick,x:e.x,y:r.height+dy,points:this.toss?800:600,thrown:!!this.toss,spent}
      if(this.toss)this.throws++
      this.spent+=spent
      if(spent){
        this.best=Math.max(this.best,spent)
        r.combo=0
        r.burst=r.perfect=-1000
        this.verdict=undefined
        // Run.step eases the pace down without changing an active jump.
      }
      this.toss=undefined
      this.bonuses+=this.meal.points
      this.score+=this.meal.points
      return
    }
    if(dy < -46){
      this.passedCrawler={index:this.crawler,tick:r.tick,bit:false}
      if(this.nearMutant)this.reward(r,s,preview,'У самой пасти',5)
      this.nearMutant=false
      this.crawler++
      return
    }
    if(e.mutant&&r.flying&&r.elapsed===1&&dy>0&&dy<=90&&r.side===Math.sign(e.x-195)){
      this.nearMutant=true
    }
    if(Math.hypot(r.x-e.x,dy)>(e.mutant?36:24))return
    if(!e.mutant){
      if(r.flying)return
      this.crawler++
      this.latched=r.tick
      this.latchY=e.y
      r.parasite=true
      return
    }
    this.nearMutant=false
    this.passedCrawler={index:this.crawler,tick:r.tick,bit:true}
    this.crawler++
    this.mistakes++
    this.lastHit=r.tick
    if(!practice)this.ended='Поймал мутант'
    return true
  }
  readonly seed?:number
  constructor(level=1,seed?:number){
    this.level=level
    this.seed=seed
    if(this.endless){
      this.spikes=[];this.puddles=[];this.flyers=[];this.crawlers=[]
      this.waves=[];this.guns=new Set()
      this.routeSeed=seed??0
      this.extend()
      return
    }
    if(seed!==undefined){
      const route=generateRoute(level,seed)
      this.spikes=build([route.groups])
      this.waves=route.waves
      this.guns=route.guns
      this.flyers=route.flyers
      this.crawlers=route.crawlers
      this.puddles=route.puddles
      return
    }
    this.waves=level===3?thirdWaves:level===2?ambushes:[]
    this.guns=level===3?thirdShots:level===2?shots:new Set()
    this.crawlers=level===3?crawlers:[]
    this.spikes=level===3?third:level===2?second:spikes
    this.puddles=level===3?[]:level===2?[191,-393,600,-792]:puddles
    this.flyers=level===3?this.waves.map(m=>(m+(this.guns.has(m)?6:0))*18):level===2?swarm.map(m=>m*18):[]
  }
  // Absolute coordinates keep the camera, input buffer and in-flight jumps
  // continuous. Retire whole kilometres well behind the camera.
  private extend(){
    const start=this.built*finish,m=this.built*1000
    if(this.built>=2){
      const cut=start-finish
      const trim=<T>(a:T[],old:(item:T)=>boolean)=>{
        let n=0
        while(n<a.length&&old(a[n]))n++
        a.splice(0,n)
        return n
      }
      this.next-=trim(this.spikes,p=>p.y<cut)
      this.puddle-=trim(this.puddles,v=>Math.abs(v)*18<cut)
      this.wave-=trim(this.waves,v=>v*18<cut)
      for(const v of this.guns)if(v*18<cut)this.guns.delete(v)
      const removed=trim(this.flyers,v=>v<cut)
      this.flyerOffset+=removed
      this.target-=removed
      for(const a of [this.attack,this.lastAttack,this.passedFlyer])if(a)a.index-=removed
      if(this.passedFlyer&&this.passedFlyer.index<0)this.passedFlyer=undefined
      const bugs=trim(this.crawlers,e=>e.y<cut)
      this.crawler-=bugs
      if(this.passedCrawler){
        this.passedCrawler.index-=bugs
        if(this.passedCrawler.index<0)this.passedCrawler=undefined
      }
    }
    const mixed=this.built>=2?generateRoute(3,this.routeSeed,this.built>=3):undefined
    const fixed=mixed?undefined:new Course(this.built+1)
    const section=mixed??fixed!
    const obstacles=mixed?build([mixed.groups]):fixed!.spikes
    for(const p of obstacles)this.spikes.push({...p,y:p.y+start,end:p.end+start})
    for(const v of section.puddles)this.puddles.push(v+Math.sign(v)*m)
    for(const v of section.flyers)this.flyers.push(v+start)
    for(const e of section.crawlers)this.crawlers.push({...e,y:e.y+start})
    for(const v of mixed?.waves??fixed!.waves)this.waves.push(v+m)
    for(const v of mixed?.guns??fixed!.guns)this.guns.add(v+m)
    if(this.built===1){
      // Leave space around the new attackers so a passive blot cannot mask them.
      for(const v of [...extraDives,...extraShots]){
        const gun=extraShots.includes(v)
        this.waves.push(m+v)
        if(gun)this.guns.add(m+v)
        const y=(m+v+(gun?6:0))*18
        for(let i=this.flyers.length-1;i>=0;i--){
          if(Math.abs(this.flyers[i]-y)<8*18)this.flyers.splice(i,1)
        }
        this.flyers.push(y)
      }
      this.flyers.sort((a,b)=>a-b)
      this.waves.sort((a,b)=>a-b)
    }
    this.built++
    this.routeSeed=(Math.imul(this.routeSeed,1664525)+1013904223)>>>0
  }
  finale=false
  startFinale(r:Run){
    if(this.level<2)return
    this.finale=true
    this.training=true
    const start=this.level===3?578:710
    r.height=start*18
    this.next=this.spikes.findIndex(p=>p.y>r.height)
    this.target=this.flyers.findIndex(y=>y>r.height)
    this.wave=this.waves.findIndex(m=>m>start)
    this.crawler=this.crawlers.filter(e=>e.y<=r.height).length
    this.puddle=this.puddles.filter(m=>Math.abs(m)<=start).length
  }
  private hunt(r:Run,s:Settings,practice:boolean,preview:boolean){
    while(this.target<this.flyers.length&&this.flyers[this.target]<r.height-32){
      const index=this.target++
      const a=this.lastAttack?.index===index?this.lastAttack:undefined
      this.passedFlyer={index,tick:r.tick,x:a?.x??this.flyerPosition(index,r.tick),shooter:!!a?.shooter,dive:!!a&&!a.shooter}
    }
    const y=this.flyers[this.target]
    if(y===undefined)return
    const attacker=this.attack?.index===this.target?this.attack:undefined
    const reach=attacker&&r.flying?48:30
    if(Math.abs(y-r.height)>reach)return
    const x=attacker?.x??this.flyerPosition(this.target,r.tick)
    if(Math.hypot(r.x-x,r.height-y)>reach)return
    if(!r.flying){
      if(!attacker||attacker.shooter||attacker.progress===0)return
      this.lastHit=r.tick
      this.mistakes++
      this.passedFlyer={index:this.target,tick:r.tick,x,shooter:false,dive:true}
      this.target++
      this.attack=undefined;this.wave++
      if(!practice)this.ended='Атака кляксы'
      return true
    }
    const points=attacker?.shooter?500:attacker?400:200
    if(attacker&&!attacker.shooter){
      this.counters++
      this.reward(r,s,preview,'Контратака',5)
    }
    this.smash={x,y,tick:r.tick,points}
    if(attacker){this.attack=undefined;this.wave++}
    this.target++
    this.caught++
    this.bonuses+=points
    this.score+=points
  }
  next=0
  mistakes=0
  best=0
  score=0
  cleared=0
  bonuses=0
  counters=0
  blocks=0
  throws=0
  spent=0
  boostTicks=0
  perfects=0
  insane=0
  training=false
  key=''
  private puddle=0
  inkHit=-1000
  lostCombo=0
  private clear(combo:number,points=0){
    if(points===3)this.perfects++
    if(points===5)this.insane++
    this.cleared++
    this.bonuses+=points*50+(combo>=50?50:0)
    this.score=100*this.cleared+this.bonuses
    this.next++
  }
  lastHit=-1000
  ended=''
  private closest=Infinity
  verdict?:{label:string,points:number,tick:number,dir:number,enemy?:boolean}
  advance(r:Run,s:Settings,practice:boolean,preview:boolean){
    if(this.endless&&r.height>=this.built*finish-1080)this.extend()
    const {spikes,puddles}=this
    this.training ||= practice||preview
    if(s.dynamic&&r.combo>=50)this.boostTicks++
    if(this.endless||this.level>=2){
      if(this.crawl(r,s,practice,preview))return true
      if(this.canThrow(r))this.throwReady=r.tick
      this.aim(r,s)
      if(this.shotHits(r,s,practice,preview))return true
      if(this.hunt(r,s,practice,preview))return true
    }
    const mark=puddles[this.puddle]
    if(mark!==undefined){
      const offset=r.height-Math.abs(mark)*18
      if(offset>33)this.puddle++
      else if(offset>=-33&&(!r.flying||r.impact===r.tick)&&r.side===Math.sign(mark)){
        this.inkHit=r.tick
        this.lostCombo=preview?0:r.combo
        if(!preview){
          this.best=Math.max(this.best,r.combo)
          r.combo=0
          r.boost=0
          r.burst=r.perfect=-1000
          this.verdict=undefined
        }
        r.stickyUntil=r.tick+54
        this.puddle++
      }
    }
    const p=spikes[this.next]
    if(!p||!s.risk||preview)return this.update(r.x,r.height,r.combo,r.tick,practice)
    const gap=clearance(r.x,r.height,p)
    this.closest=Math.min(this.closest,1000*gap/(s.speed*r.multiplier))
    if(gap<=0){
      this.closest=Infinity
      this.verdict=undefined
      return this.update(r.x,r.height,r.combo,r.tick,practice)
    }
    // Wait until both takeoff and landing have been sampled. Adjacent gates
    // are at least 234 px apart, so only one scoring window is active.
    const passed=r.height-p.end
    // Once even the closest wall position cannot improve the grade, show it.
    if(passed>=110||passed>29+this.closest*s.speed*r.multiplier/1000){
      const score=grade(this.closest)
      if(score)r.award(score.points,s)
      this.verdict=score?{...score,tick:r.tick,dir:p.dir}:undefined
      this.best=Math.max(this.best,r.combo)
      this.clear(r.combo,score?.points)
      this.closest=Infinity
    }
    if(!this.endless&&r.height>=finish)this.ended='Километр пройден!'
    return false
  }
  update(x:number,y:number,combo:number,tick:number,practice:boolean){
    const {spikes}=this
    this.best=Math.max(this.best,combo)
    while(this.next<spikes.length&&spikes[this.next].end<y-half-11)this.clear(combo)
    const p=spikes[this.next]
    if(p&&touches(x,y,p)){
      this.lastHit=tick
      this.mistakes++
      if(!practice)this.ended='Задел шип'
      this.next++
      return true
    }
    if(!this.endless&&y>=finish)this.ended='Километр пройден!'
    return false
  }
}

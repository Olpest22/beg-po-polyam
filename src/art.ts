import {hz,Run,type Settings} from './physics'
import {Life} from './lifecycle'
import type {Reservoir} from './ink'
import {depth,half,pitch,type Course} from './course'
const ink='#182e50', red='#e04932'
const reducedMotion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
const brush=new Path2D('M-59 -10 Q-8 -17 58 -12 L52 -8 L62 -7 L54 -2 L58 2 L52 5 L54 11 Q-6 10 -60 15 L-53 10 L-62 9 L-55 3 L-59 -1 L-53 -5Z')
function insaneMark(c:CanvasRenderingContext2D,t:number,strength:number){
  const pop=Math.sin(Math.PI*Math.min(1,t*2.8))*strength
  c.rotate(-.065)
  c.scale(1+.065*pop,1+.065*pop)
  c.fillStyle='#c73724';c.fill(brush)
  c.strokeStyle='#f07942';c.lineWidth=1.6
  c.beginPath();c.moveTo(-47,17);c.quadraticCurveTo(-18,13,30,14);c.stroke()
  if(strength>0){
    c.save()
    c.globalAlpha*=strength*(1-t)**2
    c.strokeStyle='#c73724';c.lineWidth=2.4
    for(const side of [-1,1]){
      c.save();c.scale(side,side)
      const d=64+16*Math.min(1,t*2)
      c.beginPath();c.moveTo(d,-4);c.lineTo(d+9,-8)
      c.moveTo(d+2,3);c.lineTo(d+8,5);c.stroke()
      c.beginPath();c.arc(d-4,-13,2,0,Math.PI*2);c.fill()
      c.restore()
    }
    c.restore()
  }
  c.font='italic bold 19px Georgia,serif'
  c.fillStyle='#fffdf2';c.fillText('Insane +5',0,6)
}
type Point={x:number,y:number,t:number}
const ramp=(x:number,a:number,b:number)=>Math.max(0,Math.min(1,(x-a)/(b-a)))
const body='M-9 -8 Q-20 -35 -12 -35 Q-7 -34 -3 -14 Q0 -39 6 -35 Q10 -33 3 -13 Q19 -11 15 2 Q13 10 6 10 L7 18 Q-1 22 -12 16 L-10 6 Q-21 -2 -9 -8'
const arrow='M-9 -8 Q-36 -10 -35 -16 Q-32 -20 -6 -13 Q-27 -24 -21 -25 Q-15 -26 3 -13 Q20 -10 17 1 Q15 11 4 10 L-16 12 L-8 3 Q-18 0 -9 -8'
export class Art {
  private life=new Life()
  private stoppedAt?:number
  trail:Point[]=[]
  drops:(Point & {vx:number,vy:number,r:number})[]=[]
  step(r:Run,s:Settings,land:boolean){
    const p={x:r.x,y:r.height,t:r.tick}
    this.trail.push(p)
    if(this.trail.length>60)this.trail.shift()
    if(land) for(let i=0;i<s.ink;i++){
      this.drops.push({...p,x:r.x+15*r.side,vx:-r.side*(45+Math.random()*150),vy:Math.random()*260-110,r:1+Math.random()*3})
    }
    while(this.drops.length && r.tick-this.drops[0].t>40)this.drops.shift()
  }
  scarf(c:CanvasRenderingContext2D,r:Run,y:number,focus:boolean,intensity:number){
    const h=ramp(r.combo,4,50), phase=r.tick*.24
    const sparks=focus?0:ramp(r.combo,9,18)*intensity
    const fire=r.combo>=20?(.54+.46*ramp(r.combo,20,35))*intensity:0
    // Sample past positions so the fabric folds naturally when the rabbit turns.
    const ribbon=(length:number,width:number,color:string,offset:number)=>{
      c.beginPath()
      for(const edge of [1,-1]){
        for(let i=0;i<=24;i++){
          const u=edge===1?i/24:1-i/24
          const age=u*length, index=this.trail.length-1-Math.floor(age)
          const a=this.trail[index], b=this.trail[index-1]||a
          const t=age%1
          const x=a?a.x+(b.x-a.x)*t:r.x
          const dy=a?r.height-a.y+(a.y-b.y)*t:age*2
          const dx=b?a.x-b.x:0, rise=b?Math.max(.1,a.y-b.y):2
          const size=Math.hypot(dx,rise)
          const wave=Math.sin(phase-9*u+offset)*u*(3+h*5)
          const w=width*(1-u**1.6)*(1+.16*Math.sin(phase+u*17))
          const bend=wave+edge*w+offset*u
          c.lineTo(x+bend*rise/size,y+9+dy+bend*dx/size)
        }
      }
      c.closePath();c.fillStyle=color;c.fill()
    }
    const len=focus?7+3*h:9+9*ramp(r.combo,4,20)+7*h+5*r.boost
    if(fire>0&&!focus){
      c.globalAlpha=fire
      ribbon(len*1.15,12,'#ff952c44',0)
      ribbon(len*.94,7,'#fa4620',-8)
      ribbon(len*.83,6,'#ff8617',9)
    }
    c.globalAlpha=1
    ribbon(len,focus?4:5+4*h,red,0)
    if(sparks) {
      c.globalAlpha=sparks*.8
      ribbon(len*.89,2,'#ff8e29',3)
    }
    if(fire>0){
      c.globalAlpha=fire
      ribbon(len*.87,focus?2.8:6,'#ff9418',1)
      ribbon(len*.61,focus?1.2:3.5,r.combo>=40?'#fffef2':'#fff5a1',0)
    }
    if(sparks){
      for(let j=0;j<(fire?12:4);j++){
        const age=(r.tick+7*j)%32
        const p=this.trail[this.trail.length-1-age]
        if(!p)continue
        c.globalAlpha=sparks*(1-age/32)
        c.fillStyle=j%2?'#ff7114':'#ffbc16'
        c.beginPath()
        c.ellipse(p.x+Math.sin(j*11)*(9+age*.6),y+r.height-p.y+age*.5,1.6,3.5,j,0,Math.PI*2)
        c.fill()
      }
      c.globalAlpha=1
    }
  }
  wallInk(c:CanvasRenderingContext2D,r:Run,y:number){
    c.save()
    c.fillStyle=ink
    for(const p of this.trail){
      if(p.x!==53 && p.x!==337)continue
      const dir=p.x===53?1:-1
      const age=(r.tick-p.t)/60
      const x=p.x-dir*19, py=y+r.height-p.y
      c.globalAlpha=(1-age)**2
      c.beginPath()
      c.ellipse(x,py+5,(5+2*Math.sin(p.y*.14))*(1-age),12,0,0,Math.PI*2)
      c.fill()
      if(p.t%9===0){
        c.beginPath();c.arc(x+dir*(7+4*Math.sin(p.t)),py+8,2.4*(1-age),0,Math.PI*2);c.fill()
      }
    }
    c.restore()
    if(!r.flying)return
    const wall=r.side<0?34:356
    const gap=Math.abs(r.x-wall)-19
    if(gap>63)return
    // The strand stays at the launch height until it breaks.
    const start=this.trail[this.trail.length-1-r.elapsed]
    const dy=start?r.height-start.y:r.height
    const tension=1-gap/63
    c.save();c.translate(wall,y+dy);c.scale(-r.side,1)
    c.fillStyle=ink
    c.beginPath();c.moveTo(0,-11)
    c.bezierCurveTo(5,2,gap*.74,-dy+6*tension,gap+18,-dy-3)
    c.lineTo(gap+18,14-dy)
    c.bezierCurveTo(gap*.7,8*tension-dy+5,6,3,0,19)
    c.fill();c.restore()
  }
  supplies(c:CanvasRenderingContext2D,r:Run,tank:Reservoir,y:number){
    c.save()
    const blue='#2159ce'
    const drop=new Path2D('M0 -16 C-3 -8 -12 -3 -12 4 A12 12 0 0 0 12 4 C12 -3 3 -8 0 -16Z')
    for(const d of tank.drops){
      const dist=Math.hypot(d.x-r.x,d.y-r.height)
      const pull=r.boost*ramp(130-dist,0,65)*.72
      c.save()
      c.translate(d.x+(r.x-d.x)*pull,y+(r.height-d.y)*(1-pull))
      const size=1+.05*Math.sin(r.tick*.09+d.y)
      c.scale(size,size)
      c.fillStyle='#467ffc25';c.beginPath();c.arc(0,0,21,0,Math.PI*2);c.fill()
      c.lineWidth=5;c.strokeStyle='#fffdf2';c.stroke(drop)
      c.fillStyle=blue;c.fill(drop)
      c.strokeStyle='#153986';c.lineWidth=1.6;c.stroke(drop)
      c.beginPath();c.moveTo(-5,-1);c.quadraticCurveTo(-9,5,-4,8)
      c.strokeStyle='white';c.lineWidth=2.6;c.stroke()
      c.restore()
    }
    const p=tank.splash
    if(p&&r.tick-p.tick<48){
      const t=(r.tick-p.tick)/48
      c.globalAlpha=1-t*t
      c.translate(p.x,y+r.height-p.y)
      c.strokeStyle=blue;c.lineWidth=3*(1-t)
      c.beginPath();c.arc(0,0,12+30*t,0,Math.PI*2);c.stroke()
      c.fillStyle=blue;c.font='700 17px system-ui,sans-serif';c.textAlign='center'
      c.fillText('+'+Math.ceil(p.gain)+'%',0,-24-42*t)
    }
    c.restore()
    c.save()
    c.translate(57,85)
    c.fillStyle=tank.amount<=20?red:blue
    c.font='700 15px system-ui,sans-serif'
    c.fillText(Math.ceil(tank.amount)+'%',13,5)
    c.scale(.48,.48);c.fill(drop)
    c.restore()
  }
  crawler(c:CanvasRenderingContext2D,x:number,y:number,tick:number,mutant:boolean,attached=false,hungry=false,
    pose:{jaw?:number,squash?:number,tilt?:number,scale?:number,eyes?:number,look?:number}={}){
    c.save();c.translate(x,y)
    const motion=reducedMotion?.matches?0:1
    const size=(pose.scale??1)*(attached ? .7 : mutant ? 1.65 : 1)
    c.scale(x<195?size:-size,size)
    const pulse=(pose.squash??0)+motion*.047*Math.sin(tick*.16+x)
    c.rotate((pose.tilt??0)+motion*.05*Math.sin(tick*.13))
    c.scale(1+pulse,1-pulse*.82)
    c.lineJoin='round';c.strokeStyle=ink;c.lineWidth=2.5
    for(let j=-1;j<=1;j++){
      const swing=Math.sin(tick*.17+j*2)*4*motion
      c.beginPath();c.moveTo(-6,j*7);c.lineTo(-15,j*9-3+swing);c.lineTo(-19,j*9+3+swing);c.stroke()
    }
    const shell=new Path2D(mutant?'M-11 -12L-11 -21L-2 -15L7 -21L9 -11L17 -8L12 -2Q19 15 2 16Q-18 17 -11 -12Z':'M-11 7Q-16 -13 0 -14Q14 -12 13 4Q10 18 -2 13Q-10 13 -11 7Z')
    c.fillStyle=hungry?'#91ce39':mutant?'#be215a':'#9cdf45';c.fill(shell);c.stroke(shell)
    c.fillStyle=ink
    if(mutant){
      c.save()
      c.translate(0,3);c.scale(1,pose.jaw??(hungry?1.25+.15*Math.sin(tick*.2):.8));c.translate(0,-3)
      c.fill(new Path2D('M-9 3Q1 -1 12 3Q11 17 0 15Q-9 14 -9 3'))
      c.fillStyle='#fffbe2';c.fill(new Path2D('M-7 4L-4 10L-1 3L3 8L6 3L8 10L10 4Z'))
      c.restore()
    }else{
      c.stroke(new Path2D('M-5 9Q1 17 6 8'))
      c.beginPath();c.moveTo(11,-6);c.quadraticCurveTo(21,-6,17+motion*3*Math.sin(tick*.21),-16);c.stroke()
    }
    const blink=Math.max(.12,Math.min(1,Math.abs((tick+x)%151-75)/5))
    const open=pose.eyes??blink
    for(const dx of mutant?[-4,6]:[2]){
      if(open<.38){
        const w=mutant?3.4:6
        c.beginPath();c.moveTo(dx-w,-3);c.quadraticCurveTo(dx,-9,dx+w,-3);c.stroke()
        continue
      }
      c.save();c.translate(dx,-4);c.scale(1,open)
      c.fillStyle=mutant?'#ffdd67':'#fffef1'
      c.beginPath();c.arc(0,0,mutant?5:8,0,Math.PI*2);c.fill();c.stroke()
      c.fillStyle=ink;c.beginPath();c.arc(1,pose.look??2,mutant?2.3:4,0,Math.PI*2);c.fill()
      c.fillStyle='white';c.beginPath();c.arc(0,(pose.look??2)-1,1,0,Math.PI*2);c.fill()
      c.restore()
    }
    c.restore()
  }
  swarm(c:CanvasRenderingContext2D,r:Run,y:number,course:Course,clock:number){
    if(course.ended)this.stoppedAt??=clock
    const tick=r.tick+(this.stoppedAt===undefined?0:(clock-this.stoppedAt)*hz/1000)
    const now=tick||clock*.12,motion=reducedMotion?.matches?0:1
    const past=course.passedCrawler
    if(past){
      const e=course.crawlers[past.index],age=tick-past.tick
      const at=y+r.height-course.crawlerY(past.index,r.height)
      if(at<790&&age<95){
        const snap=Math.sin(Math.PI*ramp(age,0,20))*motion
        const dir=e.x<195?1:-1
        c.save();c.globalAlpha=1-ramp(age,58,95)
        this.crawler(c,e.x+dir*6*snap,at+5*snap,now,e.mutant,false,false,{
          jaw:1.27-1.15*ramp(age,0,7)+.5*ramp(age,10,24),squash:.23*snap,
          tilt:(past.bit ? .12 : -.23)*snap,eyes:1-.83*snap,look:-2
        })
        c.restore()
      }
    }
    const loose=course.loose
    if(loose&&tick-loose.tick<52){
      const t=(tick-loose.tick)/52,dir=loose.x<195?1:-1
      const x=loose.x+dir*(12+motion*(loose.blocked?20:76)*t)
      const at=y+r.height-loose.y+13+motion*(75*t*t-40*t)
      c.save();c.globalAlpha=1-ramp(t,.42,1)
      if(!loose.blocked||t<.23){
        const scale=loose.blocked?1-ramp(t,0,.23):1-ramp(t,.45,1)
        this.crawler(c,x,at,now,false,true,false,{tilt:motion*t*5.7,scale,eyes:.35})
      }
      c.fillStyle='#77b934'
      for(let i=0;i<8;i++){
        const a=i*2.4,d=(loose.blocked?54:27)*Math.sqrt(t)*motion
        c.beginPath();c.ellipse(x+d*Math.cos(a),at+d*Math.sin(a)+26*t*t,5*(1-t),2*(1-t),a,0,Math.PI*2);c.fill()
      }
      c.restore()
    }
    for(let i=course.crawler;i<course.crawlers.length;i++){
      const e=course.crawlers[i]
      const at=y+r.height-course.crawlerY(i,r.height)
      if(at < -40)break
      const intro=!course.endless&&course.seed===undefined
      const entered=intro?r.height-(e.mutant?600:100)*18:48
      if(entered<0)continue
      const toss=i===course.crawler?course.toss:undefined
      const hungry=i===course.crawler&&(course.canFeed(r)||!!toss)
      if(hungry&&!toss){
        c.save();c.strokeStyle='#598f20';c.lineWidth=3;c.setLineDash([2,9])
        c.lineDashOffset=r.tick%11;c.beginPath();c.moveTo(e.x,at+31)
        if(course.canThrow(r))c.quadraticCurveTo(195,at+45,r.x,y+12)
        else c.lineTo(e.x,y-44)
        c.stroke()
        c.restore()
      }
      const ready=ramp(at,y-180,y-26)
      const appear=Math.min(ramp(entered,0,48),ramp(at,-40,12))
      c.save();c.globalAlpha*=appear
      this.crawler(c,e.x,at,now,e.mutant,false,hungry,{
        scale:1-.25*(1-appear)*motion,
        jaw:hungry?1.32:.66+.69*ready,look:2-4*ramp(at,y-35,y+32),
        squash:-.09*ready*motion,tilt:.09*ready*motion
      })
      c.restore()
      if(toss){
        const t=(r.tick-toss.tick)/toss.duration,u=1-t
        this.crawler(c,u*u*toss.x+2*u*t*195+t*t*e.x,
          u*u*(y+r.height-toss.y+12)+2*u*t*(at+45)+t*t*(at+18),r.tick,false,true)
      }
    }
    const meal=course.meal
    const blockAge=tick-course.blocked
    if(blockAge<62){
      c.save();c.globalAlpha=Math.min(1,(62-blockAge)/24)
      c.strokeStyle='#638e20';c.lineWidth=3
      if(blockAge<24){
        c.beginPath();c.arc(loose?.x??r.x,y+r.height-(loose?.y??r.height),18+blockAge,0,2*Math.PI);c.stroke()
      }
      c.font='700 16px system-ui,sans-serif';c.fillStyle='#386908';c.textAlign='center'
      c.fillText('Паразит принял удар',195,y-70-blockAge*.45);c.restore()
    }
    if(meal&&tick-meal.tick<86){
      const age=tick-meal.tick,dir=meal.x<195?1:-1
      const at=y+r.height-meal.y
      if(age<76){
        const bite=age-(meal.thrown?0:12),pull=ramp(age,0,12)
        const chew=Math.sin(ramp(bite,0,34)*Math.PI*3)*motion
        const full=ramp(bite,0,8)*(1-ramp(bite,22,44))
        const mx=meal.x+dir*57*Math.sin(Math.PI*ramp(age,0,74))
        const my=at-12*chew+38*ramp(bite,18,60)**2
        c.save();c.globalAlpha=1-ramp(age,48,76)
        this.crawler(c,mx,my,now,true,false,true,{
          jaw:1.3-1.15*ramp(bite,0,6)+.36*ramp(bite,9,16)+.12*chew,
          squash:.18*chew,scale:1+.17*full,eyes:1-.88*full,tilt:.18*chew
        })
        if(bite<6){
          const u=1-pull
          this.crawler(c,mx+dir*12*u,my+18+78*u*u,now,false,true,false,{scale:1-ramp(bite,0,6)})
        }
        if(bite>4&&bite<36){
          c.fillStyle='#598f20'
          for(let j=0;j<5;j++){
            const t=(bite-4)/32,a=j*.64+.3
            c.beginPath();c.arc(mx+dir*Math.cos(a)*38*t,my+12+Math.sin(a)*39*t,3*(1-t),0,Math.PI*2);c.fill()
          }
        }
        c.restore()
      }
      c.save();c.globalAlpha=Math.min(1,(86-age)/24);c.textAlign='center'
      c.font='700 17px system-ui,sans-serif';c.fillStyle='#386908'
      c.fillText((meal.thrown?'Бросок! +':'Мутант сыт! +')+meal.points,195+dir*48,y-78-age*.45)
      if(meal.spent){
        c.fillStyle='#983552';c.font='700 15px system-ui,sans-serif'
        c.fillText('Комбо ×'+meal.spent+' → 0',195+dir*48,y-58-age*.45)
      }
      c.restore()
    }
    const missed=course.passedFlyer
    for(let i=missed?.index??course.target;i<course.flyers.length;i++){
      const pastFlyer=i===missed?.index?missed:undefined
      if(i<course.target&&!pastFlyer)continue
      const at=y+r.height-course.flyers[i]
      if(at < -34)break
      if(at>785)continue
      const age=pastFlyer?tick-pastFlyer.tick:0
      if(age>=88)continue
      if(!course.flyerVisible(i,r.height))continue
      const attack=course.attack?.index===i?course.attack:undefined
      const gunner=attack?.shooter||pastFlyer?.shooter||course.isGunner(i)
      const hostile=attack||pastFlyer?.dive||course.hostile(i)
      const x=attack?.x??(pastFlyer&&(pastFlyer.dive||gunner)?pastFlyer.x:course.flyerPosition(i,r.tick))
      if(attack?.shooter&&!attack.progress){
        const target=y+r.height-attack.aimY
        c.save()
        c.strokeStyle='#af500b';c.lineWidth=2;c.setLineDash([8,5])
        c.beginPath();c.moveTo(x,at);c.lineTo(attack.wall,target);c.stroke()
        c.setLineDash([]);c.translate(attack.wall,target)
        c.fillStyle='#fff6da';c.beginPath();c.arc(0,0,13,0,2*Math.PI);c.fill();c.stroke()
        c.stroke(new Path2D('M-18 0H-6 M6 0H18 M0 -18V-6 M0 6V18'))
        c.fillStyle='#cc5000';c.beginPath();c.arc(0,0,3,0,2*Math.PI);c.fill()
        c.restore()
      }else if(attack&&!attack.shooter){
        c.save()
        c.strokeStyle='#bf2825';c.lineWidth=2;c.setLineDash([5,6])
        c.beginPath();c.moveTo(x,at);c.lineTo(attack.wall,at);c.stroke()
        c.setLineDash([]);c.fillStyle='#fffdf2'
        c.beginPath();c.arc(attack.wall,at,14,0,2*Math.PI);c.fill();c.stroke()
        c.fillStyle='#bf2825';c.font='bold 21px sans-serif';c.textAlign='center'
        c.fillText('!',attack.wall,at+7)
        c.restore()
      }
      c.save();c.translate(x,at)
      const entry=ramp(r.height-course.flyerEntry(i),0,44)
      c.globalAlpha*=(1-ramp(age,55,88))*entry*ramp(at,-34,6)
      const charge=attack&&!attack.progress?ramp(tick-attack.start,0,60):0
      const recoil=attack?.shooter&&attack.progress?Math.sin(Math.PI*ramp(tick-course.fired,0,19)):0
      const dive=attack&&!gunner?Math.sin(Math.PI*attack.progress):0
      const bump=pastFlyer?.dive?Math.sin(Math.PI*ramp(age,0,23)):0
      const squash=motion*(.18*dive-.12*charge-.23*bump-.12*recoil)
      c.translate(motion*((x<195?1:-1)*11*bump+(attack?Math.sign(x-attack.wall)*9*recoil:0)),-4*recoil*motion)
      c.scale(1+squash,1-squash*.72)
      const flap=Math.sin(now*.35+i)*(.42+.2*charge)*(1-dive)
      c.lineWidth=2;c.strokeStyle=ink
      for(const dir of [-1,1]){
        c.save();c.scale(dir,1);c.rotate(flap-.4*dive)
        c.fillStyle=gunner?'#ffb22e':hostile?'#ff957e':'#88e5ce'
        const wing=new Path2D('M9 -4 Q25 -26 35 -17 Q37 -10 24 -4 Q34 1 27 6 Q18 8 10 3Z')
        c.fill(wing);c.stroke(wing)
        c.stroke(new Path2D('M12 0 Q20 -5 27 -12'))
        c.restore()
      }
      c.rotate(.11*Math.sin(now*.09+i))
      c.fillStyle=ink
      c.fill(new Path2D('M-15 -5 Q-22 -24 -9 -14 Q1 -19 11 -13 Q22 -22 15 -3 C25 13 6 14 7 20 Q3 15 0 15 Q-12 25 -10 12 Q-23 7 -15 -5'))
      if(attack?.shooter){
        c.save();c.rotate(-.11*Math.sin(now*.09+i)+Math.atan2(108,attack.wall-x))
        c.fillStyle='#ffae21';c.lineWidth=3
        const pen=new Path2D('M12 -6 L23 -6 31 0 23 6 12 6Z')
        c.fill(pen);c.stroke(pen);c.stroke(new Path2D('M21 0H30'))
        c.restore()
      }
      c.fillStyle=gunner?'#ff9812':hostile?'#ff4535':'#ffda68'
      c.beginPath();c.ellipse(0,0,10,9,0,0,2*Math.PI);c.fill()
      const gaze=Math.atan2(y-at,(attack?.wall??r.x)-x)
      c.fillStyle=ink;c.beginPath();c.arc(4*Math.cos(gaze),3*Math.sin(gaze),4.5-1.4*charge,0,2*Math.PI);c.fill()
      c.fillStyle='white';c.beginPath();c.arc(-2,-2,2,0,2*Math.PI);c.fill()
      c.restore()
    }
    const b=course.bullet
    if(b){
      c.save();c.translate(b.x,y+r.height-b.y);c.rotate(Math.atan2(-b.dy,b.dx))
      c.fillStyle='#ffb021';c.strokeStyle=ink;c.lineWidth=2.5
      const shot=new Path2D('M-26 0 Q-4 -10 3 -8 A8.5 8.5 0 0 1 3 8 Q-4 10 -26 0Z')
      c.fill(shot);c.stroke(shot)
      c.fillStyle='#fffdf2';c.beginPath();c.arc(3,-1,3,0,2*Math.PI);c.fill();c.restore()
    }
    const hit=course.smash
    if(hit&&tick-hit.tick<47){
      const t=(tick-hit.tick)/47
      c.save();c.translate(hit.x,y+r.height-hit.y);c.globalAlpha=1-t*t
      for(let j=0;j<12;j++){
        c.rotate(2.4);c.fillStyle=j%2?ink:hit.points===500?'#ffae21':hit.points===400?'#ff4535':'#158b79'
        c.beginPath();c.ellipse(15+Math.sqrt(t)*(26+j*3),0,6*(1-t),3*(1-t),0,0,Math.PI*2);c.fill()
      }
      c.restore()
      c.save();c.globalAlpha=1-t*t;c.fillStyle='#116652';c.font='bold italic 18px sans-serif'
      c.textAlign='center';c.fillText('+'+hit.points,hit.x,y+r.height-hit.y-28-55*t);c.restore()
    }
  }
  track(c:CanvasRenderingContext2D,r:Run,y:number,course:Course){
    c.save()
    const {spikes,puddles}=course
    const first=Math.max(1,Math.ceil((r.height-222)/1800))
    for(let n=first;(course.endless||n<=10)&&n*1800<=r.height+y+20;n++){
      const at=y+r.height-n*1800
      c.save();c.translate(195,at)
      c.strokeStyle=n%10===0?'#116652':'#71869c';c.lineWidth=2
      c.setLineDash([6,6]);c.beginPath();c.moveTo(-158,0);c.lineTo(158,0);c.stroke()
      const milestone=course.endless&&n%10===0
      const width=milestone?250:96
      c.fillStyle='#fffdf2';c.fillRect(-width/2,-12,width,24)
      c.font='700 16px system-ui,sans-serif';c.textAlign='center';c.fillStyle=c.strokeStyle
      const name=n===10?'Чернильный рой':n===20?'Мутация':'∞'
      const label=course.endless?n*100+' м'+(milestone?' · '+name:''):n===10?'ФИНИШ':(course.level-1)*1000+n*100+' м'
      c.fillText(label,0,5,width-6);c.restore()
    }
    for(const mark of puddles){
      const at=y+r.height-Math.abs(mark)*18
      if(at < -50 || at>790)continue
      c.save();c.translate(mark<0?34:356,at);c.scale(mark<0?1:-1,1)
      c.fillStyle='#553a99'
      c.fill(new Path2D('M-5 -34 Q8 -38 12 -25 C14 -11 27 -14 24 0 Q21 13 14 18 Q10 37 -5 34Z'))
      c.fill(new Path2D('M29 -17a3 3 0 1 0 .1 0 M20 20a4 4 0 1 0 .1 0'))
      c.strokeStyle='#ece3ff';c.lineWidth=2.5
      c.stroke(new Path2D('M3 -8l6 6 6 -6 M3 2l6 6 6 -6'))
      c.restore()
    }
    for(const p of spikes)for(let wy=p.y;wy<=p.end;wy+=pitch){
      const at=y+r.height-wy
      if(at < -half)break
      if(at > 740+half)continue
      c.save();c.translate(p.x,at);c.scale(p.dir,1)
      c.lineJoin='round'
      c.beginPath();c.moveTo(0,-half);c.lineTo(depth,0);c.lineTo(0,half);c.closePath()
      c.strokeStyle='#fffdf2';c.lineWidth=7;c.stroke()
      c.fillStyle='#ee4937';c.fill()
      c.strokeStyle='#811f24';c.lineWidth=2.6;c.stroke()
      c.lineWidth=2;c.strokeStyle='#ffb591'
      c.beginPath();c.moveTo(5,-18);c.lineTo(26,-2);c.stroke()
      c.strokeStyle='#982231';c.lineWidth=2.4
      for(let i=0;i<3;i++){
        c.beginPath();c.moveTo(5+i*7,14-i*5);c.lineTo(10+i*7,3-i*2);c.stroke()
      }
      c.restore()
    }
    const age=r.tick-course.lastHit
    if(r.tick-course.inkHit<54){
      c.fillStyle='#553a99';c.textAlign='center';c.font='700 16px system-ui,sans-serif'
      c.fillText(course.lostCombo?'Комбо сброшено':'Вязкие чернила',195,y-58)
    }
    if(age<40&&!course.ended){
      c.strokeStyle='#ce2e21';c.lineWidth=3;c.globalAlpha=1-age/40
      c.beginPath();c.arc(r.x,y,24+age,0,2*Math.PI);c.stroke()
    }
    c.restore()
  }
  draw(c:CanvasRenderingContext2D,r:Run,s:Settings,shape:string,tank?:Reservoir,course?:Course,now=performance.now()){
    const classic=shape==='classic',liquid=shape==='ink'
    const coat=r.stickyUntil>r.tick?'#753dc2':ink
    const y=518, scroll=r.height
    function path(d:string,color=ink,width=2,fill=false){
      const p=new Path2D(d)
      if(fill){c.fillStyle=color;c.fill(p)}
      else{c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
    }
    const stage=course?.stage(scroll),mutation=stage===3,lined=stage===2,mixed=stage===4
    c.fillStyle=mixed?'#f5f4ff':mutation?'#fff8fb':lined?'#f4fcf6':'#fffdf2'; c.fillRect(0,0,390,740)
    c.lineCap='round';c.lineJoin='round'
    // Keep the grid and wall lanes still in Risk, even at full boost.
    const focus=!!course&&!!s.risk
    const fx=focus?0:s.effects/100*s.dynamic
    const warp=(ramp(r.combo,39,49)*.45+r.boost*.55)*fx
    c.beginPath()
    for(let i=3;!lined&&i<390;i+=22){
      c.moveTo(i,0);c.quadraticCurveTo(i+(195-i)*warp*.18,320,i,740)
    }
    const spacing=lined?30:22
    for(let j=scroll%spacing-44;j<800;j+=spacing){
      c.moveTo(0,j);c.quadraticCurveTo(195,j+(330-j)*warp*.22,390,j)
    }
    c.lineWidth=1;c.strokeStyle=mutation?'#bf99b94a':lined?'#92c8bc99':'#a4bfd67a'
    if(mutation)c.setLineDash([2,5])
    c.stroke();c.setLineDash([])
    for(const side of [1,-1]){
      c.save()
      if(side===-1){c.translate(390,0);c.scale(-1,1)}
      c.fillStyle=mixed?'#d6cff3':mutation?'#eed2e2':lined?'#bee3d8':'#dbe3eb';c.fillRect(0,0,34,740)
      c.beginPath()
      for(let j=scroll%9-45;j<760;j+=9){c.moveTo(-1,j);c.lineTo(33,j+25)}
      c.lineWidth=1.3;c.strokeStyle='#4569908c';c.stroke()
      path('M34 0V740',ink,3)
      path('M29 0V740',ink,1)
      path('M43 0V740','#df6a5d88',1)
      c.restore()
    }
    for(let i=Math.floor(scroll/360)-1;!focus&&i<=Math.floor(scroll/360)+2;i++){
      c.save();c.translate(i%2?95:290,scroll-i*360+110);c.rotate(i*.7)
      path('M0 -16 Q2 -2 14 0 Q3 2 0 16 Q-2 2 -14 0 Q-3 -1 0 -16 M20 12h10 M25 7v10','#6686a99c',1.6)
      c.restore()
    }
    if(!r.tick){
      path('M88 492 Q173 421 294 421','#294a70',2.5)
      path('M276 410 L297 421 278 434','#294a70',3)
      path('M92 496 Q143 451 212 436','#294a70',1)
    }
    if(fx&&(r.combo>=30||r.boost)){
      const power=Math.max(ramp(r.combo,29,50)*.8+.2,r.boost)*fx
      c.save()
      for(const dir of [1,-1]){
        c.save()
        if(dir<0){c.translate(390,0);c.scale(-1,1)}
        const shade=c.createLinearGradient(0,0,112,0)
        shade.addColorStop(0,'#e74f2675');shade.addColorStop(1,'#ff9e1700')
        c.globalAlpha=r.boost*fx;c.fillStyle=shade;c.fillRect(0,0,112,740)
        for(let i=0;i<20;i++){
          const x=6+(i*59)%94
          const top=(i*149+dir*32+r.tick*(7+i%6))%970-150
          const len=(32+i%5*21)*power
          const slant=(195-x)*r.boost*.12
          c.globalAlpha=power*(1-x/116)*.78
          path(`M${x} ${top}l${-slant} ${len}l${slant+2.4} ${-len*.7}Z`,i%3?'#e45b25':ink,1,true)
        }
        c.restore()
      }
      c.restore()
    }
    if(course?.flyers.length)this.swarm(c,r,y,course,now)
    if(course&&!focus)this.track(c,r,y,course)
    if(tank)this.supplies(c,r,tank,y)
    const density=tank?.density??1
    const dead=tank?.dry||!!(course?.ended&&course.lastHit===r.tick)
    if(dead){
      if(course&&focus)this.track(c,r,y,course)
      const fade=this.life.disperse(c,now,r.x,y,!!tank?.dry)
      if(fade>0){
        c.save();c.translate(r.x,y);c.scale(-r.side*fade,fade)
        c.globalAlpha=fade;path(body,coat,1,true);c.restore()
      }
      return
    }
    for(let i=1;i<this.trail.length;i++){
      const a=this.trail[i-1],b=this.trail[i]
      const f=1-(r.tick-b.t)*1000/(hz*(focus?Math.min(100,s.trail):s.trail))
      if(f<=0)continue
      c.globalAlpha=f*(focus ? .13 : .45)*density;c.lineWidth=1+f*4*density;c.strokeStyle=red
      c.beginPath();c.moveTo(a.x,y+scroll-a.y);c.lineTo(b.x,y+scroll-b.y);c.stroke()
    }
    for(const d of this.drops){
      const t=(r.tick-d.t)/hz
      c.globalAlpha=(1-t*3)*(focus ? .25 : 1);c.fillStyle=ink;c.beginPath()
      c.arc(d.x+d.vx*t,y+scroll-d.y-d.vy*t+330*t*t,d.r,0,Math.PI*2);c.fill()
    }
    c.globalAlpha=1
    if(fx&&r.tick-r.burst<42){
      const t=(r.tick-r.burst)/42
      c.save();c.globalAlpha=(1-t)**2*fx
      c.strokeStyle=red;c.lineWidth=6*(1-t)
      c.beginPath();c.arc(r.burstX,y+scroll-r.burstY,20+330*t,0,Math.PI*2);c.stroke()
      c.restore()
    }
    if(fx&&r.boost>.1 && r.flying){
      for(const age of [12,8,4]){
        const p=this.trail[this.trail.length-1-age]
        if(!p||age>r.elapsed)continue
        c.save();c.translate(p.x,y+scroll-p.y);c.scale(-r.side,1);c.rotate(-.24)
        c.globalAlpha=r.boost*fx*(16-age)*.023
        path(arrow,ink,1,true);c.restore()
      }
    }
    if(liquid&&density>.12)this.wallInk(c,r,y)
    if(r.tick)this.scarf(c,r,y,focus,s.effects/100)
    c.globalAlpha=1
    if(course&&focus)this.track(c,r,y,course)
    if(r.combo>=1){
      c.save()
      c.translate(195,132)
      c.font='800 32px system-ui,sans-serif';c.textAlign='center'
      c.fillStyle=r.combo>=20?red:ink
      c.fillText('×'+r.combo,0,0)
      if(r.combo>=50&&s.dynamic){
        c.font='800 14px system-ui,sans-serif'
        c.fillText('ФОРСАЖ',0,21)
        if(s.risk){
          c.fillStyle='#192e4e35';c.fillRect(-40,28,80,4)
          c.fillStyle=r.boostLeft<.25?'#a92c20':red
          c.fillRect(-40,28,80*r.boostLeft,4)
        }
      }
      c.restore()
    }
    const score=course?.verdict
    if(score&&r.tick-score.tick<54){
      const t=(r.tick-score.tick)/54
      c.save();c.globalAlpha=1-t**3;c.textAlign='center'
      c.font='800 18px system-ui,sans-serif'
      const text=score.label+(score.points>0?' +'+score.points:'')
      const x=focus?195:score.dir===1?128:262,top=focus?204:y-65-26*t
      const strength=reducedMotion?.matches?0:s.effects/100
      if(score.label==='Insane'){
        c.translate(x,top-6)
        insaneMark(c,t,strength)
      }else{
        c.lineWidth=5;c.strokeStyle='#fffdf2';c.strokeText(text,x,top)
        c.fillStyle=score.points===5?'#d63519':score.points>0?'#126e63':ink
        c.fillText(text,x,top)
        if(score.enemy){
          const w=c.measureText(text).width/2
          const progress=1-strength*(1-Math.min(1,t*4))
          c.strokeStyle=c.fillStyle;c.lineWidth=2
          c.beginPath();c.moveTo(x-w,top+6)
          c.quadraticCurveTo(x-w+w*progress,top+2,x-w+2*w*progress,top+5);c.stroke()
        }
      }
      c.restore()
    }
    if(r.tick-r.perfect<30){
      const t=(r.tick-r.perfect)/30
      c.save();c.globalAlpha=1-t*t;c.textAlign='center'
      c.font='italic 700 17px system-ui,sans-serif';c.fillStyle='#126e63'
      c.fillText('Perfect!',r.side<0?103:287,y-60-22*t);c.restore()
    }
    const born=this.life.spawn(c,now,r.x,y,r.tick>0)
    c.save();c.translate(r.x,y+8*(1-born));c.scale(-r.side*born,born)
    const mass=.76+.24*density
    if(!r.flying)c.translate(-19*(1-mass),0)
    c.scale(mass,mass)
    c.globalAlpha=.34+.66*density
    const swing=Math.sin(r.tick*.29)*5
    const squash=Math.max(0,1-(r.tick-r.impact)/14)**2
    const stride=r.height*Math.PI/42
    const spring=classic||r.flying?0:Math.sin(stride)*(1-squash)
    const scale=1+s.stretch/100*(Math.sin(r.progress*Math.PI)-squash)+r.boost*(focus ? .08 : .38)*Math.sin(r.progress*Math.PI)+spring*.055
    c.translate((classic?16:19)*(scale-1)*(r.flying?0:1),spring*1.35)
    c.scale(scale,1/scale)
    if(r.flying)c.rotate(.36-r.boost*.6)
    if(classic){
      path(r.flying&&r.boost>.4?arrow:body,coat,1,true)
      path('M-6 16l-10 '+(r.flying?4:swing)+' M1 17l-15 '+(r.flying?7:-swing),coat,5)
    }else if(r.flying&&r.boost>.4){
      path(arrow,coat,1,true)
    }else if(liquid){
      const flow=r.flying?Math.sin(r.progress*Math.PI):0
      const bend=flow*14+spring*2
      const ears=`M-11 -9 C-17 -18 ${-20-bend} -35 ${-13-bend} -35 Q${-8-bend} -35 -4 -14 Q${-2-bend} -39 ${6-bend} -35 Q${11-bend} -32 4 -13`
      const front='C19 -11 19 5 9 10 Q8 22 -3 21'
      const back=r.flying
        ? `Q-10 21 ${-16-flow*6} 13 Q-10 12 -14 5 Q-18 -3 -11 -9`
        : `C-12 20 -16 ${26+spring*4} -19 ${32+spring*5} L-19 ${-14+spring*3} Q-18 -5 -11 -9`
      path(ears+front+back+'Z',coat,1,true)
      path('M-10 -6 Q-8 -9 -5 -9','#55739a',1.7)
    }else{
      // One closed contour from the ears around the chest and folded haunch.
      const sweep=r.flying?8*Math.sin(Math.PI*r.progress):2*Math.cos(stride)*Number(r.tick>0)
      const ears=`M-9 -8 Q${-20-sweep} -35 ${-12-sweep} -35 Q${-7-sweep} -34 -3 -14 Q${-sweep} -39 ${6-sweep} -35 Q${10-sweep} -33 3 -13`
      const chest='Q19 -11 15 2 Q13 8 7 9 Q11 18 1 20'
      const haunch=r.flying
        ? 'Q-17 23 -14 12 Q-14 8 -10 6'
        : `Q-9 22 -15 ${18+spring*2} Q-20 ${18+spring*2} -19 ${13+spring*2} Q-19 10 -13 10 L-10 6`
      path(ears+chest+haunch+' Q-21 -2 -9 -8Z',coat,1,true)
    }
    if(r.tick)path('M-11 7Q-3 12 8 8',red,5)
    path('M2 -3v3 M10 -4v3','#fffdf2',3)
    c.restore()
    if(r.parasite){
      const t=course?ramp(r.tick-course.latched,0,14):1
      const hop=Math.sin(t*Math.PI)
      this.crawler(c,r.x-r.side*(12*t+6*hop),y+(r.height-(course?.latchY??r.height))*(1-t)+13*t,
        r.tick,false,true,false,{scale:1+(1-t)*.43,squash:.18*hop,tilt:-.35*hop})
      c.save();c.fillStyle='#37680e';c.font='700 16px system-ui,sans-serif';c.textAlign='center'
      const hint=course?.canBlock(r)?'Паразит прикроет от выстрела':course?.canThrow(r)?'Прыгни, чтобы бросить':course?.canFeed(r)?'Останься и накорми мутанта':'Паразит замедляет бег'
      c.fillText(hint,195,y+52)
      if(course?.canFeed(r)){
        const cost=r.combo?'  ·  Комбо ×'+r.combo+' → 0':''
        c.fillStyle=r.combo?'#962545':'#37680e'
        c.fillText((course.canThrow(r)?'+800':'+600')+cost,195,y+74)
      }
      c.restore()
    }
    if(!r.tick){
      c.save();c.translate(r.x,y)
      path('M-8 7 Q-19 10 -24 24 L-18 22 L-16 28 Q-12 14 0 11Z',red,1,true)
      path('M-11 7Q-3 12 8 8',red,5)
      c.restore()
    }
  }
}

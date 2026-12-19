import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Run,defaults as risk,hz,paceAt} from '../src/physics.ts'
import {Course,spikes,finish,touches,puddles} from '../src/course.ts'
import {blank,improve} from '../src/records.ts'
const defaults={...risk,risk:0}

test('Safe pass keeps earned combo without showing a verdict',()=>{
 const r=new Run(),q=new Course()
 r.combo=50
 r.height=spikes[0].y+111
 q.advance(r,risk,false,false)
 assert.equal(q.next,1)
 assert.equal(r.combo,50)
 assert.equal(q.verdict,undefined)
})

for(const margin of [50,100]){
 test('Risk finishes with '+(margin===50?'earned boost':'zero combo'),()=>{
   const r=new Run(),course=new Course()
   r.tap(risk)
   while(!course.ended&&r.tick<8000){
     const p=spikes[course.next]
     const inkAhead=puddles.some(m=>Math.sign(m)===r.side&&Math.abs(m)*18>r.height&&Math.abs(m)*18-r.height<=60)
     if(!r.flying&&((p&&p.dir===-r.side&&p.y-r.height<=margin)||(margin===50&&inkAhead)))r.tap(risk)
     r.step(risk)
     course.advance(r,risk,false,false)
   }
   assert.ok(r.height>=finish)
   assert.equal(course.next,spikes.length)
   assert.equal(course.mistakes,0)
   assert.equal(course.cleared,spikes.length)
   assert.equal(course.score,course.cleared*100+course.bonuses)
   if(margin===100)assert.equal(course.bonuses,0)
   else assert.ok(course.bonuses>0)
   if(margin===50){assert.equal(course.inkHit,-1000);assert.ok(course.best>=75)}
   else assert.equal(course.best,0)
 })
}
test('Risk ignores rapid taps and time spent on an empty wall',()=>{
 const r=new Run()
 r.combo=12
 for(let i=0;i<500;i++){if(i<400)r.tap(risk);r.step(risk)}
 assert.equal(r.combo,12)
})
test('Long rows have no holes along the wall and pay once only',()=>{
 const idx=spikes.findIndex(p=>p.end-p.y>100),p=spikes[idx]
 const route=new Course()
 route.next=idx
 for(let y=p.y;y<=p.end+120;y++){
   if(y<=p.end)assert.ok(touches(p.x+19*p.dir,y,p))
   route.update(195,y,0,y,false)
 }
 assert.equal(route.score,100)
 assert.equal(route.cleared,1)
})
test('Sticky ink ends boost, keeps the peak and lets momentum decay',()=>{
 const r=new Run(),q=new Course()
 r.combo=r.pace=75;r.boost=1;r.height=Math.abs(puddles[0])*18
 q.next=spikes.findIndex(p=>p.y>r.height)
 q.advance(r,risk,false,false)
 assert.equal(r.combo,0)
 assert.equal(r.boost,0)
 assert.equal(q.best,75)
 assert.equal(q.ended,'')
 r.step(risk)
 assert.ok(r.multiplier<1.6*.73)
 r.tap(risk);r.step(risk)
 assert.ok(r.multiplier>1.5)
 for(let i=0;i<305;i++)r.step(risk)
 assert.equal(r.multiplier,1)
})
test('Buffered rebound still touches ink once and preserves already earned points',()=>{
 const r=new Run(),q=new Course()
 q.next=spikes.findIndex(p=>p.y>Math.abs(puddles[0])*18)
 q.score=4200
 r.x=337;r.side=1;r.combo=55
 r.height=Math.abs(puddles[0])*18-96
 r.tap(risk)
 while(!r.contacts){
   if(r.length-r.elapsed===4)r.tap(risk)
   r.step(risk);q.advance(r,risk,false,false)
 }
 assert.equal(r.flying,true)
 assert.equal(r.combo,0)
 assert.equal(q.score,4200)
 assert.equal(q.lostCombo,55)
 assert.equal(q.inkHit,r.tick)
})
test('Time needs a finish, practice never updates personal records',()=>{
 const first={metres:1000,score:6300,combo:42,seconds:52}
 assert.deepEqual(improve(blank,first,true),blank)
 const partial={metres:930,score:7200,combo:41,seconds:44}
 assert.equal(improve(blank,partial,false).seconds,0)
 assert.deepEqual(improve(first,partial,false),{...first,score:7200})
})
test('Near landing earns one reward, collision earns none, crossing 50 triggers boost',()=>{
 const r=new Run(),q=new Course()
 r.combo=48;r.x=337;r.height=spikes[0].y+36
 q.advance(r,risk,false,false)
 r.height+=120;q.advance(r,risk,false,false)
 assert.equal(r.combo,53)
 assert.equal(r.burst,r.tick)
 r.x=53;r.height=spikes[1].y
 assert.equal(q.advance(r,risk,true,false),true)
 assert.equal(q.verdict,undefined)
 assert.equal(q.mistakes,1)
})

test('Build a real Perfect series to boost and finish without a forced combo',()=>{
 const r=new Run(),route=new Course()
 r.tap(defaults)
 while(!route.ended&&r.tick<8000){
   if(!r.flying){
     const ticks=Math.round(r.flightMs(defaults)*hz/1000)
     const landing=r.height+ticks*defaults.speed*(1+.6*paceAt(r.pace,defaults).run)/hz
     const sticky=puddles.some(m=>Math.sign(m)===-r.side&&Math.abs(landing-Math.abs(m)*18)<38)
     if(!sticky&&!spikes.some(p=>p.dir===r.side&&landing>=p.y-35&&landing<=p.end+35))r.tap(defaults)
   }
   r.step(defaults)
   route.advance(r,defaults,false,false)
 }
 assert.ok(r.height>=finish)
 assert.equal(route.mistakes,0)
 assert.ok(route.best>=75)
})

test('Contact ignores ears and scarf, and mirrors across the two walls',()=>{
 for(const p of spikes.slice(0,2)){
   assert.equal(touches(p.x+p.dir*19,p.y,p),true)
   assert.equal(touches(p.x+p.dir*19,p.y+32,p),false)
   assert.equal(touches(p.x+p.dir*51,p.y,p),false)
 }
})
test('Practice registers only one mistake per spike',()=>{
 const route=new Course()
 for(let i=-30;i<=30;i++)route.update(337,spikes[0].y+i,8,i+30,true)
 assert.equal(route.mistakes,1)
 assert.equal(route.ended,'')
 assert.equal(route.best,8)
})
for(const combo of [0,50,75]){
 test('Full route at ×'+combo+' by leaving a threatened wall 90 px early',()=>{
   const r=new Run(),route=new Course()
   const s={...defaults,dynamic:combo?1:0}
   r.tap(s,combo||undefined)
   while(!route.ended && r.tick<8000){
     const next=spikes[route.next]
     if(!r.flying && next && next.dir===-r.side && next.y-r.height<=90)
       r.tap(s,combo||undefined)
     r.step(s,combo||undefined)
     route.advance(r,s,false,true)
   }
   assert.ok(r.height>=finish)
   assert.equal(route.mistakes,0)
   assert.equal(route.best,combo)
 })
}

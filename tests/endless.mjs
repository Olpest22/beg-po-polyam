import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Course,finish} from '../src/course.ts'
import {Run,defaults,endlessSpeed} from '../src/physics.ts'

test('Endless accelerates after 300 m and adds attacks before 3 km',()=>{
 const q=new Course(0,42)
 assert.deepEqual([0,1,2,3,4].map(k=>q.stage(k*finish)),[1,2,3,4,4])
 assert.deepEqual(q.spikes,new Course(1).spikes)
 assert.equal(q.waves.length,0)
 assert.equal(endlessSpeed(300*18),1)
 assert.ok(endlessSpeed(finish)>1)
 assert.ok(endlessSpeed(3*finish)>1.14)
 const r=new Run()
 const climb=height=>{
   while(r.height<height){
     r.step(defaults,undefined,endlessSpeed(r.height))
     q.advance(r,defaults,true,false)
   }
 }
 climb(finish)
 assert.equal(q.waves.length,17)
 assert.equal(q.guns.size,5)
 assert.ok(q.waves.every(m=>q.flyers.includes((m+(q.guns.has(m)?6:0))*18)))
 climb(2*finish)
 assert.equal(q.waves.filter(m=>m>=2000).length,14)
 assert.equal(q.crawlers.filter(e=>e.mutant).length,10)
 assert.ok(endlessSpeed(4*finish)>1)
 assert.ok(endlessSpeed(8*finish)>endlessSpeed(4*finish))
 assert.ok(endlessSpeed(100*finish)<=1.30)
})
test('A jump across a chapter boundary keeps its combo and score',()=>{
 const q=new Course(0,27),r=new Run()
 for(let km=1;km<=3;km++){
   while(r.height<km*finish-10){
     r.step(defaults)
     q.advance(r,defaults,true,false)
   }
   r.combo=r.pace=55
   r.tap(defaults)
   const score=q.score
   for(let i=0;i<5;i++){
     r.step(defaults,undefined,endlessSpeed(r.height))
     q.advance(r,defaults,true,false)
   }
   assert.ok(r.height>km*finish&&r.flying&&!q.ended)
   assert.equal(r.combo,55)
   assert.equal(q.score,score)
 }
})
for(const boost of [false,true])test('Endless stays playable with bounded track data, boost '+boost,()=>{
 for(let seed=0;seed<12;seed++){
   const q=new Course(0,seed),r=new Run()
   if(boost)r.combo=r.pace=75
   r.tap(defaults)
   while(!q.ended&&r.height<12*finish&&r.tick<100000){
     const p=q.spikes[q.next],e=q.crawlers[q.crawler]
     const dodge=q.attack?.wall===r.x&&q.attack.aimY-r.height<=110
     const jump=p&&p.dir===-r.side&&p.y-r.height<=(boost?50:110)
     const crawl=e&&e.x===r.x&&e.y-r.height<=130
     if(!r.flying&&(dodge||jump||crawl))r.tap(defaults)
     r.step(defaults,undefined,endlessSpeed(r.height))
     q.advance(r,defaults,false,false)
   }
   assert.ok(r.height>=12*finish,'seed '+seed+' at '+r.height/18+' '+q.ended)
   assert.equal(q.mistakes,0)
   assert.ok(q.score>10000)
   assert.ok(q.flyers.length<100&&q.spikes.length<100&&q.crawlers.length<100)
   assert.ok(q.waves.every(m=>m>=11000))
 }
})

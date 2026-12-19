import {test} from 'node:test'
import assert from 'node:assert/strict'
import {verify} from '../worker.mjs'
import {Course,finish} from '../src/course.ts'
import {Run,defaults,endlessSpeed} from '../src/physics.ts'

const player=crypto.randomUUID()
for(const level of [0,1,2,3])test('Leaderboard replays level '+level,()=>{
 const q=new Course(level,27),r=new Run(),boost=false
 const taps=[0]
 r.tap(defaults)
 while(!q.ended&&r.tick<35000){
   if(level||r.height<4*finish){
     const p=q.spikes[q.next],e=q.crawlers[q.crawler]
     const dodge=q.attack?.wall===r.x&&q.attack.aimY-r.height<=110
     const jump=p&&p.dir===-r.side&&p.y-r.height<=(boost?50:110)
     const crawl=e&&e.x===r.x&&e.y-r.height<=130
     if(!r.flying&&(dodge||jump||crawl)){taps.push(r.tick);r.tap(defaults)}

   }
   r.step(defaults,undefined,level?1:endlessSpeed(r.height))
   q.advance(r,defaults,false,false)
 }
 assert.ok(r.height>=(level?1:4)*finish)
 const proof={name:'Заяц',player,taps,ticks:r.tick,seed:27,score:9999999}
 const metres=Math.floor(r.height/18)
 assert.deepEqual(verify(level,proof),{metres,score:q.score,points:level?q.score:metres})
 for(const invalid of [{ticks:r.tick-1},{ticks:r.tick+1},{name:''},{taps:[0,0]},{ticks:999999999}]){
   assert.equal(verify(level,{...proof,...invalid}),undefined)
 }
})

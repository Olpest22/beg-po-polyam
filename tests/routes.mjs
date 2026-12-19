import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Course,finish} from '../src/course.ts'
import {generateRoute,newSeed,retryRoute} from '../src/routes.ts'
import {Run,defaults} from '../src/physics.ts'

test('Death refreshes a random route even with seed zero, preserving original and training runs',()=>{
 for(const seed of [0,42,0xffffffff]){
   assert.equal(retryRoute(seed,false,true,false),'new')
   assert.notEqual(newSeed(seed),seed)
 }
 assert.equal(retryRoute(undefined,false,false,false),'repeat')
 assert.equal(retryRoute(undefined,false,true,false),'repeat')
 assert.equal(retryRoute(undefined,true,true,false),'new')
 assert.equal(retryRoute(undefined,true,true,true),'repeat')
})

for(const level of [1,2,3])test('Replay '+level+' is reproducible and stays within its enemy pool',()=>{
 const a=generateRoute(level,0)
 assert.deepEqual(a,generateRoute(level,0))
 assert.notDeepEqual(a,generateRoute(level,1))
 assert.equal(a.waves.length,[0,0,10,14][level])
 assert.equal(a.guns.size,[0,0,3,6][level])
 assert.equal(a.crawlers.filter(e=>e.mutant).length,level===3?10:0)
 assert.equal(a.flyers.length,[0,0,58,14][level])
 assert.equal(new Course(level).seed,undefined)
})
test('Mutation rotates 20 scenes with distinct layouts and spaced attacks',()=>{
 const seen=new Set()
 for(let seed=0;seed<100;seed++){
   const a=generateRoute(3,seed)
   const marks=[...a.groups.map(([m])=>Math.abs(m)),...a.crawlers.map(e=>e.y/18),...a.waves].sort((a,b)=>a-b)
   const run=new Set()
   for(let i=0;i<10;i++){
     const block=marks.filter(m=>Math.floor(m/100)===i)
     assert.equal(block.length,5)
     const pattern=block.map(m=>{
       const bug=a.crawlers.find(e=>e.y===m*18)
       const kind=bug?(bug.mutant?'M':'P'):a.guns.has(m)?'G':a.waves.includes(m)?'D':'S'
       return kind+(m-block[0])
     }).join(',')
     assert.ok(!run.has(pattern))
     run.add(pattern)
     if(i>0)seen.add(pattern)
   }
   for(let i=1;i<a.waves.length;i++){
     const last=a.waves[i-1]
     assert.ok(a.waves[i]-last-(a.guns.has(last)?6:0)>=22)
   }
 }
 assert.equal(seen.size,20)
})
test('Replay attacks and mutants can appear before the original tutorial limits',()=>{
 const early=new Set()
 for(let seed=0;seed<100;seed++){
   const q=new Course(3,seed)
   if(q.crawlers[0].mutant&&q.crawlers[0].y<100*18)early.add('mutant')
   if(q.flyers[0]<100*18&&q.flyerVisible(0,0))early.add(q.isGunner(0)?'gun':'dive')
 }
 assert.equal(early.size,3)
 assert.ok(!new Course(3).flyerVisible(0,0))
})
for(const level of [1,2,3])for(const boost of [false,true])test('Replay '+level+' full runs, boost '+boost,()=>{
 for(let seed=0;seed<100;seed++){
   const q=new Course(level,seed),r=new Run()
   if(boost)r.combo=r.pace=75
   r.tap(defaults)
   while(!q.ended&&r.tick<9000){
     const p=q.spikes[q.next],e=q.crawlers[q.crawler]
     const dodge=q.attack?.wall===r.x&&q.attack.aimY-r.height<=110
     const jump=p&&p.dir===-r.side&&p.y-r.height<=(boost?50:110)
     const crawl=e&&e.x===r.x&&e.y-r.height<=130
     if(!r.flying&&(dodge||jump||crawl))r.tap(defaults)
     r.step(defaults)
     q.advance(r,defaults,false,false)
   }
   assert.ok(r.height>=finish,'seed '+seed+' at '+r.height/18+' '+q.ended)
   assert.equal(q.mistakes,0)
   if(!boost)assert.equal(q.best,0,'seed '+seed)
 }
})

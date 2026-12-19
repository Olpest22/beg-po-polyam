import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Run,defaults} from '../src/physics.ts'
import {Course,finish} from '../src/course.ts'
import {readSample,recordFinish,totals} from '../src/profile.ts'

for(const thrown of [false,true])test('Trading ×75 preserves the peak and eases out of boost, throw '+thrown,()=>{
 const q=new Course(3),r=new Run()
 q.next=q.spikes.length
 q.crawler=q.crawlers.findIndex(e=>e.y===(thrown?760:690)*18)
 r.height=q.crawlers[q.crawler].y-220
 if(!thrown){r.side=1;r.x=337}
 r.parasite=true
 r.combo=r.pace=75
 r.boost=1
 const step=()=>{r.step(defaults);q.advance(r,defaults,false,false)}
 step()
 assert.ok(q.canFeed(r))
 assert.equal(q.canThrow(r),thrown)
 if(thrown)r.tap(defaults)
 const length=r.length
 while(!q.meal&&r.tick<150)step()
 assert.equal(q.spent,75)
 assert.equal(q.best,75)
 assert.equal(r.combo,0)
 assert.equal(q.score,thrown?800:600)
 assert.equal(r.length,length)
 step()
 assert.ok(r.pace>0&&r.pace<75)
 assert.ok(r.boost>0&&r.boost<1)
 assert.equal(q.fed,1)
 assert.equal(q.loose,undefined)
 assert.equal(q.meal.thrown,thrown)
})
test('Profile keeps the latest finish per level and ignores practice and failures',()=>{
 const profile=[null,null,null]
 const q=new Course(3)
 q.ended='Километр пройден!'
 q.score=5200;q.best=70
 const row=recordFinish(profile,q,4000,1000,false)
 assert.deepEqual(readSample(JSON.stringify(row)),row)
 assert.equal(readSample('{}'),null)
 assert.equal(readSample('{'),null)
 q.score=4300;q.best=12
 recordFinish(profile,q,5000,1000,true)
 recordFinish(profile,q,2000,500,false)
 assert.equal(totals(profile).score,5200)
 recordFinish(profile,q,5000,1000,false)
 const other=new Course(1)
 other.ended=q.ended;other.score=2500;other.best=45
 recordFinish(profile,other,4900,1000,false)
 assert.equal(totals(profile).count,2)
 assert.equal(totals(profile).score,6800)
 assert.equal(totals(profile).best,45)
})

test('Parasite slows until takeoff without hurting or breaking combo',()=>{
 const q=new Course(3),r=new Run()
 q.next=q.spikes.length
 r.height=q.crawlers[0].y
 r.combo=10
 q.advance(r,defaults,false,false)
 assert.ok(r.parasite)
 r.step(defaults)
 assert.ok(r.multiplier<1)
 r.tap(defaults)
 r.step(defaults)
 q.advance(r,defaults,false,false)
 assert.equal(q.loose.x,53)
 assert.equal(q.loose.blocked,false)
 assert.ok(!r.parasite&&r.multiplier>=1)
 assert.equal(r.combo,10)
 assert.equal(q.mistakes,0)
})
for(const practice of [true,false])test('Mutant collision, practice '+practice,()=>{
 const q=new Course(3),r=new Run()
 q.next=q.spikes.length
 q.crawler=q.crawlers.findIndex(e=>e.mutant)
 const e=q.crawlers[q.crawler]
 assert.ok(q.crawlerY(q.crawler,e.y-180)>e.y)
 r.height=e.y
 r.x=e.x
 for(let i=0;i<2;i++)q.advance(r,defaults,practice,false)
 assert.equal(q.mistakes,1)
 assert.ok(q.passedCrawler.bit)
 assert.equal(!!q.ended,!practice)
})
test('A real shot consumes one parasite without losing combo or protecting against a second shot',()=>{
 const q=new Course(3),r=new Run()
 r.height=484*18
 r.combo=25
 q.next=q.spikes.findIndex(p=>p.y>r.height)
 q.crawler=q.crawlers.findIndex(e=>e.y>r.height)
 let warned=false
 while(!q.ended&&r.height<510*18){
   r.step(defaults)
   q.advance(r,defaults,false,false)
   if(q.canBlock(r))warned=true
 }
 assert.ok(warned&&q.blocked>0)
 assert.equal(q.loose.tick,q.blocked)
 assert.ok(q.loose.blocked)
 assert.equal(q.mistakes,0)
 assert.equal(r.parasite,false)
 assert.equal(r.combo,25)
 q.bullet={x:r.x,y:r.height,dx:0,dy:0}
 q.advance(r,defaults,false,false)
 assert.equal(q.ended,'Попал под выстрел')
})
for(const mode of ['late','early','rhythm','preview'])test('Mutant escape, '+mode,()=>{
 const q=new Course(3),r=new Run(),s={...defaults,risk:Number(mode!=='rhythm')}
 q.startFinale(r)
 q.next=q.spikes.length
 r.height=620*18-(mode==='early'?130:54)
 r.combo=48
 r.tap(s)
 while(r.tick<70){
   r.step(s)
   q.advance(r,s,false,mode==='preview')
 }
 assert.equal(q.mistakes,0)
 assert.equal(q.enemyCombo,mode==='late'?5:0)
 assert.equal(q.passedCrawler.bit,false)
 if(mode==='late'){
   assert.equal(q.best,53)
   assert.ok(r.burst>0)
 }
})
test('Training begins with a lone mutant, then a longer carry',()=>{
 const q=new Course(3),r=new Run()
 q.startFinale(r)
 assert.ok(q.training)
 r.tap(defaults)
 while(r.height<585*18)r.step(defaults)
 r.tap(defaults)
 assert.ok(q.crawlers[q.crawler].mutant)
 while(r.height<695*18&&!q.ended){
   const p=q.spikes[q.next]
   if(!r.flying&&((p.dir===-r.side&&p.y-r.height<110)||(r.side<0&&r.height>613*18&&r.height<620*18)))r.tap(defaults)
   r.step(defaults)
   q.advance(r,defaults,false,false)
   if(q.latched===r.tick)assert.ok(!q.canFeed(r))
 }
 assert.equal(q.fed,1)
 assert.equal(q.meal.points,600)
 assert.equal(r.parasite,false)
 assert.equal(r.multiplier,1)
 assert.equal(q.mistakes,0)
})
for(const feed of [false,true])for(const mode of ['safe','risk','boost'])test('Mutation, '+mode+', feed '+feed,()=>{
 const q=new Course(3),r=new Run()
 if(mode==='boost')r.combo=r.pace=75
 r.tap(defaults)
 const attacks=[]
 while(!q.ended&&r.tick<9000){
   const p=q.spikes[q.next],e=q.crawlers[q.crawler]
   const evade=q.attack?.wall===r.x&&q.attack.aimY-r.height<=115
   const jump=p&&p.dir===-r.side&&p.y-r.height<=(mode==='safe'?110:50)
   const collect=feed&&e&&!e.mutant&&q.crawlers[q.crawler+1]?.mutant&&q.crawlers[q.crawler+1].y-e.y<=24*18
   const moveToFood=collect&&e.x!==r.x&&e.y-r.height<=155
   const crawl=e&&e.x===r.x&&e.y-r.height<=130&&!collect&&!q.canFeed(r)&&!q.toss
   if(!r.flying&&(evade||jump||crawl||moveToFood||q.canThrow(r)))r.tap(defaults)
   r.step(defaults)
   q.advance(r,defaults,false,false)
   if(q.attack?.start===r.tick)attacks.push([q.attack.shooter,r.height/18])
 }
 assert.ok(r.height>=finish,q.ended+' at '+r.height/18)
 assert.equal(q.cleared,q.spikes.length)
 assert.equal(q.mistakes,0)
 assert.equal(q.fed,feed?3:0)
 if(feed)assert.equal(q.meal.points,800)
 if(!feed)assert.equal(q.latched,-1000)
 assert.equal(q.score,q.cleared*100+q.bonuses)
 assert.equal(attacks.length,10)
 assert.ok(attacks[0][1]>=200&&!attacks[0][0])
 assert.ok(attacks[1][1]>=300&&attacks[1][0])
 if(mode==='safe')assert.equal(q.best,0)
})

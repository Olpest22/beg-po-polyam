import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Run,defaults} from '../src/physics.ts'
import {Course,finish,flyerX} from '../src/course.ts'
import {recordKey} from '../src/records.ts'

test('The two kilometres have separate tracks, enemies and records',()=>{
 const a=new Course(),b=new Course(2)
 assert.equal(a.flyers.length,0)
 assert.notDeepEqual(a.spikes,b.spikes)
 assert.notEqual(recordKey(defaults,false),recordKey(defaults,false,2))
 for(const [i] of b.flyers.entries()){
   for(let t=0;t<600;t++)assert.ok(Math.abs(flyerX(i,t)-195)<=83)
 }
})
test('Only a jump catches a flyer, once, without increasing speed or combo',()=>{
 const r=new Run(),q=new Course(2)
 r.height=q.flyers[0];r.x=195;r.combo=7
 q.advance(r,defaults,false,false)
 assert.equal(q.caught,0)
 r.tap(defaults)
 for(let i=0;i<2;i++)q.advance(r,defaults,false,false)
 assert.equal(q.caught,1)
 assert.equal(q.score,200)
 assert.equal(r.combo,7)
 assert.equal(q.mistakes,0)
})
for(const action of ['wait','dodge','strike'])test('First ambush: '+action,()=>{
 const r=new Run(),q=new Course(2)
 r.height=300*18
 q.next=q.spikes.findIndex(p=>p.y>=333*18)
 q.flyers.forEach((y,i)=>{if(y<333*18)q.target=i+1})
 while(!q.attack&&r.tick<200){
   r.step(defaults);q.advance(r,defaults,false,false)
 }
 const a=q.attack
 assert.ok(a&&r.height>300*18)
 assert.equal(a.wall,53)
 while(!q.ended&&r.height<337*18){
   if(action==='dodge'&&r.tick===a.start+20)r.tap(defaults)
   if(action==='strike'&&!r.flying&&!q.smash&&333*18-r.height<45)r.tap(defaults)
   r.step(defaults);q.advance(r,defaults,false,false)
   if(r.tick-a.start<60)assert.equal(a.progress,0)
   assert.equal(a.wall,53)
 }
 if(action==='wait')assert.equal(q.ended,'Атака кляксы')
 else assert.equal(q.mistakes,0)
 if(action==='strike')assert.equal(q.smash?.points,400)
 if(action==='dodge'){
   assert.ok(q.passedFlyer.dive)
   assert.equal(q.passedFlyer.x,a.wall)
 }
 assert.equal(q.enemyCombo,action==='strike'?5:0)
})
for(const action of ['wait','dodge','late','practice'])test('Finale shooter: '+action,()=>{
 const r=new Run(),q=new Course(2)
 q.startFinale(r)
 assert.equal(q.training,true)
 assert.equal(q.spikes[q.next].y,722*18)
 q.next=q.spikes.length // Isolate the shot from the preceding spikes.
 while(!q.attack&&r.tick<200){
   r.step(defaults);q.advance(r,defaults,false,false)
 }
 const a=q.attack
 assert.ok(a?.shooter)
 assert.equal(a.wall,53)
 while(!q.ended&&r.height<750*18){
   if(action==='dodge'&&r.tick===a.start+20)r.tap(defaults)
   if(action==='late'&&!r.flying&&r.x===a.wall&&a.aimY-r.height<=36)r.tap(defaults)
   r.step(defaults);q.advance(r,defaults,action==='practice',false)
 }
 assert.ok(q.fired>=a.start+60)
 assert.equal(a.wall,53)
 assert.equal(q.mistakes,action==='wait'||action==='practice'?1:0)
 assert.equal(q.enemyCombo,action==='late'?3:0)
 assert.equal(!!q.ended,action==='wait')
})
for(const margin of [50,100])test('Second kilometre, jump margin '+margin,()=>{
 const r=new Run(),q=new Course(2)
 r.tap(defaults)
 while(!q.ended&&r.tick<8000){
   const p=q.spikes[q.next]
   const ink=q.puddles.some(m=>Math.sign(m)===r.side&&Math.abs(m)*18>r.height&&Math.abs(m)*18-r.height<=60)
   const evade=q.attack?.wall===r.x&&q.attack.aimY-r.height<=(margin===100?100:q.attack.shooter?36:44)
   if(!r.flying&&(evade||(p&&p.dir===-r.side&&p.y-r.height<=margin)||(margin===50&&ink)))r.tap(defaults)
   r.step(defaults)
   q.advance(r,defaults,false,false)
 }
 assert.ok(r.height>=finish)
 assert.equal(q.mistakes,0)
 assert.equal(q.cleared,q.spikes.length)
 assert.ok(q.caught>0&&q.caught<q.flyers.length)
 assert.equal(q.score,q.cleared*100+q.bonuses)
 if(margin===100)assert.equal(q.best,0)
 else {assert.equal(q.inkHit,-1000);assert.ok(q.best>=75);assert.ok(q.enemyCombo>=35)}
})

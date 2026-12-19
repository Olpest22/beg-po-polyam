import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Run,Clock,defaults,left,right} from '../src/physics.ts'
const s={...defaults,risk:0}
test('Risk awards recharge boost, empty jumps and zero grades do not',()=>{
 const r=new Run()
 r.award(99,defaults)
 while(r.height<80*18)r.step(defaults)
 assert.ok(r.boostLeft<.12&&r.boostLeft>0)
 r.award(1,defaults)
 assert.equal(r.boostLeft,1)
 const start=r.height
 while(r.height-start<89*18)r.step(defaults)
 r.tap(defaults)
 r.award(0,defaults)
 const length=r.length
 for(let i=0;i<8;i++)r.step(defaults)
 assert.equal(r.combo,0)
 assert.equal(r.boost,0)
 assert.equal(r.length,length)
 assert.ok(r.pace>0&&r.pace<75)
 for(let i=0;i<310;i++)r.step(defaults)
 assert.equal(r.multiplier,1)
})
import {Reservoir,economy} from '../src/ink.ts'
test('Ink drains by distance, with a gentle first 200 m',()=>{
 const r=new Run(),t=new Reservoir()
 r.height=201*18
 t.step(r,0,economy)
 assert.ok(Math.abs(t.amount-83.68)<1e-6)
 while(!t.dry&&r.height<500*18){
   const before=r.height;r.step(s);t.step(r,before,economy)
 }
 assert.ok(Math.abs(r.height/18-462.5)<.2)
 assert.equal(t.amount,0)
})
test('Boost reaches farther, one pickup only, refill capped',()=>{
 const r=new Run(),t=new Reservoir()
 r.height=14*18;r.x=135
 assert.equal(t.step(r,0,economy),false)
 r.boost=1
 assert.equal(t.step(r,r.height,economy),true)
 assert.equal(t.amount,100)
 assert.equal(t.step(r,r.height,economy),false)
 assert.equal(t.collected,1)
})
test('A steady rhythm reaches 1 km without changing jump physics',()=>{
 const r=new Run(),t=new Reservoir()
 for(let i=0;i<7000&&r.height<18000;i++){
   if(i%45===0)r.tap(s)
   const before=r.height;r.step(s);t.step(r,before,economy)
 }
 assert.ok(r.height>=18000&&t.amount>0&&t.collected>30)
})
test('Only precise taps build a series, the first buffered tap wins',()=>{
 const r=new Run()
 r.tap(s)
 const steps=n=>{for(let i=0;i<n;i++)r.step(s)}
 steps(29);r.tap(s);steps(6)
 assert.equal(r.combo,1)
 steps(r.length-7);r.tap(s);steps(6);r.tap(s);steps(1)
 assert.equal(r.combo,1)
 steps(r.length+6);r.tap(s)
 assert.equal(r.combo,2)
 steps(r.length+7);r.tap(s)
 assert.equal(r.combo,2)
 steps(r.length+25)
 assert.equal(r.combo,0)
})
test('75 consecutive Perfect rebounds accelerate and coast back to base',()=>{
 const r=new Run()
 r.tap(s)
 for(let n=1;n<=76;n++){
   while(r.elapsed<r.length-3)r.step(s)
   r.tap(s)
   for(let i=0;i<3;i++)r.step(s)
   assert.equal(r.combo,n)
   if(n<50)assert.equal(r.boost,0)
   if(n===50)assert.equal(r.burst,r.tick)
 }
 assert.equal(r.length,18)
 assert.equal(r.multiplier,1.6)
 for(let i=0;i<18+25;i++)r.step(s)
 assert.equal(r.combo,0)
 assert.ok(r.multiplier>1.59)
 for(let i=0;i<299;i++)r.step(s)
 assert.equal(r.multiplier,1)
 assert.equal(r.boost,0)
})
test('Preview follows curve, respects toggle and never retimes a flight',()=>{
 for(const [combo,steps,speed] of [[0,35,1],[20,29,1.15],[50,20,1.5],[75,18,1.6],[100,18,1.6]]){
  const r=new Run()
  r.tap(s,combo);r.step(s,combo)
  assert.equal(r.length,steps)
  assert.equal(r.multiplier,speed)
  r.step({...s,dynamic:0},combo)
  assert.equal(r.length,steps)
  assert.equal(r.multiplier,1)
 }
})
test('Same input at 30, 60, 90, 120 and 144 Hz',()=>{
 let expected
 for(const fps of [30,60,90,120,144]){
  const c=new Clock(), r=new Run()
  for(let i=0;i<fps*2;i++) c.advance(1000/fps,()=>{
   if(r.tick%35===0) r.tap(s)
   r.step(s)
  })
  assert.equal(r.tick,240)
  assert.equal(r.contacts,6)
  expected??=r.height
  assert.equal(r.height,expected)
  assert.ok(r.height>660)
 }
})
test('Early taps expire, buffered taps produce one rebound',()=>{
 for(const remaining of [14,15]){
  const r=new Run()
  r.tap(s)
  while(r.length-r.elapsed>remaining) r.step(s)
  r.tap(s); r.tap(s)
  while(r.tick<120) r.step(s)
  assert.equal(r.contacts,remaining===14?2:1)
  assert.equal(r.x,remaining===14?left:right)
 }
})
test('Changed flight parameters take effect on the next launch',()=>{
 const r=new Run()
 r.tap(s)
 for(let i=0;i<35;i++) r.step({...s,duration:500,push:60})
 assert.equal(r.x,right)
 assert.equal(r.contacts,1)
})

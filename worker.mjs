import {Course,finish} from './src/course.ts'
import {Run,defaults,endlessSpeed} from './src/physics.ts'

export function verify(level,data){
 if(!data||typeof data!=='object')return
 const {seed,taps,ticks,name,player}=data
 if(typeof name!=='string'||!/^[-\p{L}\p{N}_ ]{1,16}$/u.test(name)||!name.trim())return
 if(typeof player!=='string'||!/^[a-f0-9-]{36}$/.test(player))return
 if((!level||seed!==undefined)&&(!Number.isInteger(seed)||seed<0||seed>0xffffffff))return
 if(!Number.isInteger(ticks)||ticks<1||ticks>(level?12000:216000))return
 if(!Array.isArray(taps)||taps[0]!==0||taps.length>ticks||
   taps.some((t,i)=>!Number.isInteger(t)||t>=ticks||(i>0&&t<=taps[i-1])))return
 const run=new Run(),q=new Course(level,seed)
 let next=0
 while(!q.ended&&run.tick<ticks){
   if(run.tick===taps[next]){run.tap(defaults);next++}
   run.step(defaults,undefined,level?1:endlessSpeed(run.height))
   q.advance(run,defaults,false,false)
 }
 if(!q.ended||run.tick!==ticks||level&&(q.mistakes||run.height<finish))return
 const metres=Math.floor(run.height/18)
 return {score:q.score,metres,points:level?q.score:metres}
}

export default {
 async fetch(request,env){
   const url=new URL(request.url)
   if(url.pathname!=='/api/leaders')return new Response(null,{status:404})
   const id=url.searchParams.get('level')
   const invalid=()=>new Response(null,{status:400})
   if(!id||!/^\d$/.test(id)||Number(id)>3)return invalid()
   const level=Number(id)
   if(request.method==='POST'){
     if(request.headers.get('Origin')!==url.origin||request.headers.get('Content-Type')!=='application/json')return invalid()
     const size=Number(request.headers.get('Content-Length'))
     if(!size||size>128000)return invalid()
     const data=await request.json().catch(()=>null)
     const row=verify(level,data)
     if(!row)return invalid()
     await env.DB.prepare(`INSERT INTO leaders(level,player,name,score,metres,points) VALUES(?,?,?,?,?,?)
       ON CONFLICT(level,player) DO UPDATE SET name=excluded.name,score=excluded.score,metres=excluded.metres,points=excluded.points
       WHERE (excluded.points,excluded.score) >= (leaders.points,leaders.score)`)
       .bind(level,data.player,data.name.trim(),row.score,row.metres,row.points).run()
   }else if(request.method!=='GET')return new Response(null,{status:405})
   const {results}=await env.DB.prepare('SELECT name,score,metres FROM leaders WHERE level=? ORDER BY points DESC,score DESC LIMIT 10').bind(level).all()
   return Response.json(results,{headers:{'Cache-Control':'no-store'}})
 }
}

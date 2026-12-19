import './menu.css'
type Entry={name:string,score:number,metres:number}
type Proof={seed?:number,taps:number[],ticks:number}
type Board={rows:Entry[],best?:Proof}
const el=(id:string)=>document.getElementById(id)!
const rank=el('ranking') as HTMLSelectElement
const nick=el('nickname') as HTMLInputElement
const send=el('publish') as HTMLButtonElement
const notice=el('notice')
const memory=new Map<string,string>()
function read(k:string){
 try{return memory.get(k)??localStorage.getItem(k)}catch{return memory.get(k)}
}
function save(k:string,v:string){
 memory.set(k,v)
 try{localStorage.setItem(k,v)}catch{volatile=true}
}
let volatile=false,online=false,version=0
const key=(level:number)=>'ink-board-v2-'+level
function board(level:number):Board{
 try{
   const data=JSON.parse(read(key(level))||'null')
   if(Array.isArray(data?.rows))return data
 }catch{}
 return {rows:[]}
}
nick.value=read('ink-name')||'Заяц'
const name=()=>nick.value.trim()||'Заяц'
nick.onchange=()=>save('ink-name',name())
const value=(row:Entry,level:number)=>level?row.score+' оч.':row.metres+' м'
export function recordRun(level:number,score:number,metres:number,proof:Proof){
 const data=board(level),row={name:name(),score,metres}
 data.rows.push(row)
 data.rows.sort((a,b)=>level?b.score-a.score:b.metres-a.metres||b.score-a.score)
 if(data.rows[0]===row)data.best=proof
 data.rows.length=Math.min(10,data.rows.length)
 save(key(level),JSON.stringify(data))
}
function render(rows:Entry[],level:number){
 const list=el('rows')
 list.replaceChildren()
 rows.forEach((row,i)=>{
   const li=document.createElement('li')
   for(const [tag,text] of [['b',String(i+1)],['span',row.name],['strong',value(row,level)]]){
     const cell=document.createElement(tag)
     cell.textContent=text
     li.append(cell)
   }
   list.append(li)
 })
}
async function draw(submit=false){
 const id=++version,level=Number(rank.value),data=board(level)
 el('local').setAttribute('aria-pressed',String(!online))
 el('online').setAttribute('aria-pressed',String(online))
 el('criteria').textContent=(level?'Лучшие результаты на финише.':'Максимальная высота за забег.')+' Только обычные настройки.'
 send.hidden=true
 if(!online){
   render(data.rows,level)
   notice.textContent=volatile?'Результаты хранятся до закрытия страницы.':data.rows.length?'Ник применяется к новым забегам.':level?'Заверши уровень, чтобы попасть в таблицу.':'Сыграй в бесконечном режиме, чтобы открыть счёт.'
   return
 }
 render([],level)
 if(location.protocol==='file:'){
   notice.textContent='Общий топ доступен в сетевой версии. В этом файле сохраняются местные рекорды.'
   return
 }
 notice.textContent=submit?'Проверяем забег…':'Загружаем результаты…'
 try{
   let body
   if(submit){
     let player=read('ink-player')
     if(!player){player=crypto.randomUUID();save('ink-player',player)}
     body=JSON.stringify({player,name:name(),...data.best})
   }
   const reply=await fetch('/api/leaders?level='+level,{method:submit?'POST':'GET',body,headers:submit?{'Content-Type':'application/json'}:{},signal:AbortSignal.timeout(12000)})
   if(id!==version)return
   if(reply.status===400){notice.textContent='Проверь ник и повтор забега. Используй буквы, цифры, пробел, дефис или подчёркивание.';send.hidden=false;return}
   if(!reply.ok)throw Error()
   const rows=await reply.json()
   if(id!==version)return
   if(!Array.isArray(rows))throw Error()
   render(rows,level)
   notice.textContent=submit?'Забег проверен. В топ идёт лучший результат с этого устройства.':data.best?'При отправке ник и результат будут видны всем.':rows.length?'Сначала установи личный рекорд.':'Пока нет результатов. Стань первым!'
   if(data.best&&!submit&&data.best.ticks>216000){
     notice.textContent='В демке общий топ принимает забеги до 30 минут. Твой рекорд сохранён на устройстве.'
   }else if(data.best&&!submit){
     send.textContent='Опубликовать · '+value(data.rows[0],level)
     send.hidden=false
   }
 }catch{
   if(id===version)notice.textContent='Общий топ недоступен. Личные результаты остались на устройстве.'
 }
}
export function openBoard(level:number){
 rank.value=String(level)
 el('cover').hidden=true
 el('board').hidden=false
 online=false
 void draw()
}
el('local').onclick=()=>{online=false;void draw()}
el('online').onclick=()=>{online=true;void draw()}
rank.onchange=()=>void draw()
send.onclick=()=>void draw(true)
el('back').onclick=()=>{version++;el('cover').hidden=false;el('board').hidden=true}

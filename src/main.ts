import './style.css'
import {openBoard,recordRun} from './leaderboard'
import {Clock,Run,defaults,endlessSpeed,hz,type Settings} from './physics'
import {blank,improve,recordKey,type Stats} from './records'
import {styleKey,readSample,recordFinish,totals} from './profile'
import {Art} from './art'
import {Course,finish} from './course'
import {newSeed,retryRoute} from './routes'
import {Reservoir,economy,type Balance} from './ink'

const el=(id:string)=>document.getElementById(id)!
const canvas=document.querySelector('canvas')!
const ctx=canvas.getContext('2d')!
const panel=document.querySelector('aside')!
const shape=el('shape') as HTMLSelectElement
const sound=el('sound') as HTMLInputElement, vibe=el('vibe') as HTMLInputElement
const key='tetrad-lab-v1'
const s={...defaults}
const mode=el('mode') as HTMLSelectElement
const levelPick=el('levelPick') as HTMLSelectElement
const selected=new URLSearchParams(location.search).get('level')??location.pathname.match(/level([23])\.html$/)?.[1]
let chapter=selected==='endless'||selected==='0'||location.pathname.endsWith('/endless.html')?0:selected==='3'?3:selected==='2'?2:1
let course=new Course(chapter,chapter===0?newSeed():undefined)
const offset=()=>Math.max(0,chapter-1)*1000
const metres=()=>Math.floor(run.height/18)+offset()
const obstacles=el('obstacles') as HTMLInputElement
const practice=el('practice') as HTMLInputElement
const dynamic=el('dynamic') as HTMLInputElement
const manual=el('manual') as HTMLInputElement
el('adjust').onclick=()=>{
 const box=el('timing')
 box.hidden=!box.hidden
 el('adjust').setAttribute('aria-expanded',String(!box.hidden))
 el('adjust').textContent=box.hidden?'Темп ▾':'Темп ▴'
}
let tank=new Reservoir()
const enabled=el('enabled') as HTMLInputElement
const balance={...economy}
const knobs:[keyof Balance,string,number,number,string][]=[
 ['drain','Расход на 100 м',5,100,'%'],['spacing','Между каплями',6,32,' м'],['refill','За каплю',1,30,'%']
]
function tip(){
 if(chapter===0){
   el('tip').innerHTML='С 300 м бег ускоряется.<br>После 3 км враги перемешиваются.'
   return
 }
 if(chapter===3&&obstacles.checked){
   el('tip').innerHTML='Зелёный паразит замедляет бег.<br>Прыгни, чтобы его стряхнуть'
   return
 }
 if(chapter===2&&obstacles.checked){
   el('tip').innerHTML=s.risk
     ?'Сбивай кляксы в прыжке.<br>За каждую — от 200 очков.'
     :'Жёлтый глаз · безобидная клякса<br>Сбей в прыжке за 200 очков'
   return
 }
 el('tip').innerHTML=s.risk
   ? obstacles.checked?'Чем ближе прыжок к шипу,<br>тем больше комбо.':'Включи шипы для комбо'
   :'Прыгай в момент касания стены,<br>чтобы набрать комбо'
}
el('tune').onclick=()=>{
 const box=el('balance')
 box.hidden=!box.hidden
 el('tune').setAttribute('aria-expanded',String(!box.hidden))
 el('tune').textContent=box.hidden?'Баланс ▾':'Баланс ▴'
}
const presets=[{...defaults,duration:370,push:12,buffer:150,stretch:14,trail:320},defaults,
  {...defaults,duration:220,push:43,buffer:90,stretch:30,trail:160}]
const fields:[keyof Settings,string,number,number,number,string][]=[
 ['speed','Скорость бега',150,600,10,' пкс/с'],['duration','Время полёта',160,500,10,' мс'],
 ['push','Сила толчка',0,65,1,'%'],['buffer','Буфер нажатия',0,160,5,' мс'],
 ['stretch','Растяжение',0,38,1,'%'],['trail','Длина следа',40,480,10,' мс'],['ink','Брызги у стены',0,20,1,'']
]
const tuning:typeof fields=[
 ['minFlight','Мин. полёт',100,200,5,' мс'],['topSpeed','Макс. скорость',100,200,5,'%'],
 ['peak','Пик при комбо',55,100,5,'×'],['coast','Торможение с пика',500,4000,100,' мс'],
 ['effects','Эффекты скорости',0,100,5,'%']
]
try{
 const saved=JSON.parse(localStorage.getItem(key)||'{}')
 for(const [k,,min,max] of [...fields,...tuning]) if(Number.isInteger(saved[k])&&saved[k]>=min&&saved[k]<=max)s[k]=saved[k]
 s.dynamic=saved.dynamic===0?0:1
 s.risk=saved.risk===0?0:1
 obstacles.checked=saved.risk===undefined||saved.obstacles!==false
 practice.checked=saved.practice===true
 sound.checked=saved.sound!==false
 vibe.checked=saved.vibe===true
 enabled.checked=saved.dynamic!==undefined&&saved.enabled===true
 for(const [k,,min,max] of knobs)if(Number.isInteger(saved[k])&&saved[k]>=min&&saved[k]<=max)balance[k]=saved[k]
 if(['ink','round','classic'].includes(saved.shape))shape.value=saved.shape
}catch{}
if(chapter!==1)obstacles.checked=true
function labelLevel(){
 el('finale').hidden=chapter<2
 obstacles.disabled=chapter===0
 el('trackLabel').textContent=chapter===0?'Трасса · ∞':'Шипы · 1 км'
 el('finale').textContent=trainingLabel()
 levelPick.value=String(chapter)
 document.body.classList.toggle('swarm',chapter!==1)
 el('title').textContent=chapter===0?'Бесконечный бег':chapter===3?'Мутация':chapter===2?'Чернильный рой':'Бег по полям'
 el('count').textContent=offset()+' м'
}
function trainingLabel(){
 return chapter===3?'Тренировка мутантов · 2578 м':'Тренировка стрелков · 1710 м'
}
labelLevel()
if(!navigator.vibrate)vibe.parentElement!.hidden=true
const buttons=document.querySelectorAll<HTMLButtonElement>('nav button')
function refresh(){
 mode.value=s.risk?'risk':'rhythm'
 el('guide').textContent=s.risk?'Good +1 · Perfect +3 · Insane +5. Форсаж с ×50. Получай бонус за риск хотя бы раз в 90 м, чтобы удержать его.':'Тап в пределах 50 мс от касания даёт +1. Пауза у стены дольше 200 мс сбрасывает серию.'
 dynamic.checked=!!s.dynamic
 for(const [k,,,,unit] of knobs){
   ;(el(k) as HTMLInputElement).value=String(balance[k])
   el(k+'Value').textContent=balance[k]+unit
 }
 for(const [k,,,,,unit] of [...fields,...tuning]){
   ;(el(k) as HTMLInputElement).value=String(s[k])
   el(k+'Value').textContent=s[k]+unit
 }
 buttons.forEach((b,i)=>b.classList.toggle('active',fields.every(([k])=>s[k]===presets[i][k])))
}
for(const [k,name,min,max] of knobs){
 el('balance').insertAdjacentHTML('beforeend',`<label for="${k}">${name}<output id="${k}Value"></output></label><input id="${k}" type="range" min="${min}" max="${max}">`)
 const input=el(k) as HTMLInputElement
 input.oninput=()=>{balance[k]=input.valueAsNumber;refresh()}
}
tip()
for(const field of [...fields,...tuning]){
 const [k,name,min,max,step]=field
 el(tuning.includes(field)?'timing':'sliders').insertAdjacentHTML('beforeend',`<label for="${k}">${name}<output id="${k}Value"></output></label><input id="${k}" type="range" min="${min}" max="${max}" step="${step}">`)
 const input=el(k) as HTMLInputElement
 input.oninput=()=>{s[k]=input.valueAsNumber;refresh();el('note').textContent='Изменения действуют сразу или со следующего прыжка'}
}
buttons.forEach((b,i)=>b.onclick=()=>{for(const [k] of fields)s[k]=presets[i][k];refresh();el('note').textContent='Выбран пресет «'+b.textContent+'»'})
dynamic.onchange=()=>{s.dynamic=Number(dynamic.checked);dynamic.blur();if(!saved)tip()}
refresh()
el('save').onclick=()=>{
 try{localStorage.setItem(key,JSON.stringify({...s,...balance,obstacles:obstacles.checked,practice:practice.checked,enabled:enabled.checked,sound:sound.checked,vibe:vibe.checked,shape:shape.value}));el('note').textContent='Сохранено на этом устройстве'}
 catch{el('note').textContent='Хранилище недоступно'}
}
el('reset').onclick=()=>{
 stopPreview()
 Object.assign(balance,economy);enabled.checked=false;tank=new Reservoir();el('empty').hidden=true
 Object.assign(s,defaults);sound.checked=true;vibe.checked=false;shape.value='ink';refresh()
 obstacles.checked=true;practice.checked=false;practice.disabled=false;restart()
 tip()
 el('note').textContent='Настройки сброшены. Сохранить для следующего запуска?'
}
function show(open:boolean){
 panel.hidden=!open
 document.body.classList.toggle('editing',open)
}
show(false)
el('toggle').onclick=()=>show(panel.hidden)
el('close').onclick=()=>show(false)
let audio:AudioContext|undefined
let wind:GainNode|undefined
function unlock(){
 if(!sound.checked || !window.AudioContext)return
 try{
   audio??=new AudioContext({latencyHint:'interactive'})
   if(audio.state==='suspended')void audio.resume()
   if(wind)return
   const noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
   const data=noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter()
   source.buffer=noise;source.loop=true
   filter.type='bandpass';filter.frequency.value=740;filter.Q.value=.65
   wind=audio.createGain();wind.gain.value=0
   source.connect(filter).connect(wind).connect(audio.destination);source.start()
 }catch{}
}
sound.onchange=unlock
function tone(hit:boolean){
 if(!audio||!sound.checked)return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type=hit?'sine':'triangle'
 const pitch=hit?1-run.boost*.28:1+Math.min(run.combo,50)*.007
 o.frequency.setValueAtTime((hit?220:230)*pitch,t)
 o.frequency.exponentialRampToValueAtTime((hit?65:565)*pitch,t+.085)
 g.gain.setValueAtTime(.001,t)
 g.gain.exponentialRampToValueAtTime(hit?.17:.09,t+.004)
 g.gain.exponentialRampToValueAtTime(.001,t+.11)
 o.connect(g).connect(audio.destination);o.start();o.stop(t+.12)
}
function enemyTone(kind:'shot'|'dive'|'hungry'|'fed'){
 if(!audio||!sound.checked)return
 const [from,to,duration]={shot:[390,940,.32],dive:[740,170,.22],hungry:[145,82,.24],fed:[310,720,.14]}[kind]
 const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
 o.type=kind==='shot'?'sine':'triangle'
 o.frequency.setValueAtTime(from,t)
 o.frequency.exponentialRampToValueAtTime(to,t+duration)
 g.gain.setValueAtTime(.001,t)
 g.gain.exponentialRampToValueAtTime(.11,t+.015)
 g.gain.exponentialRampToValueAtTime(.001,t+duration)
 o.connect(g).connect(audio.destination);o.start();o.stop(t+duration)
}
function inkTone(dry:boolean,sticky=false){
 if(!audio||!sound.checked)return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type=dry?'triangle':'sine'
 o.frequency.setValueAtTime(sticky?520:dry?290:610,t)
 o.frequency.exponentialRampToValueAtTime(sticky?100:dry?65:1210,t+(sticky?.15:dry?.27:.085))
 g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.12,t+.012)
 g.gain.exponentialRampToValueAtTime(.001,t+(dry?.42:.19))
 o.connect(g).connect(audio.destination);o.start();o.stop(t+.44)
}
let run=new Run(),clock=new Clock(),art=new Art(),started=false
const combo=el('combo') as HTMLInputElement
let saved:{run:Run,clock:Clock,art:Art,started:boolean,course:Course}|undefined
const onTrack=()=>obstacles.checked&&(!saved||manual.checked)
const ended=()=>!!course.ended||(!saved&&tank.dry)
const menu=el('menu')
const replays=new WeakMap<Course,number[]>()
const recorded=new WeakSet<Course>()
function home(){
 stopPreview()
 show(false)
 el('back').click()
 el('resume').hidden=!started||ended()
 menu.hidden=false
 menu.scrollTop=0
 if(wind&&audio)wind.gain.setTargetAtTime(0,audio.currentTime,.03)
}
function leaveMenu(){
 menu.hidden=true
 last=performance.now()
}
function playMode(level:number){
 leaveMenu()
 Object.assign(s,defaults)
 practice.checked=enabled.checked=false
 refresh()
 chooseLevel(level)
}
el('home').onclick=home
el('normal').onclick=()=>playMode(1)
el('infinite').onclick=()=>playMode(0)
el('leaders').onclick=()=>openBoard(chapter)
el('resume').onclick=leaveMenu
menu.hidden=selected!==undefined||location.pathname.endsWith('/endless.html')
const keyForRun=()=>'v2-'+recordKey(s,enabled.checked,chapter)+(enabled.checked?'-'+Object.values(balance).join('-'):'')+(course.endless?'-endless-v2':course.seed===undefined?'':'-random-v1')
let displayedKey='',personal=blank
function loadRecords(){
 const id=keyForRun()
 if(id!==displayedKey){
   displayedKey=id
   try{personal=JSON.parse(localStorage.getItem(id)||'null')??blank}catch{personal=blank}
 }
}
function time(seconds:number){
 if(!seconds)return '—'
 const ticks=Math.round(seconds*100)
 const rest=(ticks%6000/100).toFixed(2).replace('.',',')
 return ticks<6000?rest+' с':Math.floor(ticks/6000)+':'+rest.padStart(5,'0')
}
const profile=[1,2,3].map(level=>{
 try{return readSample(localStorage.getItem(styleKey(level)))}
 catch{el('temporary').hidden=false;return null}
})
const unlocked=()=>chapter>0&&!!profile[chapter-1]
const nextAttempt=()=>retryRoute(course.seed,run.height>=finish,unlocked()&&onTrack()&&!saved,course.finale)
function routeButtons(){
 el('routes').hidden=!unlocked()
 el('original').textContent=course.seed===undefined?'Исходная ✓':'Исходная'
}
if(unlocked())course=new Course(chapter,newSeed())
routeButtons()
function showProfile(){
 const t=totals(profile)
 el('progress').textContent=t.count+' / 3'
 const rows=[...profile,t].map((r,i)=>{
   const name=['Клетка','Рой','Мутация','Итого'][i]
   return '<tr><td>'+name+'</td><td>'+(r?r.score:'—')+'</td><td>'+(r?'×'+r.best:'—')+'</td></tr>'
 }).join('')
 el('styleStats').innerHTML='<table><tr><th>Уровень</th><th>Очки</th><th>Пик</th></tr>'+rows+'</table>'+
  (t.count?'<p><b>Темп</b> · Форсаж '+(t.boostTicks/hz).toFixed(1).replace('.',',')+' с из '+time(t.ticks/hz)+
   '<br>Perfect '+t.perfects+' · Insane '+t.insane+'</p>'+
   '<p><b>Враги</b> · Сбито '+t.caught+', из них камикадзе '+t.counters+'<br>Отражено выстрелов '+t.blocks+
   '<br>Кормлений '+t.fed+', из них бросков '+t.throws+'<br>Обменяно комбо '+t.spent+'</p>':'')
}
showProfile()
function summary(){
 if(course.key!==keyForRun())course.training=true
 const now:Stats={metres:Math.floor(run.height/18),score:course.score,combo:course.best,seconds:run.tick/hz}
 const training=course.training||!!saved
 const taps=replays.get(course)
 if(!training&&taps&&!recorded.has(course)&&(course.endless||now.metres>=1000)
    &&!enabled.checked&&recordKey(s,false,chapter)===recordKey(defaults,false,chapter)){
   recorded.add(course)
   recordRun(chapter,now.score,now.metres,{ticks:run.tick,seed:course.seed,taps})
 }
 const sample=recordFinish(profile,course,run.tick,now.metres,training)
 if(sample){
   try{localStorage.setItem(styleKey(chapter),JSON.stringify(sample))}
   catch{el('temporary').hidden=false}
   showProfile()
   routeButtons()
 }
 loadRecords()
 personal=improve(personal,now,training)
 if(!training){
   try{localStorage.setItem(displayedKey,JSON.stringify(personal))}catch{}
 }
 const row=(label:string,value:string,best:string)=>'<tr><td>'+label+'</td><td>'+value+'</td>'+(training?'':'<td>'+best+'</td>')+'</tr>'
 el('result').innerHTML='<table><tr><th></th><th>Забег</th>'+(training?'':'<th>Рекорд</th>')+'</tr>'+
   row(chapter>=2?'Пройдено':'Высота',now.metres+' м',personal.metres+' м')+
   row('Очки',String(now.score),String(personal.score))+
   row('Комбо','×'+now.combo,'×'+personal.combo)+
   row('Время',time(now.seconds),course.endless?'—':time(personal.seconds))+'</table>'+
   '<em>Пройдено препятствий · '+course.cleared+'</em>'+
   (chapter>=2?'<em>Сбито клякс · '+course.caught+' из '+course.flyers.length+'</em>':'')+
   (course.endless?'<em>Сбито клякс · '+course.caught+'</em>':'')+
   (course.enemyCombo?'<em>Комбо за врагов · +'+course.enemyCombo+'</em>':'')+
   (course.fed?'<em>Накормлено мутантов · '+course.fed+'</em>':'')+
   (sample?'<em>Стиль игры · '+totals(profile).count+' из 3 · '+totals(profile).score+' оч.</em>':'')+
   (training?'<em>Тренировка · Ошибок '+course.mistakes+'</em>':'')
}
const canContinue=()=>!saved&&!!course.ended&&run.height>=finish&&chapter>0&&chapter<3
function continueLevel(){
 if(canContinue())chooseLevel(chapter+1)
}
function result(){
 el('empty').hidden=!ended()
 if(!ended())return
 el('tip').hidden=true
 el('reason').textContent=course.ended||'Чернила кончились'
 el('next').hidden=!canContinue()
 el('next').textContent=chapter===1?'Дальше · Чернильный рой →':'Дальше · Мутация →'
 if(chapter===3&&run.height>=finish)el('reason').textContent='Мутация пройдена!'
 if(chapter===2&&run.height>=finish)el('reason').textContent='Рой пройден!'
 if(onTrack())summary()
 else el('result').textContent=Math.floor(run.height/18)+' м · капель '+tank.collected
 const randomNext=nextAttempt()==='new'
 el('remix').hidden=!canContinue()&&(!randomNext||run.height<finish)
 el('retry').textContent=canContinue()?'Коснись, чтобы продолжить':course.endless?'Коснись, чтобы начать с нуля':randomNext?'Коснись для новой трассы':'Коснись, чтобы начать заново'
}
function fresh(seed:number|undefined){
 run=new Run();clock=new Clock();art=new Art();course=new Course(chapter,seed);started=false
 routeButtons()
 el('empty').hidden=true;el('count').textContent=metres()+' м'
}
function preview(){
 unlock()
 el('empty').hidden=true
 if(!saved){
   saved={run,clock,art,started,course}
 }
 fresh(course.seed);started=!manual.checked;last=performance.now()
 el('hint').hidden=true;el('tip').hidden=false
 el('tip').textContent=manual.checked?'Проба ×'+combo.value+' · коснись для старта':'Автопоказ · коснись для выхода'
 el('hits').textContent='Проба'
 el('demo').textContent='Выйти'
 el('level').textContent='×'+combo.value
}
function stopPreview(){
 if(!saved)return
 ;({run,clock,art,started,course}=saved)
 saved=undefined;last=performance.now()
 el('demo').textContent='Показать'
 el('hint').hidden=started
 el('tip').hidden=run.contacts>=3
 tip()
 result()
 el('count').textContent=metres()+' м'
 el('hits').textContent=run.contacts?'Стены · '+run.contacts:'0 касаний'
}
combo.oninput=preview
manual.onchange=()=>{manual.blur();preview()}
el('demo').onclick=()=>saved?stopPreview():preview()
function jump(){
 if(!menu.hidden)return
 if(saved&&!manual.checked){stopPreview();return}
 if(ended()){
   if(canContinue()){continueLevel();return}
   if(saved)preview()
   else restart(nextAttempt())
 }
 if(started)advance(performance.now())
 if(ended())return
 unlock()
 if(!started){last=performance.now();started=true;el('hint').hidden=true;course.key=keyForRun();course.training ||= practice.checked||!!saved;replays.set(course,[])}
 if(saved)el('tip').hidden=true
 if(!run.flying)tone(false)
 const taps=replays.get(course)
 const queued=run.queued
 const flying=run.flying
 run.tap(s,saved?combo.valueAsNumber:undefined)
 if(taps&&taps.at(-1)!==run.tick&&(!flying||(!queued&&run.queued)))taps.push(run.tick)
 if(!s.risk)feedback()
}
canvas.onpointerdown=e=>{if(e.isPrimary&&e.button===0){e.preventDefault();jump()}}
window.onkeydown=e=>{
 if(!menu.hidden){
   if(e.code==='Escape'){
     if(!el('board').hidden)el('back').click()
     else if(!el('resume').hidden)leaveMenu()
   }
   if(e.code==='F2'){e.preventDefault();leaveMenu();show(true)}
   return
 }
 if(e.code==='F2'){e.preventDefault();if(!e.repeat)show(panel.hidden)}
 if(e.code==='Escape'){if(saved)stopPreview();else if(!panel.hidden)show(false);else home()}
 if(e.code==='Space' && !(e.target instanceof HTMLInputElement && e.target.type==='checkbox')){
   e.preventDefault();if(!e.repeat)jump()
 }
}
function restart(route:'repeat'|'new'|'original'='repeat'){
 stopPreview()
 const finale=course.finale&&chapter>=2&&obstacles.checked
 tank=new Reservoir();el('empty').hidden=true;tip()
 fresh(chapter===0||route==='new'?newSeed(course.seed):route==='original'?undefined:course.seed)
 if(finale)prepareFinale()
 else el('finale').textContent=trainingLabel()
 el('hint').hidden=el('tip').hidden=false;el('hits').textContent='0 касаний'
}
function chooseLevel(n:number,route?:'original'|'new'){
 stopPreview()
 course.finale=false
 chapter=n
 obstacles.checked=true;practice.disabled=false
 labelLevel();restart(unlocked()?(route??'new'):'original');levelPick.blur()
 if(matchMedia('(max-width:820px)').matches)show(false)
}
function prepareFinale(){
 course.startFinale(run)
 el('finale').textContent='С начала уровня · '+(chapter-1)*1000+' м'
 el('count').textContent=metres()+' м'
 el('tip').innerHTML=chapter===3?'Красного мутанта обойди.<br>Зелёный пунктир покажет, как кормить.':'Уходи от оранжевого прицела.<br>Снаряд опасен даже в прыжке.'
}
el('finale').onclick=()=>{
 const exiting=course.finale
 chooseLevel(chapter,exiting?undefined:'original')
 if(!exiting)prepareFinale()
}
levelPick.onchange=()=>chooseLevel(Number(levelPick.value))
el('shuffle').onclick=()=>chooseLevel(chapter,'new')
el('remix').onclick=()=>restart()
el('original').onclick=()=>chooseLevel(chapter,'original')
el('next').onclick=continueLevel
el('restart').onclick=()=>saved&&manual.checked?preview():restart(ended()?nextAttempt():'repeat')
mode.onchange=()=>{
 s.risk=Number(mode.value==='risk')
 if(s.risk){obstacles.checked=true;practice.disabled=false}
 restart();refresh();mode.blur()
}
practice.disabled=!obstacles.checked
obstacles.onchange=()=>{
 practice.disabled=!obstacles.checked
 if(saved)stopPreview()
 restart();obstacles.blur()
}
practice.onchange=()=>{if(started&&practice.checked)course.training=true;practice.blur()}
enabled.onchange=()=>{
 stopPreview()
 if(tank.dry)restart()
 else {tank=new Reservoir();tip()}
 enabled.blur()
}
const ratio=Math.min(2,window.devicePixelRatio||1)
canvas.width=390*ratio;canvas.height=740*ratio;ctx.scale(ratio,ratio)
let last=performance.now(),sample=last,frames=0
document.onvisibilitychange=()=>{
 last=sample=performance.now();frames=0
 if(document.hidden&&wind&&audio)wind.gain.setTargetAtTime(0,audio.currentTime,.02)
}
function step(){
 if(ended())return
 if(saved && !manual.checked && !run.flying)run.tap(s,combo.valueAsNumber)
 const before=run.height
 const hit=run.step(s,saved?combo.valueAsNumber:undefined,course.endless&&onTrack()?endlessSpeed(before):1)
 if(onTrack()){
   if(!course.training&&course.key!==keyForRun())course.training=true
   const collision=course.advance(run,s,practice.checked,!!saved)
   if(course.attack?.start===run.tick)enemyTone(course.attack.shooter?'shot':'dive')
   if(course.meal?.tick===run.tick||course.blocked===run.tick)enemyTone('fed')
   if(course.fired===run.tick)tone(false)
   if(course.smash?.tick===run.tick)inkTone(false)
   if(course.latched===run.tick)el('tip').hidden=true
   if(course.canFeed(run)&&(course.latched===run.tick||course.crawlers[course.crawler].y-before>360))enemyTone('hungry')
   else if(course.inkHit===run.tick||course.latched===run.tick)inkTone(false,true)
   if(course.verdict?.tick===run.tick&&course.verdict.points>0)feedback()
   if(collision){
     inkTone(true)
     if(vibe.checked)navigator.vibrate?.(35)
     if(!saved)run.combo=0
   }
   if(course.ended){
     if(!collision)inkTone(false)
     result()
     return
   }
 }
 if(!saved&&enabled.checked){
   if(tank.step(run,before,balance))inkTone(false)
   if(tank.dry){
     inkTone(true)
     result()
     return
   }
 }
 art.step(run,s,hit)
 if(hit){
   tone(true)
   if(run.flying||(saved&&!manual.checked))tone(false)
   if(!s.risk)feedback()
   if(saved)return
   if(vibe.checked)navigator.vibrate?.(8)
   if(!onTrack())el('hits').textContent='Стены · '+run.contacts
   if(run.contacts>=3)el('tip').hidden=true
 }
}
function feedback(){
 if(saved||(s.risk?course.verdict?.tick!==run.tick:run.perfect!==run.tick))return
 if(run.burst===run.tick){
   if(vibe.checked)navigator.vibrate?.([15,25,20])
   if(audio&&sound.checked){
     const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
     o.frequency.setValueAtTime(280,t);o.frequency.exponentialRampToValueAtTime(46,t+.26)
     g.gain.setValueAtTime(.24,t);g.gain.exponentialRampToValueAtTime(.001,t+.4)
     o.connect(g).connect(audio.destination);o.start();o.stop(t+.41)
   }
 }else inkTone(false)
}
function advance(now:number){
 if(now<=last)return
 if(started&&!document.hidden&&!ended()){
   clock.advance(now-last,step)
   const height=metres()+' м'
   if(el('count').textContent!==height)el('count').textContent=height
 }
 last=now
}
function frame(now:number){
 if(!menu.hidden){last=now;requestAnimationFrame(frame);return}
 advance(now)
 const ms=run.flying?run.length*1000/120:run.flightMs(s)
 const label=Math.round(ms)+' мс · бег '+Math.round(run.multiplier*100)+'% · ×'+run.combo
 if(el('live').textContent!==label)el('live').textContent=label
 if(wind&&audio){
   const level=sound.checked&&!document.hidden&&!ended()?run.boost*(.105+.055*Math.sin(run.progress*Math.PI)):0
   wind.gain.setTargetAtTime(level,audio.currentTime,.065)
 }
 if(onTrack()){
   const status=course.score+' оч.'+(practice.checked?' · ✕'+course.mistakes:'')
   if(el('hits').textContent!==status)el('hits').textContent=status
   if(!started&&!saved){
     loadRecords()
     const line=course.finale?trainingLabel():practice.checked?'Тренировка · без рекордов':personal.metres?'Лучшее · '+personal.metres+' м · '+personal.score+' оч.':(chapter===3?'2–3 км':chapter===2?'1–2 км':'1 км')+' · '+(s.risk?'Риск':'Ритм')
     const info=course.endless?(practice.checked?'Тренировка · без рекордов':personal.metres?'Рекорд · '+personal.metres+' м':'0 м → ∞'):
       course.seed!==undefined&&obstacles.checked?'Случайная · '+course.seed.toString(36).toUpperCase()+' · '+(practice.checked?'Тренировка':personal.metres?personal.score+' оч.':'1 км'):line
     if(el('pb').textContent!==info)el('pb').textContent=info
   }
 }else if(el('pb').textContent)el('pb').textContent=''
 art.draw(ctx,run,s,shape.value,enabled.checked&&!saved?tank:undefined,onTrack()?course:undefined,now)
 frames++
 if(now-sample>600){el('fps').textContent=Math.round(frames*1000/(now-sample))+' FPS';sample=now;frames=0}
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

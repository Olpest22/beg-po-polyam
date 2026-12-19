export function newSeed(previous?:number){
  const next=Math.floor(Math.random()*0x100000000)
  return next===previous?(next+1)>>>0:next
}

// Only a finished attempt advances the random layout. An explicit replay,
// the original track and a training checkpoint keep their own rules.
export function retryRoute(seed:number|undefined,won:boolean,unlocked:boolean,finale:boolean){
  return unlocked&&!finale&&(won||seed!==undefined)?'new':'repeat'
}

// Each family contributes two distinct scenes per kilometre. The positions
// are local metres. Feeding pairs and shield shots stay in the same scene.
type Beat='spike'|'dive'|'shot'|'parasite'|'mutant'|'carry'|'throw'|'shield'
type Scene=[Beat,number][]
// Extra sequences for the endless climb. Keep a landing lane between attacks.
const gauntlet:Scene[]=[
  [['mutant',12],['dive',37],['parasite',54],['throw',71],['spike',89]],
  [['spike',12],['dive',36],['parasite',51],['carry',69],['spike',87]],
  [['mutant',12],['shield',30],['shot',42],['dive',73],['spike',90]],
  [['spike',11],['dive',35],['shot',64],['mutant',85]],
  [['mutant',12],['shot',36],['spike',54],['dive',78]]
]
const mutation:Scene[][]=[
  [
    [['spike',12],['parasite',30],['carry',48],['dive',72],['spike',89]],
    [['spike',11],['dive',36],['parasite',52],['carry',70],['spike',89]],
    [['parasite',14],['carry',32],['spike',49],['dive',73],['spike',89]],
    [['spike',11],['dive',34],['spike',53],['parasite',70],['carry',88]]
  ],[
    [['spike',13],['parasite',29],['throw',47],['shot',71],['spike',89]],
    [['spike',11],['shot',35],['parasite',55],['throw',72],['spike',89]],
    [['parasite',12],['throw',30],['spike',47],['shot',70],['spike',88]],
    [['spike',12],['shot',36],['spike',55],['parasite',71],['throw',88]]
  ],[
    [['spike',11],['shield',30],['shot',41],['dive',72],['spike',89]],
    [['spike',12],['dive',36],['shield',54],['shot',65],['spike',88]],
    [['shield',18],['shot',30],['spike',49],['dive',73],['spike',89]],
    [['spike',12],['dive',36],['spike',54],['shield',75],['shot',86]]
  ],[
    [['mutant',12],['dive',36],['spike',52],['dive',75],['spike',90]],
    [['spike',11],['dive',34],['mutant',51],['dive',75],['spike',90]],
    [['spike',12],['dive',36],['dive',63],['mutant',78],['spike',91]],
    [['spike',12],['dive',35],['spike',50],['dive',74],['mutant',90]]
  ],[
    [['mutant',12],['spike',30],['shot',54],['mutant',72],['spike',89]],
    [['spike',11],['mutant',28],['mutant',46],['shot',70],['spike',89]],
    [['mutant',13],['shot',37],['spike',55],['mutant',72],['spike',89]],
    [['spike',11],['shot',35],['mutant',55],['spike',72],['mutant',89]]
  ]
]

// Distances are local metres. A sign on a wall object selects its side.
export function generateRoute(level:number,seed:number,mixed=false){
  let state=seed>>>0
  function pick(n:number){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return Math.floor(state*n/4294967296)
  }
  function shuffle<T>(items:T[]){
    for(let i=items.length-1;i>0;i--){
      const j=pick(i+1),old=items[i]
      items[i]=items[j];items[j]=old
    }
    return items
  }
  const groups:number[][]=[],waves:number[]=[],guns=new Set<number>()
  const flyers:number[]=[],puddles:number[]=[]
  const crawlers:{x:number,y:number,mutant:boolean}[]=[]
  let base=0,side=1
  function spike(m:number,n=1){
    groups.push([side*(base+m),n])
    if(pick(5)!==0)side=-side
  }
  function wave(m:number,shot:boolean){
    waves.push(base+m)
    if(shot)guns.add(base+m)
    flyers.push(base+m+(shot?6:0))
  }
  function bug(m:number,wall:number,mutant=false){
    crawlers.push({x:wall<0?53:337,y:(base+m)*18,mutant})
  }
  // Shuffle complete encounters so a delayed attack, its escape and any
  // parasite involved stay together. Each block has room on both ends.
  if(level===3){
    const pairs=mutation.map((family,i)=>mixed?shuffle([gauntlet[i],family[pick(family.length)]]):shuffle([...family]).slice(0,2))
    // Spread the two variations over different halves of the run.
    const order=shuffle([0,1,2,3,4])
    const second=shuffle([0,1,2,3,4])
    if(second[0]===order[4])second.push(second.shift()!)
    let lastWall=0
    for(const [index,family] of [...order,...second].entries()){
      base=index*100+pick(5)-2
      side=pick(2)?1:-1
      let wall=side
      const scene=pairs[family][index<5?0:1]
      const firstGroup=groups.length,firstBug=crawlers.length
      let previous:Beat|undefined
      for(const [beat,offset] of scene){
        const m=index===0&&previous===undefined?Math.max(16,offset):offset
        switch(beat){
          case 'spike':
            if(previous==='carry'||previous==='mutant')side=-wall
            spike(m);break
          case 'dive':case 'shot': wave(m,beat==='shot');break
          case 'parasite':case 'shield':
            wall=previous==='spike'?-Math.sign(groups[groups.length-1][0]):pick(2)?1:-1
            bug(m,wall)
            break
          case 'carry':case 'throw': bug(m,beat==='carry'?wall:-wall,true);break
          case 'mutant':
            wall=-wall
            bug(m,wall,true)
            break
        }
        previous=beat
      }
      // Mirror the whole scene at a seam rather than splitting a feeding pair.
      const first=scene[0][0]==='spike'?Math.sign(groups[firstGroup][0]):Math.sign(crawlers[firstBug].x-195)
      if(first===lastWall){
        for(let i=firstGroup;i<groups.length;i++)groups[i][0]*=-1
        for(let i=firstBug;i<crawlers.length;i++)crawlers[i].x=390-crawlers[i].x
      }
      const tail=scene[scene.length-1][0]
      lastWall=tail==='shot'?0:tail==='spike'?Math.sign(groups[groups.length-1][0]):Math.sign(crawlers[crawlers.length-1].x-195)
    }
    if(mixed){
      // Use gaps between encounters for optional catches and ink.
      for(let i=0;i<10;i++){
        const seam=i*100+100
        if(i%2===0)puddles.push((pick(2)?1:-1)*seam)
        flyers.push(seam-1)
        const m=i*100+20+pick(60)
        if(flyers.every(y=>Math.abs(y-m)>10))flyers.push(m)
      }
      flyers.sort((a,b)=>a-b)
      for(const group of groups)if(pick(3)===0)group[1]=2
    }
    return {groups,waves,guns,crawlers,puddles,flyers:flyers.map(m=>m*18)}
  }
  const packs=level===1?['six','six',...Array<string>(8).fill('five')]:
    ['shot','shot','shot',...Array<string>(7).fill('dive')]
  const ink=shuffle([0,1,2,3,4,5,6,7,8,9]).slice(0,level===1?5:4)
  for(const [index,pack] of shuffle(packs).entries()){
    const shift=pick(7)-3
    base=index*100+(index===0?shift+6:shift)
    side=pick(2)?1:-1
    if(level===1){
      const count=pack==='six'?6:5
      for(let i=0;i<count;i++)spike(13+i*(count===6?15:18),i===2?(count===6?2:2+pick(2)):1)
      if(ink.includes(index))puddles.push(side*(base+36))
    }else{
      const early=pick(2)===0
      wave(early?39:61,pack==='shot')
      const positions=early?[13,65,85]:[15,35,87]
      if(index%5===4)positions.splice(1,1)
      for(const m of positions)spike(m,m===65||m===35?2:1)
      for(const m of (early?[9,24,58,73,88]:[10,25,40,80,92]).slice(0,index%5===4?4:5))flyers.push(base+m)
      if(ink.includes(index))puddles.push(side*(base+(early?75:25)))
    }
  }
  flyers.sort((a,b)=>a-b)
  return {groups,waves,guns,crawlers,puddles,flyers:flyers.map(m=>m*18)}
}

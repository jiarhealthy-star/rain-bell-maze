'use strict';
// 只读地图数据，不加载游戏。按步数逐层扩展。按油量时把每次踩水拆成三条单位边。
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');

function load(file){
  const source=fs.readFileSync(file,'utf8').trim();
  const json=source.replace(/^window\.RAIN_ALLEYS\s*=\s*/,'').replace(/;$/,'');
  const data=JSON.parse(json);
  assert(Array.isArray(data)&&data.length===3,'需要三巷的地图数组');
  for(const [index,level] of data.entries()){
    const {rows,oil}=level,tag='第 '+(index+1)+' 巷';
    assert(Number.isInteger(oil)&&oil>=1&&oil<=99,tag+' 预算应为 1–99 的整数');
    assert(Array.isArray(rows)&&rows.length===11&&rows.every(r=>typeof r==='string'&&/^[#.SKLDEABH~]{15}$/.test(r)),
      tag+' 应有 11 行，每行 15 个合法地图符号');
    const cells=rows.join('');
    for(const ch of 'SKE')assert.equal(cells.split(ch).length-1,1,tag+' 应恰有一个 '+ch);
    const count=cells.split('L').length-1;
    assert(count>=1&&count<=3,tag+' 应有 1–3 簇灯火');
  }
  return data;
}
const deltas={U:[0,-1],R:[1,0],D:[0,1],L:[-1,0]};

// 默认不设预算。weighted 为假时以步数为先，为真时以耗油为先。
// 同一层的相同状态仅留次目标更优者。有限预算下，晚到但更省油的状态仍须展开。
function solve(rows,weighted=true,ban='',budget=Infinity){
  const cells=rows.join(''),w=rows[0].length;
  const targets=Array.from(cells.matchAll(/L/g),m=>m.index);
  const goal=(1<<targets.length)-1;
  const initial={pos:cells.indexOf('S'),key:false,lit:0,phase:0,delay:0,path:'',cost:0,events:''};
  const id=s=>[s.pos,+s.key,s.lit,s.phase,s.delay].join('.');
  const tie=s=>weighted?s.path.length:s.cost;
  const past=new Map();
  let frontier=new Map([[id(initial),initial]]);
  while(frontier.size){
    const answers=[...frontier.values()].filter(s=>cells[s.pos]==='E');
    if(answers.length)return answers.sort((a,b)=>tie(a)-tie(b))[0];
    const next=new Map();
    for(const [k,s] of frontier)past.set(k,s.cost);
    const push=s=>{
      const k=id(s);
      if(past.has(k)&&(weighted||budget===Infinity||past.get(k)<=s.cost))return;
      if(!next.has(k)||tie(s)<tie(next.get(k)))next.set(k,s);
    };
    for(const s of frontier.values()){
      if(s.delay){push({...s,delay:s.delay-1});continue}
      const x=s.pos%w,y=Math.floor(s.pos/w);
      for(const [direction,[dx,dy]] of Object.entries(deltas)){
        const tile=rows[y+dy]?.[x+dx];
        if(!tile||tile==='#'||ban.includes(tile))continue;
        if((tile==='D'&&!s.key)||(tile==='A'&&s.phase===1)||(tile==='B'&&s.phase===0))continue;
        if(tile==='E'&&(!s.key||s.lit!==goal))continue;
        const pos=s.pos+dx+dy*w,cost=tile==='~'?3:1;
        if(s.cost+cost>budget)continue;
        push({pos,key:s.key||tile==='K',lit:tile==='L'?s.lit|1<<targets.indexOf(pos):s.lit,
          phase:tile==='H'?1-s.phase:s.phase,delay:weighted?cost-1:0,
          path:s.path+direction,cost:s.cost+cost,events:s.events+('.S'.includes(tile)?'':tile)});
      }
    }
    frontier=next;
  }
  return null;
}

function analyze({rows,oil},ban=''){
  const geometric=solve(rows,false,ban),minimum=solve(rows,true,ban);
  const feasible=solve(rows,false,ban,oil);
  assert.equal(!!geometric,!!minimum,'不设预算时两种搜索的可达性应相同');
  assert.equal(!!feasible,!!minimum&&minimum.cost<=oil,'预算可行性与最低耗油不符');
  return {geometric,feasible,minimum};
}

const pair=r=>r?[r.path.length,r.cost]:null;
function regression(levels,results,show){
  const expected=[[31,37,35,35,37],[44,48,44,48,54],[64,70,68,68,74]];
  for(const [i,{geometric,feasible,minimum}] of results.entries()){
    assert.deepEqual([...pair(geometric),...pair(minimum),levels[i].oil],expected[i]);
    assert.deepEqual(pair(feasible),pair(geometric));
  }
  const [first,...others]=levels,base=first.rows;
  for(const level of others){
    for(const tile of 'HAB'){
      const r=analyze(level,tile);
      assert.equal(r.geometric,null);
      show(level.name+' | 禁行 '+tile+' | 不限油也不可达');
    }
  }
  const detour=analyze(first,'D');
  assert.equal(detour.minimum.cost,47);
  assert.equal(detour.feasible,null);
  show(first.name+' | 禁行 D | 最低耗油 47，超出预算 37 | '+detour.minimum.path);
  for(const [oil,want] of [[34,null],[35,[35,35]],[36,[35,35]],[37,[31,37]]]){
    const route=solve(base,false,'',oil);
    assert.deepEqual(pair(route),want);
    show(first.name+' | 预算 '+oil+' | '+(route?'预算内最短 '+describe(route,oil):'最低耗油 35，超预算'));
  }
  const dry=base.map((r,y)=>y===2||y===3?r.replaceAll('~','.'):r);
  const revised=analyze({rows:dry,oil:31});
  for(const route of Object.values(revised))assert.deepEqual(pair(route),[31,31]);
  assert.equal(solve(dry,false,'',30),null);
  show('第一巷前三格积水改干路 | 预算 31 | '+describe(revised.feasible,31));
  show('同一改图预算 30 无法通关。');
  // 第 9 行最右格与第 10 行最左格各开一处，两者不相邻。镜像复验向右越界。
  const edge=base.slice();
  edge[8]=edge[8].slice(0,-1)+'.';
  edge[9]='.'+edge[9].slice(1);
  for(const rows of [edge,edge.map(row=>[...row].reverse().join(''))]){
    const r=analyze({rows,oil:35});
    assert.deepEqual([pair(r.geometric),pair(r.feasible),pair(r.minimum)],[[31,37],[35,35],[35,35]]);
  }
  show('开放边缘与左右镜像 | 均不能跨行，理论最短 31 步耗 37，预算 35 下最短 35 步耗 35');
  // 两段水路都能绕行，预算只允许走直线穿过其中一段。三种目标互不相同。
  const sample=['....','S~~K~~LE','###....'];
  const rows=Array.from({length:11},(_,i)=>(sample[i]||'').padEnd(15,'#'));
  const r=analyze({rows,oil:13});
  assert.deepEqual([pair(r.geometric),pair(r.feasible),pair(r.minimum)],[[7,15],[9,13],[11,11]]);
  show('双水路反例 | 预算 13 | 理论最短 7 步耗 15，预算内最短 9 步耗 13，最低耗油 11 步耗 11');
  show('PASS 三目标复算、禁行反例、预算边界、恰好入亭、改图及开放边缘');
}

// 按提交者的实际指令独立走一趟。目标按数值核对，不与标准字符串比较。
// 这里按坐标和已拾取的格子集合结算，与上方搜索器的位掩码表示分开。
function verifyRoute(level,objective,route){
  assert(['short','oil'].includes(objective),'目标为 short 或 oil');
  const {rows,oil}=level;
  const full=rows.join(''),count=full.split('L').length-1;
  let y=rows.findIndex(r=>r.includes('S')),x=rows[y].indexOf('S'),key=false,phase='A',cost=0;
  const taken=new Set();
  const fail=(step,message)=>({ok:false,step,message});
  if(typeof route!=='string'||!route.length)return fail(0,'缺少路线');
  for(let i=0;i<route.length;i++){
    const d=route[i],step=i+1;
    if(!'UDLR'.includes(d))return fail(step,'方向必须为 U、D、L 或 R');
    if(rows[y][x]==='E')return fail(step,'入亭后还有多余动作');
    if(d==='U')y--;if(d==='D')y++;if(d==='L')x--;if(d==='R')x++;
    const tile=rows[y]?.[x];
    if(!tile||tile==='#')return fail(step,tile?'撞墙':'越界');
    if(tile==='D'&&!key)return fail(step,'铜门未开');
    if('AB'.includes(tile)&&phase!==tile)return fail(step,'潮门未开');
    if(tile==='E'&&(!key||taken.size!==count))return fail(step,'入亭缺少铜钥或灯火');
    cost+=tile==='~'?3:1;
    if(cost>oil||(cost===oil&&tile!=='E'))return fail(step,'亭外油尽');
    if(tile==='K')key=true;
    if(tile==='L')taken.add(y+','+x);
    if(tile==='H')phase=phase==='A'?'B':'A';
  }
  if(rows[y][x]!=='E')return fail(route.length,'未抵达归舟亭');
  const want=solve(rows,objective==='oil','',oil);
  assert(want,'合法路线与搜索可达性冲突');
  if(route.length!==want.path.length||cost!==want.cost)
    return fail(route.length,'已通关，'+route.length+' 步耗 '+cost+'，该目标最优为 '+want.path.length+' 步耗 '+want.cost);
  return {ok:true,steps:route.length,cost,left:oil-cost};
}

function checkExamples(levels,show){
  const lines=fs.readFileSync(path.join(root,'acceptance.md'),'utf8').split(/\r?\n/);
  const table=lines.filter(x=>/^\| (瓦灯里|回潮桥|月照阁)，/.test(x));
  assert.equal(table.length,5);
  for(const [i,goal,line] of [[0,'short',0],[0,'oil',1],[1,'short',2],[1,'oil',2],[2,'short',4],[2,'oil',3]]){
    const row=table[line].split('|').map(x=>x.trim());
    const route=row[2].replaceAll(String.fromCharCode(96),'');
    const result=verifyRoute(levels[i],goal,route);
    assert.deepEqual(result,{ok:true,steps:+row[3],cost:+row[4],left:+row[5]},row[1]);
  }
  const other='DDDDRRRRUULLUUUULLUURRRRDDDDRRRRRRUULLUURRRR';
  assert.deepEqual(verifyRoute(levels[1],'short',other),{ok:true,steps:44,cost:48,left:6});
  const cheap=solve(levels[0].rows,true).path,quick=solve(levels[0].rows,false).path;
  assert.match(verifyRoute(levels[0],'short',cheap).message,/已通关/);
  assert.match(verifyRoute(levels[0],'oil',quick).message,/已通关/);
  assert.equal(verifyRoute({...levels[0],oil:35},'short',cheap).ok,true);
  assert.deepEqual(verifyRoute({...levels[0],oil:35},'short',quick),{ok:false,step:29,message:'亭外油尽'});
  for(const bad of ['U','X','RRRRDDR','R',cheap+'D'])assert.equal(verifyRoute(levels[0],'oil',bad).ok,false);
  show('PASS 操作单 E 的 5 条路线、6 个目标与剩余量逐步核准，等价走法可接受。错误目标、撞墙、闭门、油尽、提前停止及入亭后多走均拒绝');
}

function describe(r,oil){
  const balance=oil-r.cost;
  return r.path.length+' 步 / '+r.cost+' 油 / '+(balance<0?'超预算 '+(-balance):'余 '+balance)+' | '+r.path;
}
function main(levels,analyzeOnly,record){
  const log=[];
  const show=s=>{console.log(s);log.push(s)};
  show('独立 BFS | U 上 R 右 D 下 L 左 | 每个字母对应一次有效移动');
  show('两种最短均先比步数再比耗油。最低耗油先比耗油再比步数。理论最短和最低耗油不设预算。');
  const results=levels.map(level=>{
    const r=analyze(level);
    show(level.name+' | 预算 '+level.oil+' | 灯火 '+(level.rows.join('').split('L').length-1));
    for(const [label,route] of [['理论最短',r.geometric],['预算内最短',r.feasible],['最低耗油',r.minimum]]){
      show(label+' '+(route?describe(route,level.oil):r.minimum?'超预算，最低需 '+r.minimum.cost+' 油':'不可达，不限油也无解'));
    }
    return r;
  });
  if(analyzeOnly)return;
  regression(levels,results,show);
  checkExamples(levels,show);
  if(record)fs.writeFileSync(path.join(root,'evidence','bfs-results.txt'),log.join('\n')+'\n');
}

const args=require.main===module?process.argv.slice(2):[];
const analyzeOnly=args[0]==='--analyze',checking=args[0]==='--verify';
const useDefault=!args.length||(args.length===1&&args[0]==='--record');
if(!useDefault&&!(analyzeOnly&&args.length<=2&&!(args[1]||'').startsWith('--'))&&
   !(checking&&[4,5].includes(args.length)&&/^[123]$/.test(args[1])&&['short','oil'].includes(args[2]))){
  throw Error('用法 node tests/bfs.cjs [--record | --analyze [地图文件] | --verify 巷序 short或oil 方向串 [地图文件]]');
}
const input=analyzeOnly?args[1]:checking?args[4]:null;
const levels=load(input?path.resolve(input):path.join(root,'input','alleys.js'));
module.exports={levels,solve,root,analyze,verifyRoute};
if(require.main===module){
  if(checking){
    const level=levels[Number(args[1])-1],verdict=verifyRoute(level,args[2],args[3]);
    if(verdict.ok)console.log('PASS '+level.name+' '+args[2]+' | '+verdict.steps+' 步 / '+verdict.cost+' 油 / 余 '+verdict.left);
    else{console.log('FAIL 第 '+verdict.step+' 步 | '+verdict.message);process.exitCode=1}
  }else main(levels,analyzeOnly,args[0]==='--record');
}

'use strict';
/* 分层广度优先搜索。每条边一层，按油量查最优时把水洼改成三条单位边。
   此文件只读取题面输入，不加载页面代码。 */
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'input','alleys.js'),'utf8');
const levels=JSON.parse(source.match(/^\s*window\.RAIN_ALLEYS\s*=\s*([\s\S]+);\s*$/)[1]);
const deltas={U:[0,-1],R:[1,0],D:[0,1],L:[-1,0]};
function solve(rows,weighted=true,ban=''){
  const cells=rows.join(''),w=rows[0].length;
  const targets=Array.from(cells.matchAll(/L/g),m=>m.index);
  const goal=(1<<targets.length)-1;
  const initial={pos:cells.indexOf('S'),key:false,lit:0,phase:0,delay:0,path:'',cost:0,events:''};
  const id=s=>[s.pos,+s.key,s.lit,s.phase,s.delay].join('.');
  const tie=s=>weighted?s.path.length:s.cost;
  const visited=new Set();
  let frontier=new Map([[id(initial),initial]]);
  while(frontier.size){
    const answers=[...frontier.values()].filter(s=>cells[s.pos]==='E');
    if(answers.length)return answers.sort((a,b)=>tie(a)-tie(b))[0];
    const next=new Map();
    for(const k of frontier.keys()) visited.add(k);
    const push=s=>{
      const k=id(s);
      if(!visited.has(k)&&(!next.has(k)||tie(s)<tie(next.get(k))))next.set(k,s);
    };
    for(const s of frontier.values()){
      if(s.delay){push({...s,delay:s.delay-1});continue}
      for(const [direction,[dx,dy]] of Object.entries(deltas)){
        const pos=s.pos+dx+dy*w, tile=cells[pos];
        if(tile==='#'||!tile||ban.includes(tile))continue;
        if((tile==='D'&&!s.key)||(tile==='A'&&s.phase===1)||(tile==='B'&&s.phase===0))continue;
        if(tile==='E'&&(!s.key||s.lit!==goal))continue;
        const cost=tile==='~'?3:1;
        push({pos,key:s.key||tile==='K',lit:tile==='L'?s.lit|1<<targets.indexOf(pos):s.lit,
          phase:tile==='H'?1-s.phase:s.phase,delay:weighted?cost-1:0,
          path:s.path+direction,cost:s.cost+cost,events:s.events+('.S'.includes(tile)?'':tile)});
      }
    }
    frontier=next;
  }
  return null;
}
module.exports={levels,solve,root};
if(require.main===module){
  const log=[];
  const show=s=>{console.log(s);log.push(s)};
  const exploreOnly=process.argv.includes('--analyze');
  const expected=[[31,37,35,35,37],[44,48,44,48,54],[64,70,68,68,74]];
  show('独立 BFS | U 上 R 右 D 下 L 左 | 路径中每个字母对应一次移动');
  show('最短步数相同时取耗油较低者，最低油耗相同时取步数较少者。');
  for(const [index,level] of levels.entries()){
    const rows=level.rows,symbols=rows.join('');
    assert(rows.length===11&&rows.every(r=>r.length===15&&r[0]==='#'&&r.at(-1)==='#'));
    assert(rows[0]==='#'.repeat(15)&&rows.at(-1)==='#'.repeat(15));
    assert(!/[^#.SKLDEABH~]/.test(symbols));
    for(const c of 'SKE')assert.equal([...symbols].filter(x=>x===c).length,1);
    const fast=solve(rows,false),cheap=solve(rows,true);
    show(level.name+' | 预算 '+level.oil+' | 灯火 '+[...symbols].filter(x=>x==='L').length);
    for(const [description,route] of [['最短',fast],['最省',cheap]]){
      if(route)show(description+' '+route.path.length+' 步 / '+route.cost+' 油 / '+(route.cost>level.oil?'超预算':'余 '+(level.oil-route.cost))+' | '+route.path);
      else show(description+' 无可达路径');
    }
    if(exploreOnly)continue;
    assert.deepEqual([fast.path.length,fast.cost,cheap.path.length,cheap.cost,level.oil],expected[index]);
    assert(cheap.cost<=level.oil);
    if(index>0){
      for(const blocked of ['H','A','B'])assert.equal(solve(rows,true,blocked),null);
      show('分别禁行 H、A、B，三次均无解。');
    }
  }
  if(!exploreOnly){
    const base=levels[0].rows;
    const alternative=solve(base,true,'D');
    assert.equal(alternative.cost,47);
    assert.equal(solve(base).cost,35);
    show('第一巷禁行铜门后最低耗油 47，超过 37。原地图预算降为 34 时低于理论最小耗油 35。');
    const changed=base.map((r,y)=>y===2||y===3?r.replaceAll('~','.'):r);
    const route=solve(changed);
    assert.deepEqual([route.path.length,route.cost],[31,31]);
    assert.equal(route.path,solve(base,false).path);
    show('第一巷前三格水洼改干路且预算改 31，最省 31 步耗 31，原省油路线 35 步超额。');
    show('PASS 三图最短和最省、六次禁行、铜门绕路、低预算与变更输入');
    if(process.argv.includes('--record'))fs.writeFileSync(path.join(root,'evidence','bfs-results.txt'),log.join('\n')+'\n');
  }
}

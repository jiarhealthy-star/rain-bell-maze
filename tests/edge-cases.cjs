'use strict';
// 增补核对，先只拷贝入口、资源与完整输入目录共七个文件。原始交付目录不被改写。
// 触控由浏览器仿真。改图使用副本真实写盘，结束后丢弃该副本。
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const files=['index.html','assets/ink.js','assets/play.js','assets/rain.css','input/alleys.js','input/field-guide.md','input/seal.svg'];
const root=path.resolve(__dirname,'..');
const events=[];
function log(s){events.push(s);console.log(s)}
function verifyRules(root,log){
  const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
  const {initialState,attempt}=require(path.join(root,'assets/play.js'));
  const src=fs.readFileSync(path.join(root,'input/alleys.js'),'utf8');
  const levels=JSON.parse(src.slice(src.indexOf('=')+1).replace(/;\s*$/,''));
  assert.equal(levels.length,3);
  const directions=[['U',0,-1],['R',1,0],['D',0,1],['L',-1,0]];
  // 独立建图。用格号、累计耗油、物件格集合和响铃奇偶去重，保留首条路径用于报错。
  // 只从规则推导后继，绝不按游戏返回值裁掉分支。终局也入队核验四向拒走。
  function scan({name,rows,oil}){
    const cells=rows.join(''),w=rows[0].length,k=cells.indexOf('K'),total=cells.split('L').length-1;
    const states=new Map(),stats={active:0,terminal:0,blocked:0,moved:0,win:0,last:0,shortWater:0};
    function add(pos,spent,items,odd,route){
      const id=[pos,spent,+odd,...items.slice().sort((a,b)=>a-b)].join('/');
      const taken=items.filter(i=>i!==k);
      const value={x:pos%w,y:Math.floor(pos/w),oil:oil-spent,key:items.includes(k),
        taken:Object.freeze(taken),total,lights:taken.length,phase:odd?'B':'A',
        face:route.lastIndexOf('L')>route.lastIndexOf('R')?-1:1,ended:spent===oil||cells[pos]==='E'};
      if(route)value.heading=route.at(-1);
      if(!states.has(id))states.set(id,{pos,spent,items,odd,route,value:Object.freeze(value)});
      return value;
    }
    Object.freeze(rows);
    const start=add(cells.indexOf('S'),0,[],false,'');
    assert.deepEqual(initialState({name,rows,oil}),start,name);
    for(const {pos,spent,items,odd,route,value} of states.values()){
      stats[value.ended?'terminal':'active']++;
      const closed='#'+(odd?'A':'B')+(items.includes(k)?'':'D')+(items.length===total+1?'':'E');
      for(const [dir,dx,dy] of directions){
        const trace=name+' '+route+' → '+dir,actual=attempt(rows,value,dir);
        if(value.ended){assert.equal(actual,null,trace);continue}
        const to=pos+dy*w+dx,tile=rows[Math.floor(pos/w)+dy]?.[pos%w+dx]??'#';
        if(closed.includes(tile)){
          stats.blocked++;
          assert.deepEqual(Object.keys(actual),['reason'],trace);
          const reason=actual.reason;
          assert.match(reason,{'#':/墙|边界/,D:/铜钥/,A:/青门/,B:/紫门/,E:/铜钥|灯火/}[tile],trace);
          if(tile==='E'){
            assert.equal(reason.includes('铜钥'),!value.key,trace);
            const missing=total-value.lights;
            if(missing)assert(reason.includes(missing+' 簇灯火'),trace);
          }
          continue;
        }
        stats.moved++;
        const bag='KL'.includes(tile)&&!items.includes(to)?[...items,to]:items;
        const cost=spent+(tile==='~'?3:1),won=tile==='E';
        const next=add(to,Math.min(oil,cost),bag,odd!==(tile==='H'),route+dir);
        assert.deepEqual(actual,{next,tile,dx,dy,won},trace);
        if(cost>oil)stats.shortWater++;
        if(won){stats.win++;if(cost===oil)stats.last++}
      }
    }
    assert.equal(stats.blocked+stats.moved,4*stats.active);
    return stats;
  }
  const summary=s=>'进行中局面 '+s.active+'，四向比对 '+(4*s.active)+'（移动 '+s.moved+'，受阻 '+s.blocked+
    '），终局 '+s.terminal+'，终局拒走 '+(4*s.terminal)+'，入亭 '+s.win+'（恰好耗尽 '+s.last+'），油不足踩水 '+s.shortWater;
  let original=0;
  for(const level of levels){
    const s=scan(level);
    original+=4*(s.active+s.terminal);
    assert(s.last>0&&s.shortWater>0&&s.win>s.last);
    const mirror=level.rows.map(row=>[...row].reverse().join(''));
    assert.deepEqual(scan({...level,name:level.name+'镜像',rows:mirror}),s);
    log('PASS '+level.name+' | '+summary(s)+'。左右镜像另测，统计一致');
  }
  const [first,...others]=levels;
  const wall=(level,tile)=>level.rows.map(row=>row.replaceAll(tile,'#'));
  const dry=first.rows.map((row,y)=>y===2||y===3?row.replaceAll('~','.'):row);
  const variants=[['三水改干',dry,31,true],['降预算',first.rows,34,false],
    ['封铜门',wall(first,'D'),37,false],['封铜门',wall(first,'D'),47,true]];
  for(const level of others)for(const tile of 'HAB')variants.push([level.name+'封'+tile,wall(level,tile),level.oil,false]);
  let checked=0;
  for(const [name,rows,oil,pass] of variants){
    const s=scan({name,rows,oil});
    assert.equal(s.win>0,pass,name);
    assert.equal(s.last,s.win,name);
    checked+=4*(s.active+s.terminal);
  }
  log('PASS '+variants.length+' 组变图或改预算，含终局共比对 '+checked+' 次。三水改干 31、封铜门 47 均恰好入亭，原图 34、封铜门 37 及后两巷分别封 H/A/B 均无法入亭');
  log('PASS 逐状态比对四个方向，含终局共 '+(2*original+checked)+' 次（原图 '+original+'，镜像 '+original+'，变体 '+checked+'）。按位置、油量、钥匙、灯火集合、门色去重，计数为动作数，非路径数');
}

async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alley-qa-'));
  const errors=[],net=[];
  const url=pathToFileURL(path.join(dir,'index.html')).href;
  let browser;
  try{
    for(const name of files){
      const to=path.join(dir,name);
      fs.mkdirSync(path.dirname(to),{recursive:true});
      fs.copyFileSync(path.join(root,name),to);
    }
    // 运行副本保留整个输入子目录，其中 field-guide.md 不由页面直接加载。
    const map=path.join(dir,'input','alleys.js'),initial=fs.readFileSync(map,'utf8');
    browser=await chromium.launch({channel:'msedge',headless:true,chromiumSandbox:true,args:['--disable-background-networking','--disable-component-update','--no-first-run']});
    log('UTC '+new Date().toISOString());
    log('Node '+process.version+' | Playwright '+require('playwright/package.json').version+' | Edge '+browser.version());
    verifyRules(root,log);
    const open=async(blocked=false)=>{
      const p=await browser.newPage({offline:true,viewport:{width:1440,height:900},deviceScaleFactor:1,locale:'zh-CN',reducedMotion:'no-preference'});
      p.setDefaultTimeout(5000);
      p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      p.on('request',r=>{if(!r.url().startsWith('file:'))net.push(r.url())});
      if(blocked)await p.addInitScript(()=>Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('Disabled','SecurityError')}}));
      await p.goto(url);await p.locator('#player use').waitFor();
      return p;
    };
    const p=await open();
    async function walk(page,seq){
      for(const key of seq)await page.keyboard.press(({U:'ArrowUp',R:'ArrowRight',D:'ArrowDown',L:'ArrowLeft'})[key]);
    }
    const read=(page)=>page.evaluate(()=>['count','oil','key-status','lit','phase'].map(k=>document.getElementById(k).textContent));
    const txt=(s)=>p.locator(s).innerText();
    const fast='DDRRDDLLDDDDUUUURRUURRRRUURRRRR',cheap='RRRRDDLLDDLLDDDDUUUURRUURRRRUURRRRR';
    const gate=()=>p.locator('#actors use[href="#gate-D-open"]').count();
    const spot=async(page)=>page.evaluate(()=>document.getElementById('player').getAttribute('transform'));
    const locked=await spot(p);
    assert.deepEqual(await read(p),['0','37','未取得','0 / 2','青门开']);
    assert.equal(await p.locator('[data-dir=D][data-water]').count(),1);
    await walk(p,'DDRR');
    const pos=await spot(p);
    assert.deepEqual((await read(p)).slice(0,3),['4','27','已取得']);assert.equal(await gate(),1);
    await p.keyboard.press('z');assert.equal(await gate(),0);
    assert.deepEqual((await read(p)).slice(0,3),['3','28','未取得']);
    await p.keyboard.press('r');assert.equal(await spot(p),locked);
    await walk(p,'RRRRDDLL');
    assert.deepEqual((await read(p)).slice(0,3),['8','29','已取得']);assert.equal(await gate(),1);
    assert.equal(await spot(p),pos);
    await p.keyboard.press('z');assert.equal(await gate(),0);
    assert.deepEqual((await read(p)).slice(0,3),['7','30','未取得']);
    log('PASS 运行副本离线打开。DDRR 与 RRRRDDLL 到达同一铜钥，分别余 27、29，撤回后余 28、30，门均复锁');
    await p.keyboard.press('r');
    const ctx=await p.evaluate(()=>document.querySelectorAll('audio,video').length);
    assert.equal(ctx,0);
    await p.locator('[data-level="1"]').focus();await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.level),'1');
    await p.locator('#guide').focus();await p.keyboard.press('Enter');
    await p.keyboard.press('s');await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'guide');
    assert.equal(await txt('#count'),'0');
    await p.locator('[data-level="0"]').click();
    await p.keyboard.down('ArrowRight');await p.keyboard.down('ArrowRight');await p.keyboard.up('ArrowRight');
    assert.equal(await txt('#count'),'1');
    await p.keyboard.press('z');assert.equal(await spot(p),locked);
    assert.equal(await p.locator('#player').evaluate(e=>e.getAnimations().length),0);
    await p.locator('#motion').click();
    assert.equal(await p.getAttribute('#motion','aria-pressed'),'false');
    log('PASS 选巷后保留焦点。玩法层阻止误走，Esc 退回原按钮。按住方向不连走，立刻撤回无残余位移');
    // 手动关景时保留动作。按下与读取动画同帧完成，不依赖机器快慢。
    const cadence=async rain=>p.evaluate((rain)=>{
      const actor=document.getElementById('player');
      const key=document.getElementById('motion');
      if(key.getAttribute('aria-pressed')!==String(rain))key.click();
      document.querySelector('.restart').click();
      document.querySelector('[data-dir="R"]').click();
      const parts=[actor,...actor.querySelectorAll('.runner,.boot-a,.boot-b,.scarf,.hand-lamp,.shoe-shadow')];
      const frames=parts.map(el=>el.getAnimations().filter(a=>Number.isFinite(a.effect.getTiming().iterations)).map(a=>{
        return [a.effect.getTiming().duration,a.effect.getKeyframes().map(f=>f.transform)];
      }));
      const loops=document.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity&&a.playState==='running').length;
      const travel=actor.getAnimations()[0];
      key.click();
      const same=travel&&actor.getAnimations()[0]===travel;
      const value=[document.querySelector('#oil').textContent,document.querySelector('#count').textContent];
      document.querySelector('.undo').click();
      return {frames,loops,same,value};
    },rain);
    const on=await cadence(true),off=await cadence(false);
    assert.equal(on.frames.length,7);
    assert(on.frames.every(k=>k.length===1&&k[0][0]>0&&new Set(k[0][1]).size>=3));
    assert.deepEqual(on.frames,off.frames);assert(on.same&&off.same);
    assert(on.loops>0);assert.equal(off.loops,0);
    assert.deepEqual(on.value,['36','1']);assert.deepEqual(on.value,off.value);
    assert.equal(await spot(p),locked);
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForFunction(()=>document.querySelector('#motion').getAttribute('aria-pressed')==='false');
    assert.equal(await p.evaluate(()=>{
      document.querySelector('[data-dir=R]').click();
      return document.querySelector('#player').getAnimations({subtree:true}).length;
    }),0);
    assert.deepEqual((await read(p)).slice(0,2),['1','36']);
    await p.keyboard.press('z');
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.waitForFunction(()=>document.querySelector('#motion').getAttribute('aria-pressed')==='true');
    await p.locator('#motion').click();
    log('PASS 环境开关两态的位移、起落、双脚、披巾、提灯和地影共 7 组关键帧相同。关景时循环为 0，途中切换不打断迈步，系统减少动态效果时直接到位');
    // 在同一个浏览器任务内记录行动与撤销，慢设备也不依赖截屏时机。
    await walk(p,fast.slice(0,-1));
    assert.equal(await txt('#hint-text'),'最后一滴，正好入亭。');
    const landing=await p.evaluate(()=>{
      const q=sel=>document.querySelector(sel),node=q('#player'),dialog=q('dialog');
      q('[data-dir=R]').click();
      const stride=node.getAnimations()[0];
      const intro=dialog.getAnimations().find(a=>a.animationName==='journey-in');
      const lit=document.querySelectorAll('#movement use[href="#lamp"]').length;
      const pos=node.getAttribute('transform');
      const win=[q('#result-left').textContent,dialog.open,q('#best').textContent];
      if(!stride||!intro)throw Error('进亭缺少迈步或结算动画');
      const stepMs=stride.effect.getTiming().duration;
      const frames=intro.effect.getKeyframes();
      const revealMs=Math.max(...frames.filter(f=>Number(f.opacity)===0).map(f=>f.computedOffset))*intro.effect.getTiming().duration;
      q('dialog [data-action="undo"]').click();
      return {stepMs,revealMs,win,lit,closed:!dialog.open,back:node.getAttribute('transform')!==pos,
        effects:q('#echoes').childElementCount+q('#movement').childElementCount};
    });
    assert.deepEqual(landing.win,['0',true,'最省 37 油 · 31 步']);
    assert(landing.stepMs>0&&landing.revealMs>=landing.stepMs);
    assert.equal(landing.lit,2);
    assert(landing.closed&&landing.back&&!landing.effects);
    assert.deepEqual((await read(p)).slice(0,2),['30','1']);
    await walk(p,'R');await p.keyboard.press('r');
    // 在下一次展示窗口过后重新查看，不能冒出上一次的弹窗。
    await p.waitForTimeout(650);
    assert.equal(await p.locator('dialog[open]').count(),0);
    assert.deepEqual((await read(p)).slice(0,2),['0','37']);
    log('PASS 最后一步 '+landing.stepMs+' ms，双灯亮起，结算淡入起点 '+Math.round(landing.revealMs)+' ms。即时记分、动画中撤销、重来无旧弹窗');
    const interaction=await p.evaluate(()=>{
      const q=sel=>document.querySelector(sel);
      const action=dir=>q('[data-dir="'+dir+'"]').click();
      const touch=()=>q('#echoes').getAnimations({subtree:true}).length;
      q('#motion').click();
      action('D');
      const puddle=touch();
      action('D');action('R');action('R');
      const key=touch();
      q('.undo').click();
      const afterKey=touch();
      q('[data-level="1"]').click();
      for(const d of 'DDDDRRRRUU')action(d);
      const bell=touch(),phase=q('#phase').textContent;
      q('.undo').click();
      const afterBell=touch(),restored=q('#phase').textContent;
      q('[data-level="0"]').click();
      q('#motion').click();
      return {puddle,key,bell,afterKey,afterBell,phase,restored};
    });
    assert(interaction.puddle>=2&&interaction.key>0&&interaction.bell>=3);
    assert.equal(interaction.afterKey+interaction.afterBell,0);
    assert.equal(interaction.phase,'紫门开');assert.equal(interaction.restored,'青门开');
    log('PASS 水洼波纹、铜门开扇、踏铃换门均触发，连续移动及撤销清除临时图层，门态同步复原');
    // 重走后保留同一条纪录。
    await walk(p,fast);assert.match(await txt('#best'),/37 油/);
    const change=(edit)=>{
      const a=JSON.parse(initial.split('=')[1].trim().slice(0,-1));edit(a[0]);
      fs.writeFileSync(map,'window.RAIN_ALLEYS = '+JSON.stringify(a)+';\n');
    };
    const reload=async()=>{await p.reload();await p.locator('#player use').waitFor()};
    // 地形和预算相同的全新巷号不能沿用旧纪录。只改说明则仍是原图。
    change(a=>a.clue='沿石路去找钥匙。');await reload();
    assert.equal(await txt('#hint-text'),'沿石路去找钥匙。');assert.match(await txt('#best'),/37 油/);
    change(a=>a.id+='-revised');await reload();
    assert.equal(await txt('#best'),'尚未通关');
    fs.writeFileSync(map,initial);await reload();assert.equal(await txt('#best'),'尚未通关');
    await walk(p,fast);assert.match(await txt('#best'),/37 油/);
    log('PASS 只改提示保留纪录，只改关卡编号则旧纪录失效，改回原编号也不复活');
    change(a=>a.oil=38);await reload();
    assert.equal(await txt('#oil'),'38');assert.equal(await txt('#best'),'尚未通关');
    fs.writeFileSync(map,initial);await reload();assert.equal(await txt('#best'),'尚未通关');
    await walk(p,fast);assert.match(await txt('#best'),/37 油/);
    change(a=>a.rows[2]=a.rows[2].replace('~','.'));await reload();
    assert.equal(await txt('#oil'),'37');assert.equal(await txt('#best'),'尚未通关');
    assert.equal(await p.locator('[data-dir=D][data-water]').count(),0);
    await walk(p,'D');assert.equal(await txt('#oil'),'36');
    log('PASS 实体副本只改预算 37→38、恢复原量、另只改单格地形，均不沿用失效纪录。水洼变干后提示消失，首步余 36');
    change(a=>{a.rows[2]=a.rows[2].replaceAll('~','.');a.rows[3]=a.rows[3].replaceAll('~','.');a.oil=31});await reload();
    await walk(p,cheap);assert.equal(await txt('#dialog-title'),'灯油耗尽');
    assert.deepEqual((await read(p)).slice(0,2),['31','0']);
    await p.keyboard.press('r');await walk(p,fast);
    assert.equal(await txt('#dialog-title'),'灯火归舟');assert.equal(await txt('#result-used'),'31');
    log('PASS 三格改干路并设置 31 点预算，原 35 步路线失败，31 步路线最后一点入亭获胜');
    // 输入变化只写入测试副本。保持原图预算 35 时，31 步的几何近路会在第 29 步油尽。
    change(a=>{a.oil=35});await reload();
    await walk(p,fast);assert.equal(await txt('#dialog-title'),'灯油耗尽');
    assert.deepEqual((await read(p)).slice(0,2),['29','0']);
    await p.keyboard.press('r');await walk(p,cheap);
    assert.equal(await txt('#dialog-title'),'灯火归舟');
    assert.deepEqual((await read(p)).slice(0,2),['35','0']);
    log('PASS 第一巷只改预算 35，原 31 步路线走到第 29 步失败，35 步耗 35 取胜');
    for(const id of ['__proto__','constructor']){
      change(a=>{a.id=id;a.name='石桥湾';a.clue='只走石板。'});await reload();
      assert.equal(await txt('#title'),'石桥湾');assert.equal(await txt('#hint-text'),'只走石板。');
      assert.equal(await txt('#best'),'尚未通关');await walk(p,cheap);await reload();
      assert.match(await txt('#best'),/35 油/);
    }
    // 开第 9 行右端和第 10 行左端。线性数组相邻的两个位置在地图上不相邻。
    for(const mirrored of [false,true]){
      change(a=>{
        a.rows[8]=a.rows[8].slice(0,-1)+'.';a.rows[9]='.'+a.rows[9].slice(1);
        if(mirrored)a.rows=a.rows.map(r=>[...r].reverse().join(''));
      });await reload();
      const path='DDRRDDLLDDDDL';
      await walk(p,mirrored?path.replace(/[LR]/g,d=>d==='L'?'R':'L'):path);
      assert.deepEqual((await read(p)).slice(0,4),['13','18','已取得','1 / 2']);
      const edge=await spot(p);
      await walk(p,mirrored?'R':'L');assert.equal(await spot(p),edge);
      assert.deepEqual((await read(p)).slice(0,2),['13','18']);assert.match(await txt('#hint-text'),/边界/);
      await p.keyboard.press('z');assert.deepEqual((await read(p)).slice(0,2),['12','19']);
    }
    change(a=>{a.rows[1]=a.rows[1].replace('S....','S.D..')});await reload();
    assert.equal(await p.locator('#actors use[href="#gate-D-closed"]').count(),2);
    await walk(p,'DDRR');assert.equal(await gate(),2);await p.keyboard.press('z');assert.equal(await gate(),0);
    log('PASS 实改巷名与提示，特殊巷号下纪录保存与刷新，左右开边越界均不跨行。新增第 2 扇铜门，取钥同开，撤回同锁');
    fs.writeFileSync(map,initial);
    // 直接检查游戏生成的 CSS 过渡，固定在起程后 30% 和 70% 再点另一巷。
    // 不按系统时钟猜测截图时机，逐一核对金签、题字、命中区、可用地图。
    const live=await open();
    const checkSwitch=async(axis,fraction,to,retarget)=>{
      const result=await live.evaluate(({fraction,to,retarget,axis})=>{
        const q=s=>document.querySelector(s),r=n=>n.getBoundingClientRect();
        const tabs=[...document.querySelectorAll('#levels button')],brass=q('#levels .plate');
        const animations=()=>brass.getAnimations({subtree:true}).filter(a=>a.transitionProperty==='transform');
        const error=(a,b)=>Math.max(...['left','top','width','height'].map(k=>Math.abs(a[k]-b[k])));
        const coord=n=>r(n)[axis==='x'?'left':'top'];
        const finish=()=>{for(const a of animations())a.finish();void r(brass)};
        finish();
        const before=tabs.map(r),origin=coord(brass);
        tabs[to].click();
        const tracks=animations(),dest=coord(tabs[to]);
        if(tracks.length!==2)return {tracks:tracks.length};
        for(const a of tracks){a.pause();a.currentTime=fraction*a.effect.getTiming().duration}
        const mid=coord(brass),mirror=Math.max(...tabs.map((t,i)=>error(r(t.querySelector('.alley-name')),r(q('.imprint').children[i].querySelector('.alley-name')))));
        const stable=Math.max(...tabs.map((n,i)=>error(before[i],r(n))));
        const hit=tabs.every(n=>{const b=r(n);return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')===n});
        tabs[retarget].click();
        const jump=Math.abs(coord(brass)-mid),track2=animations().length;
        const game=[q('#title').textContent,q('#count').textContent,q('#oil').textContent,Number(q('#streets canvas').dataset.map),Number(q('#village canvas.lit').dataset.bank)];
        finish();
        const landing=error(r(brass),r(tabs[retarget]));
        return {tracks:tracks.length,track2,axis:q('#levels').dataset.axis,mid,origin,dest,jump,landing,mirror,hit,stable,game};
      },{axis,fraction,to,retarget});
      const reason=JSON.stringify(result);
      assert.equal(result.tracks,2,reason);assert.equal(result.track2,2,reason);
      assert.equal(result.axis,axis,reason);assert(result.hit&&result.stable<.5,reason);
      assert(result.mid>Math.min(result.dest,result.origin)&&result.mid<Math.max(result.dest,result.origin),reason);
      assert(result.jump<1&&result.mirror<1&&result.landing<1,reason);
      assert.deepEqual(result.game,[['瓦灯里','回潮桥','月照阁'][retarget],'0',String([37,54,74][retarget]),retarget,retarget]);
    };
    for(const [width,height,axis] of [[1440,900,'y'],[390,844,'x'],[844,390,'x']]){
      await live.setViewportSize({width,height});
      await live.waitForFunction(axis=>document.querySelector('#levels').dataset.axis===axis,axis);
      await live.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      await checkSwitch(axis,.3,2,1);
      await checkSwitch(axis,.7,2,0);
    }
    log('PASS 桌面、竖屏与横屏三种布局各在切关 30% 和 70% 时改选。三个按钮不移位，金签承接、题字套合、落位误差均小于 1 CSS 像素，地图与油量同步');
    await live.setViewportSize({width:390,height:844});
    await live.emulateMedia({reducedMotion:'reduce'});
    await live.locator('[data-level="1"]').click();
    assert.equal(await live.locator('#levels .plate').evaluate(e=>e.getAnimations({subtree:true}).length),0);
    await live.locator('[data-level="0"]').click();
    await walk(live,'DDRR');
    const beforeBook=await read(live),place=await spot(live);
    assert.equal(await live.locator('.finder.show').count(),0);
    const clue=await live.locator('#hint-text').innerText();
    await live.locator('[data-level="0"]').click();
    assert.match(await live.locator('#hint-text').innerText(),/第 4 行、第 4 列/);
    await live.locator('[data-level="0"]').click();
    await live.waitForFunction(v=>document.getElementById('hint-text').textContent===v,clue);
    assert.deepEqual(await read(live),beforeBook);
    await live.locator('#journal').click();
    assert.equal(await live.locator('#dialog-title').innerText(),'三巷灯册');
    const leaf=async()=>live.locator('dialog [aria-pressed="true"]').getAttribute('data-page');
    assert.equal(await leaf(),'0');
    await live.keyboard.press('ArrowLeft');assert.equal(await leaf(),'2');
    await live.keyboard.press('ArrowRight');assert.equal(await leaf(),'0');
    await live.locator('[data-page="1"]').click();assert.equal(await leaf(),'1');
    assert.equal(await live.evaluate(()=>document.activeElement.dataset.page),'1');
    assert.equal(await live.locator('#dialog .inked').count(),0);
    for(const key of ['z','r','w','ArrowDown'])await live.keyboard.press(key);
    await live.keyboard.press('Escape');
    assert.equal(await live.evaluate(()=>document.activeElement.id),'journal');
    assert.deepEqual(await read(live),beforeBook);assert.equal(await spot(live),place);
    await live.keyboard.press('z');assert.deepEqual((await read(live)).slice(0,3),['3','28','未取得']);
    log('PASS 减少动态效果时金签直接落位。重复选当前巷显示坐标并恢复原提示且不重开，灯册支持左右循环、阻止误走，合上后原步数、油量、持钥、位置与撤销栈有效');
    await live.keyboard.press('r');await walk(live,fast);
    const original=await live.locator('dialog').innerText();
    await live.locator('.read-seal').click();
    assert.equal(await live.locator('dialog .paper-seal.inked').count(),1);
    assert.match(await live.locator('dialog .leaf-stat').innerText(),/31 步.*耗油 37.*剩余 0/);
    await live.locator('[data-page="2"]').click();
    assert.equal(await live.locator('dialog .paper-seal.inked').count(),0);
    await live.keyboard.press('Escape');
    assert.equal(await live.locator('dialog').innerText(),original);
    assert.equal(await live.evaluate(()=>document.activeElement.matches('.read-seal')),true);
    await live.locator('.read-seal').click();
    await live.locator('dialog button.primary').click();
    assert.equal(await live.locator('dialog').innerText(),original);
    await live.locator('dialog [data-action="undo"]').click();
    assert.deepEqual((await read(live)).slice(0,2),['30','1']);
    assert.equal(await live.locator('#seal-count').innerText(),'1 / 3');
    await live.reload();
    await live.locator('#journal').click();
    assert.equal(await live.locator('dialog .paper-seal.inked').count(),1);
    await live.close();
    log('PASS 从结算进灯册查看最佳纪录，用 Esc 和返回按钮还原同一份结算并可撤一步。刷新仍有首枚巷印');
    // 不只检查取得钥匙的正例。下列受阻路径分别缺两项、只缺灯、只缺钥匙。
    async function boundaries(){
      const t=await open();
      await t.emulateMedia({reducedMotion:'reduce'});
      const enter=async n=>{
        await t.keyboard.press('r');
        await t.locator('[data-level="'+n+'"]').click();
        await t.keyboard.press('r');
      };
      const snapshot=async()=>[...await read(t),await spot(t),
        await t.locator('#footprints').innerHTML(),await t.locator('#actors').innerHTML()];
      async function rejection(n,seq,state,hint,undo){
        await enter(n);
        await walk(t,seq.slice(0,-1));
        const before=await snapshot();
        assert.deepEqual(before.slice(0,5),state,seq);
        await walk(t,seq.at(-1));
        assert.deepEqual(await snapshot(),before,seq);
        assert.match(await t.locator('#hint-text').innerText(),hint);
        assert.equal(await t.locator('dialog').isVisible(),false);
        await t.keyboard.press('z');
        assert.deepEqual((await read(t)).slice(0,2),undo);
        await walk(t,seq.at(-2));
        assert.deepEqual(await snapshot(),before,seq+' 撤销再走');
      }
      await rejection(0,'RRRRDDR',['6','31','未取得','0 / 2','青门开'],/铜钥/,['5','32']);
      await rejection(1,'RRU',['2','52','未取得','0 / 2','青门开'],/紫门/,['1','53']);
      await rejection(0,'RRRRDDDDRRDDRRRRUURRUUUUL',['24','11','未取得','0 / 2','青门开'],/铜钥.*2 簇/,['23','12']);
      await rejection(0,'RRRRDDLLRRRRUURRRRR',['18','19','已取得','1 / 2','青门开'],/还差 1 簇/,['17','20']);
      await walk(t,'LL');assert.deepEqual((await read(t)).slice(0,4),['20','17','已取得','1 / 2']);
      await rejection(2,'DDDDRRDDDDLLRRUUUULLUUUURRDDRRUURRLLDDDDDDRRDDRRRRUUUURRDDUUUUUU', ['63','5','未取得','3 / 3','青门开'],/灯火齐.*铜钥/,['62','6']);
      await enter(0);await walk(t,fast);
      assert.equal(await t.locator('#dialog-title').innerText(),'灯火归舟');
      assert.deepEqual((await read(t)).slice(0,4),['31','0','已取得','2 / 2']);
      log('PASS 铜门、紫门及入亭三个拒绝分支，末次被挡无计步、扣油、位移或物件变化，撤销后再走复原。第三巷 63 步余 5、3/3 无钥不能进，钥灯齐备时余 0 可胜');
      const old=await snapshot();
      await t.locator('.read-seal').click();await t.locator('.open-routes').click();
      assert.equal(await t.locator('.route-page .solo').count(),1);
      assert.equal(await t.locator('button[data-run]').count(),0);
      await t.keyboard.press('Escape');await t.keyboard.press('Escape');
      assert.deepEqual(await snapshot(),old);
      await t.keyboard.press('r');await walk(t,cheap);
      await t.locator('.read-seal').click();await t.locator('.open-routes').click();
      const lines=()=>t.locator('.route-map svg').innerHTML();
      const both=await lines();
      assert.match(await t.locator('#dialog-description').innerText(),/多走 4 步.*少踩 3 次水.*省下 2/);
      await t.keyboard.press('ArrowLeft');const gold=await lines();
      assert.notEqual(gold,both);assert.match(await t.locator('#dialog-description').innerText(),/35 步.*未踩水/);
      await t.keyboard.press('ArrowRight');const teal=await lines();
      assert.notEqual(teal,both);assert.notEqual(teal,gold);assert.match(await t.locator('#dialog-description').innerText(),/31 步.*多耗 6/);
      await t.keyboard.press('Home');assert.equal(await lines(),both);
      await t.locator('[data-run="0"]').click();assert.equal(await lines(),gold);
      await t.locator('[data-run="0"]').click();assert.equal(await lines(),both);
      await t.keyboard.press('r');await t.keyboard.press('z');
      assert.deepEqual((await read(t)).slice(0,2),['35','2']);
      await t.keyboard.press('Escape');assert.equal(await t.evaluate(()=>document.activeElement.dataset.action),'compare');
      await t.keyboard.press('Escape');assert.equal(await t.locator('#result-steps').innerText(),'35');
      await enter(1);await walk(t,'DDDDRRRRU');
      const onBridge=await snapshot();
      const gateIcon=()=>t.locator('#tide use').getAttribute('href');
      assert.equal(await gateIcon(),'#gate-A-open');
      assert.match(await t.locator('[data-dir=U]').getAttribute('aria-label'),/紫门开/);
      await t.locator('#journal').click();assert.equal(await t.locator('.open-routes').count(),0);
      await t.locator('[data-page="0"]').click();await t.locator('.open-routes').click();assert.equal(await lines(),both);
      await t.locator('.route-page .primary').click();await t.locator('.journal-page .primary').click();
      assert.deepEqual(await snapshot(),onBridge);
      await walk(t,'U');assert.equal(await gateIcon(),'#gate-B-open');
      await t.keyboard.press('z');assert.equal(await gateIcon(),'#gate-A-open');
      assert.deepEqual(await snapshot(),onBridge);
      // 一条与示例不同、代价相同的合法路径。
      await t.keyboard.press('r');await walk(t,'DDDDRRRRUULLUUUULLUURRRRDDDDRRRRRRUULLUURRRR');
      assert.deepEqual((await read(t)).slice(0,4),['44','6','已取得','2 / 2']);
      assert.equal(await t.locator('#dialog-title').innerText(),'灯火归舟');
      await t.locator('.review-path').click();
      for(const i of [37,24,20,10,6,37]){
        await t.locator('[data-action="mark"]').click();
        assert.equal(await t.locator('#trace-range').inputValue(),String(i));
      }
      log('PASS 独立等价解 44 步余 6。回看循环定位两簇灯、两次潮铃与取钥，潮门图形与文字同步。个人足迹单线、双线、独看、合看与跨巷退出均未改写本局');
      // 改坏一条存储的路径。即使数字看似合法，也不能据此绘制一条虚构路线。
      const existing=await t.evaluate(()=>Object.keys(sessionStorage).find(k=>k.startsWith('rain-alley.')));
      assert(existing);
      await t.evaluate(key=>{
        const rec=JSON.parse(sessionStorage.getItem(key));
        rec.eaves.quick.route='U'.repeat(31);
        sessionStorage.setItem(key,JSON.stringify(rec));
      },existing);
      await t.reload();await t.locator('#journal').click();
      assert.match(await t.locator('.leaf-stat').innerText(),/35 步.*耗油 35/);
      assert.match(await t.locator('.swift').innerText(),/35 步.*耗油 35/);
      await t.locator('.open-routes').click();assert.equal(await t.locator('.solo').count(),1);
      await t.evaluate(key=>{
        const rec=JSON.parse(sessionStorage.getItem(key));
        rec.eaves.cost=36;
        sessionStorage.setItem(key,JSON.stringify(rec));
      },existing);
      await t.reload();assert.equal(await t.locator('#best').innerText(),'尚未通关');
      await enter(1);assert.match(await t.locator('#best').innerText(),/48 油.*44 步/);
      await t.evaluate(key=>sessionStorage.setItem(key,'{'),existing);await t.reload();
      assert.equal(await t.locator('#best').innerText(),'尚未通关');
      await walk(t,cheap);await t.reload();assert.match(await t.locator('#best').innerText(),/35 油/);
      log('PASS 不通的路径或耗油不符的纪录按条丢弃，其他有效成绩和其他巷不受影响。损坏的会话数据可重新登记后刷新');
      await t.close();
    }
    await boundaries();
    // 参考实现的附加功能不计入 20 项基础评分。先独立创建一个触屏会话。
    async function tripChecks(){
      const m=await browser.newPage({offline:true,viewport:{width:390,height:844},locale:'zh-CN',
        isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});
      m.on('pageerror',e=>errors.push(e.message));
      m.on('request',r=>{if(!r.url().startsWith('file:'))net.push(r.url())});
      m.setDefaultTimeout(5000);
      await m.goto(url);
      const tap=q=>m.locator(q).tap(),text=q=>m.locator(q).innerText(),press=k=>m.keyboard.press(k);
      const tab=n=>tap('[data-level="'+n+'"]'),visible=q=>m.locator(q).isVisible();
      const go=seq=>walk(m,seq);
      const episode=async()=>m.evaluate(()=>['count','oil','key-status','lit','phase'].map(id=>document.getElementById(id).innerText)
        .concat([document.querySelector('#player').getAttribute('transform'),document.querySelector('#footprints polyline').getAttribute('points')]));
      await go('DDRR');
      const found=await episode(),target=await m.locator('[data-level="1"]').boundingBox();
      const touch=await m.context().newCDPSession(m);
      const finger=(type,xy)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:xy?[xy]:[]});
      const a={x:target.x+2,y:target.y+target.height/2};
      await finger('touchStart',a);await finger('touchMove',{...a,x:a.x-10});await finger('touchEnd');
      assert.equal(await text('#title'),'瓦灯里');assert.deepEqual(await episode(),found);
      await tab(1);assert.deepEqual((await read(m)).slice(0,3),['0','54','未取得']);
      assert(await visible('#resume'));assert(await m.locator('.undo').isDisabled());
      await tab(2);await go('U');assert(await visible('#resume'));await tap('#resume');
      assert.deepEqual(await episode(),found);assert(!await visible('#resume'));
      await press('z');assert.deepEqual((await read(m)).slice(0,3),['3','28','未取得']);
      await tab(1);await go('D');assert(!await visible('#resume'));
      await tab(0);await press('r');assert(!await visible('#resume'));
      const btn=await m.locator('[data-dir=R]').boundingBox();
      await finger('touchStart',{x:btn.x+btn.width/2,y:btn.y+btn.height/2});
      await m.evaluate(()=>{
        Object.defineProperty(document,'hidden',{value:true,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
        delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
      });
      await finger('touchEnd');assert.equal(await text('#count'),'0');
      const padRight={x:btn.x+btn.width/2,y:btn.y+btn.height/2};
      await finger('touchStart',padRight);await press('r');await finger('touchEnd');
      assert.deepEqual((await read(m)).slice(0,2),['0','37']);
      await go('DDRR');const prior=await episode();
      await tab(1);const next=await episode(),box=await m.locator('#surface').boundingBox();
      const pair=(type,d)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:[1,2].map(id=>({
        id,x:box.x+box.width/2,y:box.y+box.height/2+(id===1?d:-d)
      }))});
      await pair('touchStart',22);await pair('touchMove',72);await finger('touchEnd');
      assert.deepEqual(await episode(),next);assert(await visible('#resume'));
      await tap('#resume');assert.deepEqual(await episode(),prior);await press('r');
      log('PASS 双指张开不走、不丢续走，按住方向键重来后抬手不追走');
      await tap('[data-dir=R]');assert.equal(await text('#count'),'1');
      log('PASS 模拟触摸滑出不切巷，误切再改选、碰墙仍能续走，位置、钥匙、撤销和轨迹一致。有效步或重来清除续走。触摸中模拟前后台事件，抬手不追走');
      await press('r');await go('DU');assert.match(await text('#hint-text'),/绕行耗油 4/);
      await go(cheap);assert.equal(await text('#dialog-title'),'灯油耗尽');
      assert.match(await text('.result-note'),/踩水 1 次.*多耗 2/);
      const lost=await episode(),caption=await text('dialog');
      await tap('.review-path');await tap('[data-action="mark"]');assert.equal(await m.locator('#trace-range').inputValue(),'34');
      await tap('[data-action="loop"]');
      assert.match(await text('#trace-count'),/2 \/ 35/);assert.match(await text('#trace-loop'),/耗油 4/);
      await tap('[data-action="loop"]');assert.match(await text('#trace-count'),/0 \/ 35/);
      await m.locator('#trace-range').focus();await press('ArrowRight');
      assert.match(await text('#trace-tile'),/水洼.*3/);assert.match(await text('#dialog-description'),/余油 34/);
      await press('z');await press('r');assert.deepEqual(await episode(),lost);
      await press('Escape');assert.equal(await text('dialog'),caption);
      await tap('dialog [data-action="undo"]');assert.equal(await text('#oil'),'1');
      await go('R');assert.equal(await text('#dialog-title'),'灯油耗尽');
      await tap('.review-path');
      const fork='[data-action="revisit"]';
      assert(await m.locator(fork).isDisabled());
      await press('Home');await m.locator(fork).focus();await press('Enter');await press('End');
      assert.equal(await m.evaluate(()=>document.activeElement.id),'trace-range');
      await press('ArrowLeft');assert.equal(await m.locator('#trace-range').inputValue(),'34');
      await press('End');
      await tap('[data-action="loop"]');await tap(fork);assert.match(await text(fork),/确认回退/);
      await tap('[data-action="before"]');assert.equal(await text(fork),'从这步重走');
      await tap('[data-action="after"]');await tap(fork);await tap(fork);
      assert.equal(await visible('dialog'),false);assert.deepEqual((await read(m)).slice(0,3),['2','33','未取得']);
      await press('z');await press('z');assert(await m.locator('.undo').isDisabled());assert.equal(await text('#oil'),'37');
      await press('r');await go('RL'.repeat(18));
      assert(await visible('[data-dir="D"][data-drain]'));
      await go('D');await tap('.review-path');
      assert.match(await text('#trace-tile'),/实扣 1/);assert.match(await text('#dialog-description'),/多耗 0/);
      await tap('.trace-desk .primary');await press('r');await go('DDRRLL');
      assert.doesNotMatch(await text('#hint-text'),/绕行/);
      await tab(1);await go('DDDDRRRRUU');
      const bell=await episode();assert.deepEqual(bell.slice(0,5),['10','44','未取得','1 / 2','紫门开']);
      await tab(0);await tap('#resume');assert.deepEqual(await episode(),bell);
      await go('D');assert.doesNotMatch(await text('#hint-text'),/绕行/);
      await press('z');await press('z');assert.equal(await text('#phase'),'青门开');
      log('PASS 同局面折返提示耗油 4，带钥匙或门色变化不误报。回看可定位绕路、按步核对，合上仍可撤销。余 1 踩水实扣 1。续走保留紫门和已收灯火');
      await tab(0);await go(cheap);await press('r');await go(fast.slice(0,-1));
      assert(await visible('[data-dir=R][data-home]'));assert(!await visible('[data-dir=R][data-drain]'));
      await go('R');assert.equal(await text('#best'),'最省 35 油 · 35 步');
      async function twin(){
        assert.match(await text('.leaf-stat'),/35 步.*耗油 35/);
        assert.match(await text('.swift'),/31 步.*耗油 37/);
        assert.match(await text('#dialog-description'),/灯铺/);
        assert.match(await text('.afterword'),/阿婆/);
      }
      await tap('.read-seal');await twin();await tap('.open-routes');await tap('[data-run="1"]');
      assert.match(await text('#dialog-description'),/31 步.*多耗 6/);
      await tap('[data-run="1"]');assert.match(await text('#dialog-description'),/多走 4/);
      await tap('.route-page .primary');await twin();await m.reload();
      await tap('#journal');await twin();await press('Escape');
      await tab(1);await go('DDDDRRRRUULLUUUULLUURRRRRRDDDDRRRRUULLUURRRR');await tap('.review-path');
      for(const [i,phase] of [[9,'青门开'],[10,'紫门开'],[11,'紫门开']]){
        await m.locator('#trace-range').fill(String(i));assert.match(await text('#trace-items'),new RegExp(phase));
      }
      await tap('[data-action="mark"]');assert.match(await text('#trace-count'),/10 \/ 44/);
      await tap('[data-action="before"]');await tap(fork);
      assert.match(await text('#trace-loop'),/撤回 35 步/);
      await tap(fork);assert.equal(await text('#phase'),'青门开');assert.equal(await text('#count'),'9');
      assert.equal(await text('#best'),'最省 48 油 · 44 步');
      await go('U');assert.deepEqual(await episode(),bell);
      await go('LLUUUULLUURRRRRRDDDDRRRRUULLUURRRR');assert.equal(await text('#dialog-title'),'灯火归舟');
      await tap('.review-path');await m.setViewportSize({width:530,height:320});
      assert(await m.locator('dialog').evaluate(d=>d.scrollHeight<=d.clientHeight+1));
      await tap('.trace-desk .primary');await tap('dialog .primary');await go('DDDDRRDDDDLLUURRUULLUUUURRDDRRUURRLLDDDDDDRRDDRRRRUUUURRDDUUUUUU');
      assert.equal(await text('#dialog-title'),'三巷灯明');assert(await visible('.festival .sailing'));
      await tap('.read-seal');
      for(const [width,height] of [[320,568],[390,844],[568,320],[760,390],[1440,900]]){
        await m.setViewportSize({width,height});
        const delta=await m.evaluate(()=>{
          const tabs=[...document.querySelectorAll('[data-page]')],d=document.querySelector('dialog');
          const y=tabs.map(t=>{t.click();return t.getBoundingClientRect().top});
          return [Math.max(...y)-Math.min(...y),d.scrollHeight-d.clientHeight,d.scrollWidth-d.clientWidth];
        });assert(delta.every(n=>n<=1),width+' x '+height+' 灯册位移或溢出 '+delta);
      }
      log('PASS 回看末步禁止改路，失败后改选取消确认，回退后能连续撤到起点。获胜后按踏铃位置退至第 9 步，原纪录保留，重走第 10 步的油量、物件、门色和足迹相同，再次通关');
      log('PASS 先走省油路线再走短路线，两项个人纪录同签刷新保留，前文与结尾同页。第 9 至 11 步回看门色正确。530×320 回看、五种视口通关后翻页稳定');
      await press('Escape');await press('r');await tab(0);
      // 用鼠标保留底层“重来”的焦点，再切回键盘。长按确认不可透传到重来。
      await m.locator('.restart').click();
      await go('DU'.repeat(9)+'D');assert.equal(await text('#dialog-title'),'灯油耗尽');
      await m.locator('.review-path').click();await press('ArrowLeft');await m.locator(fork).focus();
      const hold=async()=>{await m.keyboard.down('Enter');await m.keyboard.down('Enter');await m.keyboard.up('Enter')};
      await hold();assert.equal(await text(fork),'确认回退');
      await hold();assert.equal(await visible('dialog'),false);
      assert.deepEqual((await read(m)).slice(0,2),['18','1']);
      assert.equal(await m.evaluate(()=>document.activeElement.dataset.action),'restart');
      await press('Enter');assert.deepEqual((await read(m)).slice(0,2),['0','37']);
      log('PASS 键盘 End 到末步保留滑杆焦点。两次按 Enter 确认重走，长按不重复触发，回到第 18 步余 1 油，未误触重来，松开后新按键有效');
      await m.close();
    }
    await tripChecks();
    const page=await open(true);
    await walk(page,cheap);
    assert.equal(await page.locator('#dialog-title').innerText(),'灯火归舟');
    assert.match(await page.locator('dialog .fine').innerText(),/无法保存/);
    await page.locator('dialog [data-action="undo"]').click();
    assert.deepEqual((await read(page)).slice(0,2),['34','3']);
    assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
    log('PASS 禁用会话存储仍能通关、提示保存限制并撤销。页面异常 0，非本地请求 0');
    if(process.argv.includes('--record'))fs.writeFileSync(path.join(root,'evidence','edge-cases.txt'),events.join('\n')+'\n');
  } finally {
    if(browser)await browser.close();
    // 只清理刚创建的测试文件，不递归移除其他内容。
    if(path.dirname(dir)===path.resolve(os.tmpdir())&&path.basename(dir).startsWith('alley-qa-')){
      for(const f of files){const p=path.join(dir,f);if(fs.existsSync(p))fs.unlinkSync(p)}
      for(const d of ['input','assets','']){const p=path.join(dir,d);if(fs.existsSync(p)&&fs.readdirSync(p).length===0)fs.rmdirSync(p)}
    }
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});

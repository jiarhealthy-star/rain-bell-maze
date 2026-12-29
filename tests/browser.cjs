'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {levels,solve,root}=require('./bfs.cjs');
const file=pathToFileURL(path.join(root,'index.html')).href;
const capture=process.argv.includes('--record');
const output=path.join(root,'evidence');
const remote=[],errors=[],log=[];
let tests=0;
const eq=(got,want,label)=>{assert.deepEqual(got,want,label);tests++};
const say=text=>{console.log(text);log.push(text)};
async function page(browser,width,height,phone=false){
  const context=await browser.newContext({offline:true,viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN',reducedMotion:'reduce',isMobile:phone,hasTouch:phone});
  const p=await context.newPage();
  p.setDefaultTimeout(5000);
  p.on('request',r=>{if(!r.url().startsWith('file:'))remote.push(new URL(r.url()).protocol)});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.goto(file);
  await p.locator('#player use').waitFor();
  return p;
}
async function shoot(p,name){
  if(!capture)return;
  await p.mouse.move(1,1);
  await p.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});
}
const via=(p,selector)=>p.locator(selector).click();
const text=(p,s)=>p.locator(s).innerText();
const keys={U:'ArrowUp',L:'ArrowLeft',R:'ArrowRight',D:'ArrowDown'};
async function walk(p,directions){
  for(const d of directions)await p.keyboard.press(keys[d]);
}
const chapter=(p,n)=>via(p,'[data-level="'+n+'"]');
async function state(p,oil,steps,key,lit){
  eq(await text(p,'#oil'),String(oil),'灯油');
  eq(await text(p,'#count'),String(steps),'步数');
  if(key!==undefined)eq(await text(p,'#key-status'),key?'已取得':'未取得','铜钥');
  if(lit!==undefined)eq(await text(p,'#lit'),lit,'灯火');
}
// 实际走到归舟亭前一格，不在游戏中计算路径或泄露答案。
async function enter(p,route){
  await walk(p,route.slice(0,-1));
  const fuel=Number(await text(p,'#oil'));
  eq(await text(p,'#hint-text'),fuel===1?'最后一滴，正好入亭。':'归舟亭就在身旁，再走一步。','入亭前正确提示');
  eq(await text(p,'#objective'),'灯火已齐，归舟亭已开。','目标同步');
  await walk(p,route.slice(-1));
  eq(await p.locator('dialog[open].success').count(),1,'最后一步胜利');
}
async function checkGuide(p,phase){
  const before=await p.locator('#player').getAttribute('transform');
  await via(p,'#guide');
  const expected=phase==='A'?['青门开','紫门闭']:['青门闭','紫门开'];
  eq(await p.locator('.gate-legend small').innerText(),'当前');
  eq(await p.locator('.gate-legend span').allTextContents(),expected,'玩法与门态文字一致');
  const refs=await p.locator('.gate-legend use').evaluateAll(ns=>ns.map(n=>n.getAttribute('href')));
  eq(refs,['A','B'].map(side=>'#gate-'+side+(phase===side?'-open':'-closed')),'玩法与图中门形一致');
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('Escape');
  eq(await p.locator('#player').getAttribute('transform'),before,'读图例不误走');
}
// 本组直接读取纸面操作单，不调用游戏逻辑或寻路函数选择通关路线。
async function freeOrderAndTies(b){
  const entries=fs.readFileSync(path.join(root,'acceptance.md'),'utf8').split(/\r?\n/)
    .filter(x=>/^\| (瓦灯里|回潮桥|月照阁)，/.test(x)&&/[ULDR]{20,}/.test(x))
    .map(x=>x.match(/[ULDR]{20,}/)[0]);
  eq(entries.map(x=>x.length),[31,35,44,68,64],'操作单 E 的五条路线');
  const routes=[entries[1],entries[2],entries[3]];
  for(const order of ['123','132','213','231','312','321']){
    const p=await page(b,568,320,true);
    const cleared=new Set();
    try{
      for(const id of order){
        const i=Number(id)-1;
        await chapter(p,i);
        await state(p,levels[i].oil,0);
        await walk(p,routes[i]);
        cleared.add(i);
        eq(await text(p,'#dialog-title'),cleared.size===3?'三巷灯明':'灯火归舟','顺序 '+order+' 第 '+cleared.size+' 次过关');
        eq(await text(p,'#result-used'),String([35,48,68][i]),'单关耗油');
        eq(await p.locator('#levels .medal use').count(),cleared.size,'导航通关数');
        const badges=await p.locator('.result-map li').evaluateAll(items=>items.map(el=>el.classList.contains('is-clear')));
        eq(badges,levels.map((l,j)=>cleared.has(j)),'结算通关标记');
        eq(await text(p,'dialog [data-action="next"]'),i===2?'回到第一巷':'前往下一巷','保留按编号的跳转');
        eq(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1),true,'横屏自动聚焦时不遮挡标题');
        await via(p,'dialog [data-action="next"]');
        eq(await text(p,'#title'),levels[(i+1)%levels.length].name,'返回或进入下一巷');
      }
      await p.reload();
      eq(await p.locator('#levels .medal use').count(),3,'刷新三巷纪录');
      await state(p,37,0);
      if(order==='321'){
        await walk(p,'RL'.repeat(18)+'R');
        eq(await text(p,'#dialog-title'),'灯油耗尽','曾经全通也要正常结算失败');
        eq(await p.locator('#levels .medal use').count(),3);
        await p.keyboard.press('r');
        await walk(p,entries[0]);
        eq(await text(p,'#dialog-title'),'三巷灯明','重游不丢失完成状态');
        eq((await text(p,'#best')).includes('最省 35 油'),true,'重游不覆盖更省纪录');
      }
    }finally{await p.context().close()}
  }
  say('PASS 123 132 213 231 312 321 六种选关顺序，前两巷单关结算，最后一巷均显示三巷灯明。刷新、重游、失败、横屏标题和跳转均符合操作单 E');
  for(const firstLong of [true,false]){
    const p=await page(b,320,568,true);
    try{
      const pair=['RL'+routes[0],entries[0]];
      if(!firstLong)pair.reverse();
      for(const [i,route] of pair.entries()){
        await walk(p,route);
        if(i)eq(await text(p,'.result-note'),firstLong?'耗油相同，比原纪录少走 6 步。':'耗油相同，比原纪录多走 6 步。','同耗油比较');
        eq(await text(p,'#result-used'),'37');
        eq(await text(p,'#result-steps'),String(route.length));
        eq(await p.locator('dialog').evaluate(d=>d.scrollHeight<=d.clientHeight+1),true,'窄屏单关结算');
        await p.keyboard.press('r');
      }
      await p.reload();
      eq(await text(p,'#best'),'最省 37 油 · 31 步','同耗油留较短路线');
    }finally{await p.context().close()}
  }
  say('PASS 同耗油 37 的 31 步、37 步两路按两种次序完成，刷新均保留 31 步');
}

// 仅在浏览器会话中替换巷名和线索，输入文件及地图保持原样。
async function replacementText(b,route){
  const p=await page(b,320,568,true);
  try{
    const names=['西市长明灯巷','望江亭旧渡口','月下青石小径'];
    const clue='先读路牌「<东门> & 石阶」，再找铜钥。'.repeat(4);
    const data=levels.map((l,i)=>({...l,name:names[i],clue:i===0?clue:l.clue}));
    await p.route('**/input/alleys.js',r=>r.fulfill({
      status:200,contentType:'application/javascript; charset=utf-8',
      body:'window.RAIN_ALLEYS = '+JSON.stringify(data)+';'
    }));
    await p.reload();
    await p.evaluate(()=>document.fonts.ready);
    const resize=async(width,height)=>{
      await p.setViewportSize({width,height});
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    };
    const sizes=[[320,568],[390,844],[480,320],[568,320],[1440,900]];
    const labels=async selector=>{
      const ns=p.locator(selector);
      eq(await ns.allTextContents(),names,selector+' 显示替换巷名');
      eq(await ns.evaluateAll(nodes=>nodes.every(n=>{
        const r=n.getBoundingClientRect(),parent=n.parentElement.getBoundingClientRect();
        const line=parseFloat(getComputedStyle(n).lineHeight);
        // 字体墨迹可能超出行框数像素。截断一整行或越出按钮均不合格。
        return r.width>0&&r.height>0&&n.scrollWidth<=n.clientWidth+1&&n.scrollHeight-n.clientHeight<line*.4&&
          r.left>=parent.left-1&&r.right<=parent.right+1&&r.top>=parent.top-1&&r.bottom<=parent.bottom+1;
      })),true,selector+' 六字巷名完整且不超界');
    };
    for(const [w,h] of sizes){
      await resize(w,h);
      await labels('#levels button .alley-name');
      eq(await p.evaluate(()=>{
        const visible=document.querySelectorAll('#levels button .alley-name');
        const mirror=document.querySelectorAll('#levels .imprint .alley-name');
        return [...visible].every((e,i)=>{
          const a=e.getBoundingClientRect(),z=mirror[i].getBoundingClientRect();
          return ['left','top','width','height'].every(k=>Math.abs(a[k]-z[k])<1);
        });
      }),true,'金签与底签套合 '+w);
      eq(await p.locator('#hint-text').evaluate(n=>n.clientHeight<=2*parseFloat(getComputedStyle(n).lineHeight)+1),true,'长线索摘要最多两行');
      await p.locator('#hint-more').tap();
      eq(await p.locator('.full-clue strong').textContent(),'第一巷 · '+names[0]);
      eq(await p.locator('.full-clue p').textContent(),clue,'按纯文本显示完整线索');
      await p.keyboard.press('ArrowRight');await p.keyboard.press('Escape');
      await state(p,37,0);
      await via(p,'#journal');await labels('.leaf-tabs .leaf-name');
      await p.keyboard.press('Escape');
      eq(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'无横向溢出 '+w);
    }
    await resize(320,568);
    await walk(p,'DDRR');await chapter(p,1);
    eq(await text(p,'#resume'),'续走第一巷');
    eq(await p.locator('#resume').getAttribute('aria-label'),'恢复'+names[0]+'第 4 步，余油 27');
    await p.locator('#resume').tap();
    await state(p,27,4,true);await p.keyboard.press('r');
    await enter(p,route);
    for(const [w,h] of sizes){
      await resize(w,h);
      await labels('.result-map .progress-name');
      eq(await p.locator('.result-name').evaluate(n=>n.scrollWidth<=n.clientWidth+1),true,'结算巷名完整 '+w);
      eq(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1),true,'结算无需滚动 '+w);
    }
    await via(p,'#dialog [data-action="journal"]');
    await labels('.leaf-tabs .leaf-name');
    say('PASS 六字巷名及长线索替换，五种视口检查巷签、灯册、结算、全文与暂停，误切后正确续走');
  }finally{await p.context().close()}
}

async function run(){
  const b=await chromium.launch({channel:'msedge',headless:true,chromiumSandbox:true,args:['--disable-background-networking','--disable-component-update','--no-first-run']});
  say('UTC '+new Date().toISOString());
  say('Node '+process.version+' | Playwright '+require('playwright/package.json').version+' | Edge '+b.version());
  say('本地 file:// · 浏览器上下文 offline:true · DPR 1 · 独立会话');
  try{
    const p=await page(b,1440,900);
    await state(p,37,0,false,'0 / 2');
    await shoot(p,'desktop');
    const m=await page(b,390,844,true);
    await shoot(m,'phone');
    await chapter(m,1);
    await shoot(m,'phone-tide');

    eq(await p.locator('[id]').evaluateAll(nodes=>new Set(nodes.map(n=>n.id)).size===nodes.length),true,'元素 ID 不重复');
    eq(await p.locator('.brand img').evaluate(n=>n.complete&&n.naturalWidth>0),true);
    eq(await p.locator('.undo').isDisabled(),true);
    await via(p,'#guide');
    eq((await text(p,'dialog')).includes('每次踏入铃格'),true);
    eq(await text(p,'.gate-legend small'),'后两巷初始');
    await p.keyboard.press('d');
    await p.keyboard.press('Escape');
    await state(p,37,0);
    await via(p,'#motion');
    eq(await p.getAttribute('#motion','aria-pressed'),'true');
    await p.keyboard.press('d');
    await p.waitForFunction(()=>document.querySelector('#player').getAnimations().length===0);
    await state(p,36,1);
    await p.keyboard.press('a');
    await via(p,'#motion');
    eq(await p.getAttribute('#motion','aria-pressed'),'false');
    await p.keyboard.press('r');
    await p.keyboard.press('w');
    await state(p,37,0);
    eq((await text(p,'#message')).includes('挡路'),true);
    await p.keyboard.press('s');
    await state(p,34,1);
    await walk(p,'DRR');
    await state(p,27,4,true,'0 / 2');
    await p.keyboard.press('z');
    await state(p,28,3,false,'0 / 2');
    await via(p,'.restart');
    await walk(p,'RRRRDD');
    eq((await text(p,'#hint-text')).includes('铜门还锁着'),true,'离开起点后不重复初始方向');
    await walk(p,'R');
    await state(p,31,6,false,'0 / 2');
    eq((await text(p,'#message')).includes('铜门紧锁'),true);
    await walk(p,'LLRRRRUURR');
    await state(p,21,16,true,'1 / 2');
    await via(p,'.undo');
    await state(p,22,15,true,'0 / 2');
    await walk(p,'RRRR');
    await state(p,19,18,true,'1 / 2');
    eq((await text(p,'#message')).includes('还差 1 簇'),true);
    await walk(p,'LL');
    await state(p,17,20,true,'1 / 2');
    await p.keyboard.press('r');
    await walk(p,'RRRRDDDDRRDDRRRRUURRUUUUL');
    eq((await text(p,'#message')).includes('先取铜钥'),true,'绕开铜门也无法无钥入亭');
    eq((await text(p,'#message')).includes('还差 2 簇灯火'),true,'提前入亭要同时说明缺钥匙与缺灯火');
    say('PASS 按键和按钮、玩法暂停、雨景开关、碰墙、过水、铜门、入亭拦截、钥匙与灯火撤销、灯火不重复计入');
    await p.keyboard.press('r');
    await walk(p,'RL'.repeat(18)+'R');
    eq(await text(p,'#dialog-title'),'灯油耗尽');
    await state(p,0,37);
    await shoot(p,'lost');
    await via(p,'dialog [data-action="undo"]');
    await state(p,1,36);
    await walk(p,'D');
    eq(await text(p,'#result-left'),'0');
    eq(await text(p,'#result-used'),'37');
    await via(p,'dialog [data-action="restart"]');
    await state(p,37,0,false,'0 / 2');
    say('PASS 往返耗尽、结算撤销、仅剩 1 点踏入水洼耗尽、重来恢复初始状态');
    const fast=solve(levels[0].rows,false);
    const best=levels.map(l=>solve(l.rows,true));
    await enter(p,fast.path);
    eq(await text(p,'.record-tag'),'初次通关');
    eq(await p.locator('#dialog').getAttribute('data-arrival'),'instant','减少动态效果无等待');
    eq(await text(p,'#dialog-title'),'灯火归舟');
    await state(p,0,31,true,'2 / 2');
    await shoot(p,'exact-win');
    await p.keyboard.press('z');
    await state(p,1,30,true,'2 / 2');
    await walk(p,fast.path.at(-1));
    eq(await text(p,'.result-note'),'耗油和步数均与最佳纪录相同。','撤回入亭不抹掉纪录');
    eq(await text(p,'#dialog-title'),'灯火归舟');
    await p.keyboard.press('r');
    await enter(p,best[0].path);
    eq(await text(p,'.result-note'),'比原纪录多走 4 步，省下 2 点油。');
    eq(await text(p,'.record-tag'),'本巷新纪录');
    await state(p,2,35,true,'2 / 2');
    eq(await text(p,'#result-used'),'35');
    eq((await text(p,'#best')).includes('最省 35 油'),true);
    await via(p,'dialog [data-action="next"]');
    say('PASS 第一巷按最少步数 31 步耗 37，零余油获胜；按最省油 35 步耗 35，余 2，纪录更新');
    await state(p,54,0,false,'0 / 2');
    eq(await text(p,'#phase'),'青门开');
    await walk(p,'RRU');
    await state(p,52,2);
    eq((await text(p,'#message')).includes('紫门已闭'),true);
    await p.keyboard.press('r');
    await walk(p,best[1].path.slice(0,10));
    await state(p,44,10,false,'1 / 2');
    await checkGuide(p,'B');
    eq(await text(p,'#phase'),'紫门开');
    eq(await p.locator('#actors use[href="#gate-B-open"]').count(),2);
    eq(await p.locator('#actors use[href="#gate-A-closed"]').count(),1);
    await p.keyboard.press('z');
    eq(await text(p,'#phase'),'青门开');
    await checkGuide(p,'A');
    eq(await p.locator('#actors use[href="#gate-B-closed"]').count(),2);
    eq(await p.locator('#actors use[href="#gate-A-open"]').count(),1);
    await walk(p,'UD');
    eq(await text(p,'#phase'),'紫门开');
    await walk(p,'U');
    eq(await text(p,'#phase'),'青门开');
    await p.keyboard.press('z');
    await p.keyboard.press('z');
    await walk(p,best[1].path.slice(10,14));
    eq(await text(p,'#phase'),'紫门开');
    await shoot(p,'tide');
    await enter(p,best[1].path.slice(14));
    await state(p,6,44,true,'2 / 2');
    eq(await text(p,'#result-used'),'48');
    await via(p,'dialog [data-action="next"]');
    say('PASS 第二巷闭门不耗油、两次入铃切换、离铃保持、撤销还原；44 步耗 48，余 6');
    await state(p,74,0,false,'0 / 3');
    await walk(p,best[2].path.slice(0,35));
    await shoot(p,'moon');
    await enter(p,best[2].path.slice(35));
    eq(await text(p,'#dialog-title'),'三巷灯明');
    await state(p,6,68,true,'3 / 3');
    eq(await text(p,'#result-used'),'68');
    await shoot(p,'all-clear');
    await p.keyboard.press('r');
    await enter(p,solve(levels[2].rows,false).path);
    eq(await text(p,'.result-note'),'比原纪录少走 4 步，多耗 2 点油。');
    eq(await text(p,'.record-tag'),'保留原纪录');
    say('PASS 五条路线临近归舟亭的提示、进亭资格、初次通关与重游、最佳纪录差值、潮铃切换及撤销后玩法图例');
    await state(p,4,64,true,'3 / 3');
    eq(await text(p,'#result-used'),'70');
    eq((await text(p,'#best')).includes('最省 68 油'),true,'更短但更费油的路线不会覆盖最省纪录');
    await via(p,'dialog [data-action="next"]');
    await p.reload();
    await state(p,37,0);
    eq((await text(p,'#best')).includes('最省 35 油'),true);
    eq(await p.locator('#levels .medal use').count(),3);
    say('PASS 第三巷 68 步耗 68，余 6；64 步耗 70，余 4，不覆盖原最省纪录；通关返回、刷新重置局面、同标签页保留三项纪录');
    await chapter(m,0);
    const box=await m.locator('#surface').boundingBox();
    const cell=(x,y)=>[box.x+(x+.5)*box.width/15,box.y+(y+.5)*box.height/11];
    await m.touchscreen.tap(...cell(5,1));
    await state(m,37,0);
    await m.touchscreen.tap(...cell(2,1));
    await state(m,36,1);
    const driver=await m.context().newCDPSession(m);
    const swipe=(type,coords)=>driver.send('Input.dispatchTouchEvent',{type,touchPoints:coords?[{x:coords[0],y:coords[1]}]:[]});
    await swipe('touchStart',cell(2,1));
    await swipe('touchMove',cell(6,1));
    await swipe('touchEnd');
    await state(m,35,2);
    await m.locator('.undo').tap();
    await state(m,36,1);
    await m.locator('.restart').tap();
    for(const d of best[0].path)await m.locator('[data-dir="'+d+'"]').tap();
    eq(await text(m,'#dialog-title'),'灯火归舟');
    await state(m,2,35,true,'2 / 2');
    await shoot(m,'phone-win');
    say('PASS 390×844 浏览器仿真触摸相邻格、远格、连续滑动只走一格、撤销、重来、屏幕十字键 35 次通关');
    const compact=await page(b,320,568,true);
    await chapter(compact,1);
    eq(await compact.locator('.controls').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),true,'320×568 十字键完整可见');
    eq(await compact.locator('.tools').evaluate(e=>e.getBoundingClientRect().height<=38),true,'窄屏工具栏不折行');
    await shoot(compact,'compact');
    for(const width of [320,360,390,430,540,541,600,720,768,860,940,941,1024,1100,1280,1440,1920]){
      await compact.setViewportSize({width,height:width===320?568:844});
      const report=await compact.evaluate(()=>{
        const doc=document.documentElement;
        const board=document.querySelector('#surface').getBoundingClientRect();
        const sections=['#levels','.inventory','.meters','.controls'];
        return [doc.scrollWidth<=doc.clientWidth,Math.abs(board.width/board.height-15/11)<.01,sections.every(q=>{
          const e=document.querySelector(q);return e.scrollWidth<=e.clientWidth+1;
        })];
      });
      eq(report,[true,true,true],'视口 '+width);
    }
    say('PASS 17 种 320–1920 像素视口，地图维持 15:11，整页和操作区域无横向溢出');
    const altered=JSON.parse(JSON.stringify(levels));
    altered[0].rows=altered[0].rows.map((r,y)=>y===2||y===3?r.replaceAll('~','.'):r);
    altered[0].oil=31;
    altered[0].clue='雨水已退，往南的近路正好够用。';
    let hits=0;
    await p.route('**/input/alleys.js',route=>{
      hits++;
      return route.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:'window.RAIN_ALLEYS = '+JSON.stringify(altered)+';'});
    });
    await p.reload();
    eq(hits,1);
    await state(p,31,0);
    eq(await text(p,'#hint-text'),altered[0].clue);
    eq(await text(p,'#best'),'尚未通关');
    eq(await p.locator('#levels .medal use').count(),2);
    await walk(p,best[0].path);
    eq(await text(p,'#dialog-title'),'灯油耗尽');
    await p.keyboard.press('r');
    await walk(p,solve(altered[0].rows).path);
    eq(await text(p,'#dialog-title'),'三巷灯明','新地图补齐最后一巷时应显示全通');
    await state(p,0,31,true,'2 / 2');
    eq(await text(p,'#result-used'),'31');
    await shoot(p,'changed-input');
    say('PASS 隔离替换本地输入并刷新，第一巷预算 31、三格水变干；旧路线耗尽，改走 31 步余 0 胜；只废止已改地图的旧纪录');
    await freeOrderAndTies(b);
    await replacementText(b,best[0].path);
    eq(errors,[],'页面异常');
    eq(remote,[],'非本地请求');
    say('PASS '+tests+' assertions · 页面异常 0 · 非 file 页面请求 0');
    if(capture)fs.writeFileSync(path.join(output,'browser-results.txt'),log.join('\n')+'\n');
  }finally{await b.close()}
}
run().catch(e=>{console.error(e.stack);if(errors.length)console.error(errors);process.exitCode=1});

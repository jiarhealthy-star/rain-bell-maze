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
    browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--disable-component-update','--no-first-run']});
    log('UTC '+new Date().toISOString());
    log('Node '+process.version+' | Playwright '+require('playwright/package.json').version+' | Edge '+browser.version());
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
    // 首先在初版关卡中留一条纪录。
    await walk(p,fast);assert.match(await txt('#best'),/37 油/);
    const change=(edit)=>{
      const a=JSON.parse(initial.split('=')[1].trim().slice(0,-1));edit(a[0]);
      fs.writeFileSync(map,'window.RAIN_ALLEYS = '+JSON.stringify(a)+';\n');
    };
    const reload=async()=>{await p.reload();await p.locator('#player use').waitFor()};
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
    await p.keyboard.press('r');await walk(p,fast);
    assert.equal(await txt('#dialog-title'),'灯火归舟');assert.equal(await txt('#result-used'),'31');
    log('PASS 三格改干路并设置 31 点预算，原 35 步路线失败，31 步路线最后一点入亭获胜');
    fs.writeFileSync(map,initial);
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

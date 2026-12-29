/* 本地游戏逻辑。每次成功移动产生一个完整的回退点，碰壁不入栈。 */
(() => {
'use strict';
// 这三项只依赖地图和局面。输入来源、动画、回看和存储均不能改变一步的结算。
const commands={U:[0,-1],L:[-1,0],D:[0,1],R:[1,0]};
function initialState(level){
  const rows=level.rows;
  const symbols=rows.join(''),p=symbols.indexOf('S');
  return {x:p%rows[0].length,y:Math.floor(p/rows[0].length),oil:level.oil,key:false,taken:[],total:[...symbols].filter(x=>x==='L').length,lights:0,phase:'A',face:1,ended:false};
}
function blockReason(tile,s){
  if(!tile)return '已到地图边界，换个方向。未耗灯油。';
  if(tile==='#')return '屋墙挡路，换个方向。未耗灯油。';
  if(tile==='D'&&!s.key)return '铜门紧锁，先去取铜钥。';
  if((tile==='A'||tile==='B')&&s.phase!==tile)return (tile==='A'?'青':'紫')+'门已闭，踩响潮铃才能换色。';
  if(tile==='E'&&(!s.key||s.lights<s.total)){
    if(!s.key&&s.lights<s.total)return '先取铜钥，还差 '+(s.total-s.lights)+' 簇灯火。';
    return !s.key?'灯火齐了，入亭前先取铜钥。':'还差 '+(s.total-s.lights)+' 簇灯火，暂不能入亭。';
  }
  return '';
}
function attempt(rows,before,dir){
  if(before.ended||!Object.hasOwn(commands,dir))return null;
  const [dx,dy]=commands[dir],x=before.x+dx,y=before.y+dy;
  const tile=rows[y]?.[x],reason=blockReason(tile,before);
  if(reason)return {reason};
  const oil=Math.max(0,before.oil-(tile==='~'?3:1));
  const next={...before,x,y,heading:dir,oil,face:dx||before.face};
  const pos=y*rows[0].length+x;
  if(tile==='K')next.key=true;
  if(tile==='L'&&!before.taken.includes(pos)){
    next.taken=before.taken.concat(pos);
    next.lights=next.taken.length;
  }
  if(tile==='H')next.phase=before.phase==='A'?'B':'A';
  // blockReason 已核验入亭资格。最后一滴油抵达仍算成功。
  const won=tile==='E';
  next.ended=won||oil===0;
  return {next,tile,dx,dy,won};
}
// 离线测试可直接调用游戏实际使用的判定，无需加载 DOM 或把寻路器放进游戏。
if(typeof document==='undefined'){
  if(typeof module!=='undefined')module.exports={initialState,attempt};
  return;
}
const stages=window.RAIN_ALLEYS;
const $=q=>document.querySelector(q);
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dialog=$('#dialog');
const surface=$('#surface');
const keys={ArrowUp:'U',ArrowRight:'R',ArrowDown:'D',ArrowLeft:'L',w:'U',d:'R',s:'D',a:'L'};
const numbers=['一','二','三'];
const art=(name)=>'<svg aria-hidden="true" class="glyph" viewBox="-36 -36 72 72"><use href="#'+name+'"/></svg>';
const icon=name=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#'+name+'"/></svg>';
const bookKey='rain-alley.10182.judge.v1';
let chapter=0,level,rows,history=[],s,canStore=true;
const stored=Object.create(null); // 巷号只是数据，也允许与内置属性同名。
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let ambientChoice=null,ambientOn=!reduced.matches;
const signature=l=>JSON.stringify([l.rows,l.oil]);
const score=i=>stored[stages[i].id]??null;
const quickest=best=>best.quick||best;
const thrifty=(a,b)=>a.cost-b.cost||a.steps-b.steps;
const rapid=(a,b)=>a.steps-b.steps||a.cost-b.cost;
function saveScores(){
  try{sessionStorage.setItem(bookKey,JSON.stringify(stored));canStore=true}catch{canStore=false}
}
// 只重放玩家自己的已通关记录。校验方向、每一次合法移动与终点，拒绝提前结束或篡改的计数。
// 返回逐步快照仅供灯册绘图，不接触正在进行的游戏、撤销栈或续走机会。
function replay(l,run){
  if(!run||typeof run.route!=='string'||!run.route.length||run.route.length>l.oil||
    run.steps!==run.route.length||/[^UDLR]/.test(run.route))return null;
  const points=[initialState(l)];
  let wet=0,bells=0;
  for(const d of run.route){
    const step=attempt(l.rows,points.at(-1),d);
    if(!step?.next)return null;
    points.push(step.next);
    wet+=Number(step.tile==='~');
    bells+=Number(step.tile==='H');
  }
  const end=points.at(-1);
  return end.ended&&l.rows[end.y][end.x]==='E'&&run.cost===l.oil-end.oil?{points,wet,bells}:null;
}
function pairOf(l,runs){
  const [best]=runs.slice().sort(thrifty),[fast]=runs.slice().sort(rapid);
  const take=r=>({cost:r.cost,steps:r.steps,route:r.route});
  const result={map:signature(l),...take(best)};
  if(fast.route!==best.route)result.quick=take(fast);
  return result;
}
function restoreScores(){
  let raw;
  try{raw=sessionStorage.getItem(bookKey)}catch{canStore=false;return}
  if(!raw)return;
  let saved;
  try{saved=JSON.parse(raw)}catch{saved=null}
  for(const l of stages){
    const v=saved&&Object.hasOwn(saved,l.id)&&saved[l.id];
    if(!v||v.map!==signature(l))continue;
    const runs=[v,v.quick].filter(r=>replay(l,r));
    if(runs.length)stored[l.id]=pairOf(l,runs);
  }
  // 只清除失效的条目。地图还原时，已经清掉的旧成绩不会复活。
  if(JSON.stringify(stored)!==raw)saveScores();
}
restoreScores();
function record(){
  const old=score(chapter);
  const run={cost:level.oil-s.oil,steps:history.length,route:history.slice(1).concat(s).map(p=>p.heading).join('')};
  const improved=!old||thrifty(run,old)<0;
  if(!improved&&rapid(run,quickest(old))>=0)return false;
  stored[level.id]=pairOf(level,old?[old,quickest(old),run]:[run]);
  saveScores();
  return improved;
}
// 三枚巷签始终保留焦点和命中区。上面的金签与内层题字作相反位移，
// 所以切换时字留在原位，滑过文字的部分自然转为深墨。
const rail=$('#levels'),journal=$('#journal');
const desktop=matchMedia('(min-width:1081px)');
function dockJournal(){
  const focused=document.activeElement===journal;
  const host=desktop.matches?$('.sign'):$('.tools');
  if(host!==journal.parentElement){
    if(desktop.matches)host.append(journal);
    else host.insertBefore(journal,$('#guide'));
    if(focused)journal.focus({preventScroll:true});
  }
}
desktop.addEventListener('change',dockJournal);
dockJournal();
const insignia=[
  '<path d="M12 1v2M7 4h10M7 18h10m-8 2h6m-3 0v3"/><rect x="4" y="6" width="16" height="10" rx="4.3"/><path d="M10 6q-3 5 0 10m4-10q3 5 0 10"/>',
  '<path d="M1 14Q12 0 23 14M2 17h3c1-9 13-9 14 0h3M3 9v5m6-9v4m6-4v4m6 0v5M6 20q3-2 6 0t6 0"/>',
  '<path d="M12 2A9.6 9.6 0 1 0 22 14 9.5 9.5 0 0 1 12 2Z"/><path d="m18 2 1.2 3.6L23 7l-3.8 1L18 12l-1.2-4L13 7l3.8-1.4Z" fill="currentColor" stroke="none"/>'
];
const sigil=i=>'<svg class="mark" viewBox="0 0 24 24" aria-hidden="true">'+insignia[i]+'</svg>';
// 巷名来自可替换的输入。底签和滑动金签使用同一排版，完整名称始终留在文本中。
const longName=l=>[...l.name].length>3;
const named=l=>longName(l)?' data-long-name':'';
const nameplate=(l,i,mirror)=>'<span class="slip"'+named(l)+' aria-hidden="true"><span class="roundel'+(mirror?'':' medal')+'">'+sigil(i)+'</span><span class="alley-name">'+escape(l.name)+'</span></span>';
rail.innerHTML=stages.map((l,i)=>'<button data-action="chapter" data-level="'+i+'">'+nameplate(l,i,false)+'</button>').join('')+
  '<span class="plate-slot" aria-hidden="true"><span class="plate"><span class="imprint">'+stages.map((l,i)=>nameplate(l,i,true)).join('')+'</span><i></i></span></span>';
const tabs=Array.from(rail.querySelectorAll('button')),plate=$('.plate'),imprint=$('.imprint');
let seats=[],lastSeat=-1,arrangement='',landing=0;
const sailMs=296;
rail.style.setProperty('--sail-time',sailMs+'ms');
// 个别慢帧会延后 CSS 过渡的起点。地图早已换完时，金签不再迟到补走。
// 只结束仍按原速运行的位移动画。外部暂停、慢放与巷签上的光泽独立。
function land(force=false){
  for(const n of [plate,imprint])for(const a of n.getAnimations?.()||[]){
    if(a.transitionProperty==='transform'&&(force||a.playState==='running'&&a.playbackRate===1))a.finish();
  }
}
function seat(index,settle=false){
  const q=seats[index];
  if(!q)return;
  rail.style.setProperty('--travel-x',q.x+'px');
  rail.style.setProperty('--travel-y',q.y+'px');
  plate.style.width=q.width+'px';plate.style.height=q.height+'px';
  clearTimeout(landing);
  if(settle)land(true);
  else if(!reduced.matches)landing=setTimeout(()=>land(),sailMs+36);
  lastSeat=index;
}
let lift=0;
function fitBridge(){
  const panel=$('.sign');
  let offset=0;
  if(desktop.matches){
    const shore=innerHeight*.723-Math.min(innerWidth*.195,innerHeight*.43,395)*.405;
    const top=panel.getBoundingClientRect().top+lift;
    const edge=journal.getBoundingClientRect().bottom+lift;
    offset=Math.max(0,Math.min(top-24,Math.ceil(edge-shore+10)));
  }
  if(lift!==offset){lift=offset;panel.style.setProperty('--rise',-offset+'px')}
}
function measureRail(){
  fitBridge();
  const box=rail.getBoundingClientRect(),style=getComputedStyle(tabs[0]);
  if(!box.width)return;
  const next=tabs.map(btn=>{
    const r=btn.getBoundingClientRect();
    return {x:r.left-box.left,y:r.top-box.top,width:r.width,height:r.height};
  });
  const arrangementKey=JSON.stringify([next,style.fontSize,style.letterSpacing,style.columnGap]);
  if(arrangementKey===arrangement)return;
  arrangement=arrangementKey;
  seats=next;
  rail.dataset.axis=seats[1].x>seats[0].x+1?'x':'y';
  imprint.style.fontSize=style.fontSize;imprint.style.letterSpacing=style.letterSpacing;
  imprint.style.columnGap=style.columnGap;
  seats.forEach((q,i)=>{
    const n=imprint.children[i];
    Object.assign(n.style,{top:q.y+'px',left:q.x+'px',width:q.width+'px',height:q.height+'px'});
  });
  seat(chapter,true);
  rail.classList.add('mounted');
}
if(typeof ResizeObserver==='function'){
  const watcher=new ResizeObserver(measureRail);
  watcher.observe(rail);watcher.observe(tabs[0]);watcher.observe($(".sign"));
}
window.addEventListener('resize',measureRail,{passive:true});
function paintNav(){
  let owned=0;
  tabs.forEach((btn,i)=>{
    const active=i===chapter,done=!!score(i);
    if(done)owned++;
    btn.setAttribute('aria-pressed',String(active));
    const hint=(active?'当前小巷，再按一次定位小使':'切换后从起点开始');
    btn.setAttribute('aria-label',stages[i].name+'，'+(done?'已通关':'未通关')+'，'+hint);
    btn.title=longName(stages[i])?stages[i].name+' · '+hint:hint;
    if(btn.hasAttribute('data-collected')!==done){
      for(const n of [btn,imprint.children[i]]){
        n.toggleAttribute('data-collected',done);
        n.querySelector('.roundel').innerHTML=done?icon('done'):sigil(i);
      }
    }
  });
  $('#seal-count').textContent=owned+' / '+stages.length;
  journal.setAttribute('aria-label','打开三巷灯册，已收集 '+owned+' 枚巷印');
  journal.toggleAttribute('data-complete',owned===stages.length);
  if(!seats.length)measureRail();
  else if(lastSeat!==chapter)seat(chapter);
  const best=score(chapter);
  $('#best').textContent=best?'最省 '+best.cost+' 油 · '+best.steps+' 步':'尚未通关';
}

// 按钮反馈不占用行走输入。反向连按从此刻角度接续，只有有效步数改变罗盘朝向。
const dial=$('.rose'),cradle=$('.pad'),feedbackJobs=new Map();
let bearing=0;
const cardinal={U:0,R:90,D:180,L:270};
function flourish(node,frames,ms,easing='cubic-bezier(.18,.68,.24,1)'){
  if(!node||reduced.matches||document.hidden||!node.animate)return;
  const old=feedbackJobs.get(node);
  if(old)old.cancel();
  const a=node.animate(frames,{duration:ms,easing});
  feedbackJobs.set(node,a);
  a.onfinish=a.oncancel=()=>{if(feedbackJobs.get(node)===a)feedbackJobs.delete(node)};
}
function steer(d){
  dial.toggleAttribute('data-point',!!d);
  if(!d)return;
  const turn=((cardinal[d]-bearing)%360+540)%360-180;
  bearing+=turn;
  dial.style.setProperty('--bearing',bearing+'deg');
}
function keyStroke(d,kind){
  const btn=cradle.querySelector('[data-dir="'+d+'"]');
  const [x,y]=commands[d];
  const blocked=kind==='blocked';
  const color=blocked?'#ffab86':kind==='water'?'#8ceeff':'#ffe4a0';
  const push=(i)=>x*i+'px '+y*i+'px';
  // 被挡时箭头向内退，可走时指向落点，暖金与水蓝对应两种消耗。
  flourish(btn.querySelector('.icon'),[
    {translate:'0 0',color},{translate:push(blocked?-3:3),color,offset:.29},
    {translate:push(blocked?1:-.6),offset:.64},{translate:'0 0'}
  ],blocked?185:220);
  flourish(btn,[{scale:'1',borderColor:color},{scale:'.917',borderColor:color,boxShadow:'inset 0 2px 7px #020f1e,0 0 0 1px '+color+',0 0 16px '+color+'77',offset:.22},
    {scale:'1.026',offset:.72},{scale:'1'}],205);
}
function actionTap(name){
  const node=$('.controls [data-action="'+name+'"]');
  flourish(node.querySelector('.icon'),[{rotate:'0deg'},{rotate:(name==='undo'?'-42deg':'-360deg'),offset:.54},{rotate:(name==='undo'?'0deg':'-360deg')}],name==='undo'?270:445);
  flourish(node,[{scale:'1'},{scale:'.945',borderColor:'#ffe9a9',offset:.25},{scale:'1'}],220);
}
function clearTaps(){
  for(const a of feedbackJobs.values())a.cancel();
  feedbackJobs.clear();
}
// 定位标记独立于寻路、撤销和物件层，任何一次操作都可以中断。
const finder=document.createElement('span');
finder.className='finder';finder.setAttribute('aria-hidden','true');
surface.append(finder);
let forget=0,note=null;
function dismissPin(restore=false){
  clearTimeout(forget);finder.classList.remove('show','locate');
  if(restore&&note&&$('#hint-text').textContent===note.label)feedback(note.text,note.tone);
  note=null;
}
function pinpoint(manual=false){
  dismissPin(true);
  if(!manual&&reduced.matches)return;
  finder.style.left=((s.x+.5)*100/rows[0].length)+'%';
  finder.style.top=((s.y+.5)*100/rows.length)+'%';
  finder.style.width=(100/rows[0].length)+'%';
  void finder.offsetWidth;
  finder.classList.add('show');finder.classList.toggle('locate',manual);
  if(manual){
    note={text:$('#hint-text').textContent,tone:$('#message').className,label:'小使在第 '+(s.y+1)+' 行、第 '+(s.x+1)+' 列。'};
    feedback(note.label,'good');
  }
  forget=setTimeout(()=>dismissPin(true),manual?2200:620);
}
function chapterCue(){
  pinpoint();
  if(ambientOn)flourish($('#tide-wash'),[{opacity:0,transform:'translateX(-86%)'},{opacity:.82,offset:.27},{opacity:0,transform:'translateX(102%)'}],495,'ease-out');
  flourish($('#title'),[{opacity:.42,translate:'0 5px'},{opacity:1,translate:'0 0'}],220);
  flourish($('.brand img'),[{rotate:'0deg'},{rotate:'-14deg',offset:.21},{rotate:'8deg',offset:.49},{rotate:'-3deg',offset:.76},{rotate:'0deg'}],380,'ease-in-out');
  flourish(plate.querySelector('i'),[{opacity:0,transform:'translateX(-110%)'},{opacity:1,offset:.43},{opacity:0,transform:'translateX(110%)'}],425);
}

function feedback(message,kind=''){
  $('#hint-text').textContent=message;
  $('#message').className=kind;
  $('#hint-more').hidden=message!==level.clue||!showFullClue();
}
// 用现有玩法页承载全文，避免长线索或续走按钮把方向键推到首屏之外。
function showFullClue(){
  return longName(level)||[...level.clue].length>17;
}
function shortLabel(){
  return longName(level)?'第'+numbers[chapter]+'巷':level.name;
}
function render(message,tone=''){
  // 快速撤销、重试和切巷不能留下上一个位置的补间。
  for(const node of [surface,$('#player'),$('#movement')])node?.getAnimations?.().forEach(a=>a.cancel());
  dismissPin();
  steer(s.heading);
  window.ink.clearEffects();
  window.ink.paint(rows,s,history);
  $('#count').textContent=history.length;
  $('#oil').textContent=s.oil;
  $('#max-oil').textContent='/ '+level.oil;
  const gauge=$('#gauge');
  gauge.setAttribute('aria-valuemax',level.oil);
  gauge.setAttribute('aria-valuenow',s.oil);
  $('#gauge div').style.width=100*s.oil/level.oil+'%';
  $('.fuel').classList.toggle('low',s.oil<=Math.max(5,level.oil*.2));
  $('#lit').textContent=s.lights+' / '+s.total;
  $('#key-status').textContent=s.key?'已取得':'未取得';
  $('#key-slot').classList.toggle('ready',s.key);
  $('#flames').classList.toggle('ready',s.total===s.lights);
  $('#tide').hidden=!rows.some(line=>/[HAB]/.test(line));
  $('#tide use').setAttribute('href','#gate-'+s.phase+'-open');
  $('#tide').title=s.phase==='A'?'青门开放，紫门关闭':'紫门开放，青门关闭';
  $('#phase').textContent=s.phase==='A'?'青门开':'紫门开';
  $('#phase').className=s.phase;
  const ready=s.key&&s.lights===s.total;
  const objective=s.ended?(ready&&rows[s.y][s.x]==='E'?'<span>灯火已送达。</span>':'<span>灯油已耗尽。</span>'):ready?'灯火已齐，<span>归舟亭</span>已开。':
    s.lights===s.total?'灯火齐了，去取<span>铜钥</span>。':
    s.key?'铜钥在手，还差 <span>'+(s.total-s.lights)+' 簇灯火</span>。':
    '取铜钥，集灯火，抵达<span>归舟亭</span>。';
  const goal=$('#objective');
  if(goal.innerHTML!==objective)goal.innerHTML=objective;
  surface.classList.toggle('home-ready',ready);
  $('.undo').disabled=history.length===0;
  // 路面代价也提供给触屏和辅助技术。当格子的结果还没触发，不提前扣油。
  for(const [d,[dx,dy]] of Object.entries(commands)){
    const btn=$('[data-dir="'+d+'"]');
    const tile=rows[s.y+dy]?.[s.x+dx];
    const name=({U:'上',R:'右',D:'下',L:'左'})[d];
    const preview=attempt(rows,s,d);
    const danger=!!(preview?.next?.ended&&!preview.won);
    const arrival=!!preview?.won;
    const cost=preview?.next?s.oil-preview.next.oil:0;
    const desc=!preview?'本局已结束':preview.reason||
      ((tile==='~'?'水洼，':tile==='H'?'潮铃，':'')+'消耗 '+cost+' 点灯油'+
       (arrival?'，送灯入亭':danger?'，油尽失败':tile==='H'?(s.phase==='A'?'，紫门开，青门闭':'，青门开，紫门闭'):''));
    btn.toggleAttribute('data-water',tile==='~');
    btn.toggleAttribute('data-drain',danger);
    btn.toggleAttribute('data-home',arrival);
    btn.setAttribute('aria-label','向'+name+'，'+desc);
  }
  feedback(message,tone);
}
// 临时保留一局，切换后新地图始终从起点开始。只有主动点击才会返回。
// 走出新一步、重来或刷新就释放，快照不写入 sessionStorage。
let pocket=null;
const resume=$('#resume');
function releasePocket(){
  pocket=null;
  resume.hidden=true;
  resume.textContent='';
}
function visit(index){
  if(index===chapter){pinpoint(true);return}
  if(!s.ended&&history.length){
    pocket={chapter,s,history};
    resume.textContent='续走'+shortLabel();
    resume.setAttribute('aria-label','恢复'+level.name+'第 '+history.length+' 步，余油 '+s.oil);
    resume.hidden=false;
  }
  start(index,null,true);
}
function resumeWalk(){
  if(!pocket||history.length||s.ended||dialog.open)return;
  const saved=pocket;
  start(saved.chapter,saved);
  tabs[chapter].focus({preventScroll:true});
}
function start(index,saved=null,visiting=false){
  cancelGesture();
  if(!visiting)releasePocket();
  if(dialog.open)dialog.close();
  const changing=!!level&&chapter!==index;
  clearTaps();
  chapter=index;
  level=stages[chapter];
  document.body.dataset.scene=String(chapter);
  rows=level.rows;
  history=[];
  s=initialState(level);
  if(saved){history=saved.history;s=saved.s}
  $('#number').textContent='第'+numbers[chapter]+'巷';
  $('#title').textContent=level.name;
  $('#title').toggleAttribute('data-long-name',longName(level));
  $('#surface').style.aspectRatio=rows[0].length+' / '+rows.length;
  window.ink.drawBase(rows,chapter);
  paintNav();
  render(saved?'已续走'+shortLabel()+'，回到第 '+history.length+' 步。':level.clue,saved?'good':'');
  if(changing)chapterCue();
}
// 单步撤销和从回看重走共用同一个还原动作，只保留目标步以前的栈。
function rewind(index){
  if(!Number.isInteger(index)||index<0||index>=history.length)return;
  cancelGesture();
  const once=history.length-index===1;
  tracing=null;
  if(dialog.open)dialog.close();
  s=history[index];
  history.length=index;
  actionTap("undo");
  const note=!index&&!once?level.clue:once?'已撤回一步，灯油、物件和门色一并复原。':
    '从第 '+index+' 步重走，余油 '+s.oil+'。';
  render(byPavilion()?'已撤销，归舟亭仍可入内。':note,'good');
}
function rollback(){
  rewind(history.length-1);
}
function stop(message){
  surface.getAnimations?.().forEach(a=>a.cancel());
  feedback(message,'warn');
  if(!reduced.matches&&typeof surface.animate==='function') surface.animate([{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:145});
}
// 只读本局和相邻四格。起步线索是地图输入，不在离开起点后反复指路。
function nextTo(symbol){
  return Object.values(commands).some(([dx,dy])=>rows[s.y+dy]?.[s.x+dx]===symbol);
}
function byPavilion(){return s.key&&s.lights===s.total&&nextTo('E')}
function travelHint(){
  if(byPavilion())return [s.oil===1?'最后一滴，正好入亭。':'归舟亭就在身旁，再走一步。','good'];
  if(s.oil<=3&&nextTo('~'))return ['再入水洼会耗尽余油。','warn'];
  if(s.oil<=5)return ['余油 '+s.oil+' 点，留意水洼的消耗。','warn'];
  if(s.key&&s.lights===s.total)return ['灯火已齐，循「归」字入亭。','good'];
  if(!s.key&&nextTo('K'))return ['铜钥就在身旁，取钥可开铜门。',''];
  if(nextTo('H'))return ['踏入潮铃，'+(s.phase==='A'?'紫门开、青门闭。':'青门开、紫门闭。'),''];
  if(!s.key&&nextTo('D'))return ['铜门还锁着，先找铜钥。',''];
  if(nextTo('~'))return ['水洼耗 3 点，石板耗 1 点。',''];
  if(s.lights===s.total)return ['灯火已齐，还缺一把铜钥。',''];
  if(s.key)return ['铜门已开，可穿门寻灯。',''];
  if(s.lights)return ['已收 '+s.lights+' 簇灯火，别忘了铜钥。',''];
  if(s.x===history[0]?.x&&s.y===history[0]?.y&&s.phase==='A')return [level.clue,''];
  return [rows.some(line=>line.includes('H'))?'踏铃换门，离开铃格不再次切换。':'留意金色足迹，撤销能取回灯油。',''];
}
function move(dir){
  if(document.hidden||dialog.open)return;
  cancelGesture();
  const step=attempt(rows,s,dir);
  if(!step)return;
  if(step.reason){
    keyStroke(dir,'blocked');dismissPin();return stop(step.reason);
  }
  const {next,tile,dx,dy,won}=step,previous=s;
  if(pocket)releasePocket();
  keyStroke(dir,tile==='~'?'water':'move');
  history.push(previous);
  s=next;
  const {x,y}=s,pickup=s.key!==previous.key||s.lights!==previous.lights;
  let message='',tone='';
  if(s.ended){
    message=won?'已抵达归舟亭。':'灯油耗尽。';tone=won?'good':'warn';
  }else if(tile==='K'&&pickup){
    message='铜钥到手，所有铜门已开启。';tone='good';
  }else if(tile==='L'&&pickup){
    message='收下一簇灯火，还差 '+(s.total-s.lights)+' 簇。';tone='good';
    if(s.lights===s.total)message=s.key?'灯火已齐，去亮着「归」字的亭子。':'灯火已齐，别忘了取铜钥。';
  }else if(tile==='H'){
    message=s.phase==='A'?'潮铃响，青门开启，紫门关闭。':'潮铃响，紫门开启，青门关闭。';tone='good';
  }else if(tile==='~'){
    message='淌过积水，水洼每格消耗 3 点灯油。';tone='warn';
  }else if(tile==='D')message='已穿过铜门，铜钥仍在身上。';
  else if(tile==='A'||tile==='B')message='已通过'+(tile==='A'?'青门。':'紫门。');
  if(!s.ended&&(!message||byPavilion()))[message,tone]=travelHint();
  if(!s.ended&&!byPavilion()&&'.S~'.includes(tile)){
    const loop=loopAt(s,history.length);
    if(loop){
      message='回到'+(loop.from?'第 '+loop.from+' 步的局面':'起点，局面未变')+'，绕行耗油 '+loop.used+'。';
      tone='warn';
    }
  }
  render(message,tone);
  if(!reduced.matches){
    window.ink.stride(dx,dy,s,history.length,tile==='~',s.face!==previous.face);
    if(won)window.ink.homecoming(x,y,ambientOn);
    else if(!s.ended){
      if(tile==='H'||s.key!==previous.key)window.ink.gateEcho(rows,s,tile,ambientOn);
      if(ambientOn&&(tile==='~'||pickup||tile==='H'))window.ink.spark(x,y,tile);
      if(ambientOn&&pickup)window.ink.carry(rows,s,tile==='K'?'#key-slot':'#flames');
    }
  }
  if(s.ended)finish(won);
}
// 取登记前的同巷最佳值。未通关或未保存的上局不参与比较。
function comparison(best){
  if(!best)return s.oil===0?'最后一滴灯油，正好送灯归舟。':'已送达 '+s.total+' 簇灯火，本巷纪录已登记。';
  const oil=level.oil-s.oil-best.cost,steps=history.length-best.steps;
  if(!oil&&!steps)return '耗油和步数均与最佳纪录相同。';
  const stride=(steps>0?'多走 ':'少走 ')+Math.abs(steps)+' 步';
  const fuel=(oil>0?'多耗 ':'省下 ')+Math.abs(oil)+' 点油';
  if(!oil)return '耗油相同，比原纪录'+stride+'。';
  if(!steps)return '步数相同，比原纪录'+fuel+'。';
  return '比原纪录'+stride+'，'+fuel+'。';
}
// 足迹由已走过的局面生成。只读取起点及有效移动，不计算或提示未来路线。
// 只有位置、钥匙、全部已收灯火和门相都相同，才能去掉这一段而不影响后续通行。
// 只取最近一次相同局面。各段可能重叠，不把它们的耗油相加。
function loopAt(point,i){
  for(let j=i-1;j>=0;j--){
    const prior=history[j];
    if(prior.key!==point.key||prior.lights!==point.lights)break; // 物件在有效路径上只增不减
    if(prior.x===point.x&&prior.y===point.y&&prior.phase===point.phase&&
      prior.taken.every(n=>point.taken.includes(n)))return {from:j,to:i,used:prior.oil-point.oil};
  }
  return null;
}
function ledger(){
  let wet=0;
  return history.concat(s).map((point,i)=>{
    const tile=rows[point.y][point.x],prev=i?history[i-1]:null;
    if(i&&tile==='~')wet++;
    const used=level.oil-point.oil,cost=prev?prev.oil-point.oil:0;
    const action=!prev?'起点':tile==='E'?'灯火归舟':tile==='~'?'趟过水洼':
      tile==='H'?'踏响潮铃':!prev.key&&point.key?'取到铜钥':prev.lights<point.lights?'收下灯火':
      ({A:'穿过青门',B:'穿过紫门',D:'穿过铜门'})[tile]||'走过石板';
    return {point,wet,used,extra:used-i,cost,action,loop:loopAt(point,i)};
  });
}
function lossNote(){
  const entries=ledger(),last=entries.at(-1);
  // 报告一段确实可以略过的回路。水耗已包含在该段代价里，不把两项相加。
  const loop=entries.map(e=>e.loop).filter(Boolean).sort((a,b)=>b.used-a.used)[0];
  const wet=last.wet?'踩水 '+last.wet+' 次，多耗 '+last.extra+' 点油。':'这次没踩水。';
  if(loop)return wet+(loop.from?'第 '+loop.from+' 步后':'从起点')+'绕回原地，用去 '+loop.used+' 油。';
  if(last.wet)return wet+'回看蓝圈，试着避开积水。';
  return wet+'回看取钥和收灯的位置，再试一次。';
}
let tracing=null;
function viewTrail(){
  if(!dialog.open||!dialog.matches('.success,.defeat'))return;
  const entries=ledger(),hasLoop=entries.some(e=>e.loop);
  const marks=entries.flatMap(({point},i)=>{
    const prev=entries[i-1]?.point;
    return prev&&(rows[point.y][point.x]==='H'||point.key!==prev.key||point.lights!==prev.lights)?[i]:[];
  });
  const jump=(hasLoop?'<button data-action="loop">查看绕路</button>':'')+
    (marks.length?'<button data-action="mark" aria-label="回看上一次取钥、收灯或踏铃">关键步</button>':'')||
    '<span>拖动查看每一步</span>';
  tracing={nodes:[...dialog.childNodes],kind:dialog.className,top:dialog.scrollTop,entries,marks};
  dialog.className='trace-page';
  delete dialog.dataset.arrival;
  dialog.innerHTML='<header class="trace-head"><h2 id="dialog-title">行路回看</h2><span>'+escape(level.name)+'</span>'+
    '<button data-action="rejoin" aria-label="退出回看">'+icon('close')+'</button></header>'+
    '<div class="trace-map" aria-hidden="true"><canvas></canvas><svg viewBox="0 0 '+(rows[0].length*72)+' '+(rows.length*72)+'"></svg></div>'+
    '<section class="trace-desk"><div class="travel-readout" aria-live="polite" aria-atomic="true">'+
    '<div class="travel-head"><strong id="trace-count"></strong><b id="trace-tile"></b></div>'+
    '<p id="dialog-description"></p><p id="trace-items"></p><p id="trace-loop"></p></div>'+
    '<div class="scrub"><button data-action="before" aria-label="回看上一步">'+icon('up')+'</button>'+
    '<input id="trace-range" type="range" min="0" max="'+history.length+'" value="'+history.length+'" step="1" aria-label="选择回看步数">'+
    '<button data-action="after" aria-label="回看下一步">'+icon('up')+'</button></div>'+
    '<div class="trace-ends"><button data-action="beginning">起点</button>'+jump+'<button data-action="end">末步</button></div>'+
    '<div class="trace-actions"><button data-action="revisit">从这步重走</button>'+
    '<button class="primary" data-action="rejoin">返回结算</button></div></section>';
  const sheet=$('.trace-map canvas'),ground=$('#streets canvas');
  sheet.width=ground.width;sheet.height=ground.height;
  sheet.getContext('2d').drawImage(ground,0,0);
  const range=$('#trace-range');
  range.addEventListener('input',()=>seek(+range.value));
  seek(history.length);
  dialog.scrollTop=0;
  range.focus({preventScroll:true});
}
function seek(index){
  if(!tracing)return;
  const end=tracing.entries.length-1,i=Math.max(0,Math.min(end,index));
  const {point,wet,extra,used,cost,action,loop}=tracing.entries[i],range=$('#trace-range');
  tracing.pending=null;
  const retry=$('[data-action="revisit"]');
  // 键盘还停在重走键时，移到末步会禁用该键。把焦点交给滑杆，仍可往回走。
  if(i===end&&document.activeElement===retry)range.focus({preventScroll:true});
  retry.disabled=i===end;
  retry.textContent='从这步重走';
  retry.classList.remove('confirm');
  retry.setAttribute('aria-label',i===end?'选择更早的一步即可重走':(i?'从第 '+i+' 步':'从起点')+'重走');
  range.value=i;
  range.style.setProperty('--played',100*i/end+'%');
  const counter='第 '+i+' / '+end+' 步',label=cost<3&&rows[point.y][point.x]==='~'?'水洼 · 实扣 '+cost:action+(i?'　−'+cost:'');
  $('#trace-count').textContent=counter;
  $('#trace-tile').textContent=label;
  $('#trace-tile').classList.toggle('wet',rows[point.y][point.x]==='~');
  $('#dialog-description').textContent='余油 '+point.oil+'　耗油 '+used+'　踩水 '+wet+' 次（多耗 '+extra+'）';
  $('#trace-items').textContent='灯火 '+point.lights+' / '+point.total+'　'+(point.key?'已取钥':'未取钥')+
    (rows.some(r=>r.includes('H'))?(point.phase==='A'?'　青门开':'　紫门开'):'');
  const compare=$('#trace-loop');
  compare.classList.toggle('found',!!loop);
  compare.textContent=loop?'回到'+(loop.from?'第 '+loop.from+' 步的局面':'起点')+'，绕行耗油 '+loop.used:
    i===end?'拖到之前的一步，可以改走别的路。':'金线是来路，蓝圈标出踩水处。';
  const milestone=$('[data-action="mark"]');
  if(milestone){
    const target=tracing.marks.filter(k=>k<i).at(-1)??tracing.marks.at(-1);
    const msg='回看第 '+target+' 步，'+tracing.entries[target].action;
    milestone.title=msg;milestone.setAttribute('aria-label',msg);
    milestone.textContent=tracing.marks.length===1?'关键步':'上一关键步';
  }
  const jump=$('[data-action="loop"]');
  if(jump)jump.textContent=!loop?'查看绕路':tracing.entries.filter(e=>e.loop).length>1?'下一处绕路':'看绕路前';
  range.setAttribute('aria-valuetext',counter+'，'+label+'，余油 '+point.oil);
  for(const [name,edge] of [['before',0],['after',end]]){
    const b=dialog.querySelector('[data-action="'+name+'"]');
    b.setAttribute('aria-disabled',String(i===edge));
  }
  window.ink.retrace($('.trace-map svg'),rows,tracing.entries,i);
}
function inspectLoop(){
  if(!tracing)return;
  const loops=tracing.entries.filter(e=>e.loop).map(e=>e.loop);
  const current=+$('#trace-range').value;
  const next=loops.find(e=>e.to>current)||loops[0];
  if(next){
    if(loops.length===1&&current===next.to)seek(next.from);
    else seek(next.to);
  }
}
// 查看时不改局面。明确选择并再次确认才回退，拖动、关闭或切到后台会取消确认。
function revisit(){
  if(!tracing)return;
  const i=+$('#trace-range').value;
  if(i<0||i>=history.length)return;
  if(tracing.pending===i){rewind(i);return}
  tracing.pending=i;
  const go=$('[data-action="revisit"]');
  go.classList.add('confirm');
  go.textContent='确认回退';
  go.setAttribute('aria-label','确认撤回 '+(history.length-i)+' 步');
  $('#trace-loop').textContent='将撤回 '+(history.length-i)+' 步，已有纪录保留。';
  $('#trace-loop').classList.add('found');
}
function inspectMark(){
  if(!tracing)return;
  const steps=tracing.marks,current=+$('#trace-range').value;
  const previous=steps.filter(i=>i<current).at(-1);
  if(steps.length)seek(previous??steps.at(-1));
}
function rejoin(){
  if(!tracing)return;
  const original=tracing;
  tracing=null;
  dialog.replaceChildren(...original.nodes);
  dialog.className=original.kind;
  dialog.dataset.arrival='instant';
  dialog.querySelector('.review-path').focus({preventScroll:true});
  dialog.scrollTop=original.top;
}
function finish(won){
  const best=score(chapter);
  const improved=won&&record();
  paintNav();
  // 小巷可以任意选。按更新后的有效纪录判定全通，序号只决定下一站。
  const last=chapter===stages.length-1;
  const cleared=stages.map((_,i)=>!!score(i));
  const complete=won&&cleared.every(Boolean);
  const title=!won?'灯油耗尽':complete?'三巷灯明':'灯火归舟';
  const note=won?comparison(best):lossNote();
  const medal=!won?'':!best?'初次通关':improved?'本巷新纪录':'保留原纪录';
  const progress=won?'<ol class="result-map" aria-label="三巷通关进度">'+stages.map((l,i)=>
    '<li class="'+(cleared[i]?'is-clear':'')+'"'+named(l)+'><span aria-hidden="true">'+
    (cleared[i]?icon('done'):numbers[i])+'</span><span class="progress-name">'+escape(l.name)+'</span>'+
    '<span class="result-state">'+(cleared[i]?'已通关':'未通关')+'</span></li>').join('')+'</ol>':'';
  dialog.className=won?'success':'defeat';
  dialog.dataset.arrival=reduced.matches?'instant':won?'lit':'dim';
  const crest=complete?'<div class="badge festival" aria-hidden="true">'+window.ink.etching(1,true,true)+'</div>':'<div class="badge">'+art(won?'pavilion':'lamp')+'</div>';
  dialog.innerHTML=crest+'<p class="result-level"'+named(level)+'><span class="result-name"><span>第'+numbers[chapter]+'巷　</span>'+escape(level.name)+'</span>'+(medal?'<span class="record-tag">'+medal+'</span>':'')+'</p>'+
    '<h2 id="dialog-title">'+title+'</h2><p class="result-note" id="dialog-description">'+note+'</p>'+progress+
    '<div class="result-stats"><div>步数<strong id="result-steps">'+history.length+'</strong></div><div>耗油<strong id="result-used">'+(level.oil-s.oil)+'</strong></div><div>剩余<strong id="result-left">'+s.oil+'</strong></div></div>'+
    (won?'<button class="primary" data-action="next">'+(last?'回到第一巷':'前往下一巷')+'</button>':'<button class="primary" data-action="undo">撤销一步</button>')+
    '<div class="result-actions">'+(won?'<button data-action="undo">撤销一步</button>':'')+'<button data-action="restart">本巷重来</button></div>'+
    '<button class="review-path" data-action="trace" aria-label="回看本局足迹">'+icon('steps')+'回看</button>'+
    (won?'<button class="read-seal" data-action="journal" aria-label="翻阅三巷灯册">'+icon('book')+'灯册</button>':'')+
    (!canStore&&won?'<p class="fine">此浏览器无法保存纪录，刷新后可能丢失。</p>':'');
  dialog.showModal();
  dialog.scrollTop=0;
}
// 灯册完全从本标签页内仍有效的纪录生成。翻页不调用 start，不保存另一套游戏状态。
const tales=[
  ['檐灯','灯铺的檐下挂满了写着姓氏的灯，只有最末一盏，纸面还是空的。','阿婆借你的火点亮纸灯，写下一个「归」字。她说，这盏留给赶不上末班船的人。'],
  ['潮声','潮水刚漫上第一层石阶。桥下系着一条船，篙头挂了一只小铜铃。','船夫把灯系上桥栏，轻轻碰响了篙头的铃。他放下刚收起的跳板，又等了一会儿。'],
  ['藤月','藤花垂到窗沿，一个小姑娘搬来板凳，踮起脚往河面上看。','小姑娘把灯举到窗前。桥下那只铜铃响了两声，船头站着她等了一晚的人。']
];
let pageIndex=0,folded=null;
function showJournal(){
  pointer=null;
  if(dialog.open&&!dialog.matches('.success'))return;
  if(dialog.open){
    // 从结算进入时保留原面板节点，返回不会再次登记成绩。
    folded={nodes:[...dialog.childNodes],top:dialog.scrollTop,focus:dialog.querySelector('[data-action="journal"]')};
  }else folded=null;
  const count=stages.filter((_,i)=>score(i)).length;
  const back=folded?'返回结算':'继续行路';
  dialog.className='journal-page';
  delete dialog.dataset.arrival;
  dialog.innerHTML='<div class="book-head"><h2 id="dialog-title">'+icon('book')+'三巷灯册</h2>'+
    '<span class="stamp-count">'+(count===stages.length?'三巷灯明':'巷印')+'　'+count+' / '+stages.length+'</span>'+
    '<button data-action="fold" aria-label="合上灯册">'+icon('close')+'</button></div>'+
    '<div class="leaf-tabs" role="group" aria-label="翻看小巷">'+stages.map((l,i)=>
      '<button data-action="leaf" data-page="'+i+'" aria-pressed="false"'+named(l)+'>'+sigil(i)+'<span class="leaf-name">'+escape(l.name)+'</span>'+
      (score(i)?'<span class="collected" aria-label="已收印">'+icon('done')+'</span>':'')+'</button>').join('')+
    '</div><div id="folio" aria-live="polite" aria-atomic="true"></div>'+
    '<button data-action="fold" class="primary">'+back+'</button>';
  turnLeaf(chapter);
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  dialog.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
}
function turnLeaf(i){
  if(!dialog.matches('.journal-page')||!stages[i])return;
  const best=score(i),fast=best&&quickest(best),t=tales[i],flow=i===pageIndex?0:i>pageIndex?1:-1;
  pageIndex=i;
  dialog.dataset.folio=i;
  for(const b of dialog.querySelectorAll('[data-page]'))b.setAttribute('aria-pressed',String(+b.dataset.page===i));
  if(dialog.open)dialog.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  const leaf=$('#folio');
  leaf.innerHTML='<div class="illustration '+(best?'lit':'unlit')+'">'+window.ink.etching(i,!!best)+'</div>'+
    '<div class="leaf-copy">'+
    '<div class="story-title"><h3>第'+numbers[i]+'章 · '+t[0]+'</h3><span class="paper-seal '+(best?'inked':'')+'">'+(best?'已收印':'待点亮')+'</span>'+
    (best?'<button data-action="compare" class="open-routes">'+icon('steps')+(best.quick?'路线对照':'个人足迹')+'</button>':'')+'</div>'+
    '<p id="dialog-description">'+t[1]+(best?'<span class="afterword">'+t[2]+'</span>':'')+'</p>'+
    (best?'<div class="honours"><p class="leaf-stat">'+icon('flask')+'<span><em>惜灯行者</em><small>最省油</small></span><b>'+best.steps+' 步　耗油 '+best.cost+'　剩余 '+(stages[i].oil-best.cost)+'</b></p>'+
          '<p class="swift">'+icon('steps')+'<span><em>疾行使者</em><small>最少步</small></span><b>'+fast.steps+' 步　耗油 '+fast.cost+'　剩余 '+(stages[i].oil-fast.cost)+'</b></p></div>':
          '<p class="leaf-stat">送灯入亭，收集这枚巷印，读完故事。</p>')+'</div>';
  if(flow&&dialog.open){
    for(const [n,amount] of [[leaf.querySelector('.illustration'),14],[leaf.querySelector('.leaf-copy'),8]]){
      flourish(n,[{opacity:.55,transform:'perspective(850px) translateX('+flow*amount+'px) rotateY('+flow*3+'deg)'},{opacity:1,transform:'perspective(850px) translateX(0) rotateY(0)'}],250);
    }
  }
}
// 灯册的两种个人成绩可来自同一次通关，此时只展示一条线。
// 保存灯页节点，从结算或别巷查看后仍能原路返回，焦点落回打开它的按钮。
let overlay=null;
function unfoldRoutes(){
  if(!dialog.matches('.journal-page'))return;
  const i=pageIndex,l=stages[i],best=score(i);
  if(!best)return;
  const pair=best.quick?[best,best.quick]:[best];
  const runs=pair.map(r=>replay(l,r));
  if(!runs.every(Boolean))return;
  const both=pair.length===2;
  overlay={nodes:[...dialog.childNodes],focus:dialog.querySelector('[data-action="compare"]'),top:dialog.scrollTop,i,runs,pair,selection:-1};
  dialog.className='trace-page route-page';
  const name=both?'路线对照':'个人足迹';
  const panel=(r,j)=>{
    const label=both?(j?'最少步':'最省油'):'双项纪录';
    const body='<span><i aria-hidden="true"></i>'+label+'</span><strong>'+r.steps+' 步 · '+r.cost+' 油</strong>'+
      '<small>踩水 '+runs[j].wet+' 次　余油 '+(l.oil-r.cost)+'</small>';
    return both?'<button data-action="line" data-run="'+j+'" class="path-stat" aria-pressed="false">'+body+'</button>':
      '<div class="path-stat solo">'+body+'</div>';
  };
  const selector=both?'<p class="path-tip">点一项单看路线，再点恢复对照。</p>':'';
  dialog.innerHTML='<header class="trace-head"><h2 id="dialog-title">'+name+'</h2><span>'+escape(l.name)+'</span>'+
    '<button data-action="leave-lines" aria-label="退出足迹图">'+icon('close')+'</button></header>'+
    '<div class="trace-map route-map" aria-hidden="true"><canvas></canvas><svg viewBox="0 0 '+(l.rows[0].length*72)+' '+(l.rows.length*72)+'"></svg></div>'+
    '<section class="trace-desk"><div class="path-stats">'+pair.map(panel).join('')+'</div>'+
    '<div class="path-explain"><p id="dialog-description" aria-live="polite" aria-atomic="true"></p>'+selector+'</div>'+
    '<button data-action="leave-lines" class="primary">返回灯册</button></section>';
  showLines(-1);
  dialog.scrollTop=0;
  (dialog.querySelector('[data-run]')||dialog.querySelector('.primary')).focus({preventScroll:true});
}
function showLines(j){
  if(!overlay)return;
  const {runs,pair,i}=overlay;
  if(j!==-1&&(!pair[j]||pair.length===1))return;
  const selected=overlay.selection===j?-1:j;
  overlay.selection=selected;
  for(const btn of dialog.querySelectorAll('[data-run]'))btn.setAttribute('aria-pressed',String(+btn.dataset.run===selected));
  const [best,fast]=pair;
  const details=n=>{
    const {wet,bells}=runs[n];
    return '走 '+pair[n].steps+' 步，'+(wet?'踩水多耗 '+2*wet+' 点油':'全程未踩水')+(bells?'，踏铃 '+bells+' 次':'')+'。';
  };
  const summary=!fast?'本次同时最省油、步数最少。'+details(0):
    selected===-1?'省油路线多走 '+(best.steps-fast.steps)+' 步，少踩 '+(runs[1].wet-runs[0].wet)+' 次水，省下 '+(fast.cost-best.cost)+' 点油。':
    (selected?'最少步':'最省油')+'路线'+details(selected);
  $('#dialog-description').textContent=summary;
  window.ink.comparePaths($('.route-map'),stages[i],i,runs,selected);
}
function closeRoutes(){
  if(!overlay)return;
  const back=overlay;
  overlay=null;
  dialog.replaceChildren(...back.nodes);
  dialog.className='journal-page';
  back.focus.focus({preventScroll:true});
  dialog.scrollTop=back.top;
}
function foldJournal(){
  if(!dialog.classList.contains('journal-page'))return;
  delete dialog.dataset.folio;
  if(folded){
    const original=folded;
    folded=null;
    dialog.replaceChildren(...original.nodes);
    dialog.className='success';
    dialog.dataset.arrival='instant';
    original.focus.focus({preventScroll:true});
    dialog.scrollTop=original.top;
  }else{
    dialog.close();
    dialog.replaceChildren();
    journal.focus({preventScroll:true});
  }
}

function showGuide(){
  pointer=null;
  const item=(image,title,body)=>'<div class="legend-item">'+art(image)+'<div><strong>'+title+'</strong><p>'+body+'</p></div></div>';
  dialog.className='instructions';
  delete dialog.dataset.arrival;
  const gate=(letter,kind)=>art('gate-'+letter+(s.phase===letter?'-open':'-closed'))+
    '<span>'+kind+'门'+(s.phase===letter?'开':'闭')+'</span>';
  const gates='<div class="gate-legend"><small>'+($('#tide').hidden?'后两巷初始':'当前')+'</small>'+
    gate('A','青')+gate('B','紫')+'</div>';
  const clue=showFullClue()?'<div class="full-clue"><strong>第'+numbers[chapter]+'巷 · '+escape(level.name)+'</strong><p>'+escape(level.clue)+'</p></div>':'';
  dialog.innerHTML='<div class="guide-title"><h2 id="dialog-title">雨巷行路诀</h2><button data-action="close" aria-label="关闭玩法">'+icon('close')+'</button></div>'+clue+
    '<p id="dialog-description" class="intro">带黄衣小使穿过雨巷。方向键、WASD、屏幕方向按钮、滑动或轻点相邻格都能走一步。再点当前巷名可找到小使，通关后可在灯册里收印。</p>'+
    item('light','收集灯火','每簇只收一次。屋顶是墙，路上的金点是足迹。')+
    item('brass-key','铜钥与铜门','取钥后所有铜门一起打开。过门后仍持有铜钥。')+
    item('water','留心灯油','通常一步耗 1，水洼耗 3。蓝色 −3 标记积水，红色「!」表示该步会油尽失败，「归」表示可以进亭。撞墙或闯闭门不耗油。')+
    item('tide-bell','潮铃换门','每次踏入铃格，青紫两色门互换。离开铃格不切换。')+
    gates+
    item('pavilion','归舟亭','集齐灯火并持钥才能入亭。最后一点灯油正好抵达也算赢。')+
    '<p class="fine">Z 撤销一步，R 本巷重来。切巷从起点开始，误切可在迈步或重来前点「续走」。<br>纪录先比耗油，再比步数。灯册也记个人最少步数，可看自己的通关路线。结算时可回看，选中较早的一步，点「从这步重走」并确认即可回退。<br>关闭环境动效可停下雨丝、浮光和待机动作。开启系统的「减少动态效果」后，移动会直接到位。</p>'+
    '<button data-action="close" class="primary">继续行路</button>';
  dialog.showModal();
  dialog.scrollTop=0;
}
// “环境动效”只管持续装饰。切换时不更新地图，不清历史，不取消当前迈步。
function updateMotion(){
  if(!ambientOn){
    window.ink.clearCarry();
    feedbackJobs.get($('#tide-wash'))?.cancel();
  }
  document.body.classList.toggle('still',!ambientOn);
  $('#motion').setAttribute('aria-pressed',String(ambientOn));
  $('#motion .switch-state').textContent=ambientOn?'开':'关';
  $('#motion').title='环境动效 · 雨丝、灯火浮动与待机。'+(reduced.matches?'系统已选择减少动态效果，移动即时到位。':'关闭后仍保留迈步动作。');
}
function clearFeedback(){
  clearTaps();dismissPin(true);
  plate.getAnimations?.({subtree:true}).forEach(a=>a.finish());
  for(const el of [surface,$('#movement'),...document.querySelectorAll('[data-dir]')]){
    el.getAnimations?.({subtree:true}).forEach(a=>{
      if(a.playState!=='finished'&&a.effect?.getTiming().iterations!==Infinity)a.cancel();
    });
  }
  window.ink.clearEffects();
}
reduced.addEventListener('change',()=>{
  ambientOn=reduced.matches?false:(ambientChoice??true);
  updateMotion();
  if(reduced.matches)clearFeedback();
});
function activate(btn){
  if(document.hidden||!btn||btn.disabled||btn.hidden||!btn.isConnected||btn.getAttribute('aria-disabled')==='true')return;
  // 触控滑动后的兼容点击不能越过已打开的弹窗。
  if(dialog.open&&!dialog.contains(btn))return;
  if(btn.dataset.dir)return move(btn.dataset.dir);
  switch(btn.dataset.action){
    case 'undo':rollback();break;
    case 'restart':start(chapter);actionTap('restart');break;
    case 'next':start((chapter+1)%stages.length);break;
    case 'chapter':visit(+btn.dataset.level);break;
    case 'resume':resumeWalk();break;
    case 'trace':viewTrail();break;
    case 'revisit':revisit();break;
    case 'mark':inspectMark();break;
    case 'loop':inspectLoop();break;
    case 'before':seek(+$('#trace-range').value-1);break;
    case 'after':seek(+$('#trace-range').value+1);break;
    case 'beginning':seek(0);break;
    case 'end':seek(history.length);break;
    case 'rejoin':rejoin();break;
    case 'journal':showJournal();break;
    case 'leaf':if(+btn.dataset.page!==pageIndex)turnLeaf(+btn.dataset.page);break;
    case 'fold':foldJournal();break;
    case 'compare':unfoldRoutes();break;
    case 'line':showLines(+btn.dataset.run);break;
    case 'leave-lines':closeRoutes();break;
    case 'guide':showGuide();break;
    case 'close':dialog.close();break;
    case 'motion':ambientChoice=ambientOn=!ambientOn;updateMotion();
      flourish($('#motion .switch-state'),[{scale:'.8'},{scale:'1.09',offset:.55},{scale:'1'}],196);break;
  }
}
// 滑动后的下一次触摸可能只有 pointerup 而无 click。抬手执行一次，
// 忽略同一次触摸生成的兼容点击，同时保留鼠标与键盘原生操作。
let press=null,recentTouch=null,mousePress=null;
function onButton(e,initial){
  return Math.hypot(e.clientX-initial.x,e.clientY-initial.y)<14&&
    document.elementFromPoint(e.clientX,e.clientY)?.closest('button')===initial.btn;
}
document.addEventListener('pointerdown',e=>{
  // 第二指落下时废弃整个手势。只忽略第二指，会把捏合当成第一指滑动。
  // 捕获阶段先清理旧输入，随后地图才能登记本次按下。
  cancelGesture();
  if(!e.isPrimary||e.button!==0||document.hidden)return;
  const btn=e.target.closest('button');
  if(e.pointerType!=='touch'){
    mousePress=btn?{btn,cancelled:false}:null;
    return;
  }
  press=btn?{btn,id:e.pointerId,x:e.clientX,y:e.clientY}:null;
},true);
document.addEventListener('pointermove',e=>{
  if(press&&e.pointerId===press.id&&!onButton(e,press))cancelGesture();
});
document.addEventListener('pointercancel',cancelGesture);
document.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch')return;
  if(!press||press.id!==e.pointerId){
    // 切出窗口、转屏或取消触点时，浏览器仍可能在抬手后合成一次 click。
    // 只去掉这次原生触摸的兼容事件，detail 为 0 的辅助技术和键盘操作照常。
    recentTouch={id:e.pointerId,time:performance.now(),btn:e.target.closest('button')};
    return;
  }
  const initial=press;
  press=null;
  recentTouch={id:e.pointerId,time:performance.now(),btn:initial.btn};
  // 触摸会隐式捕获指针。用抬手点真实命中的按钮，滑到邻签或空隙即取消。
  if(onButton(e,initial))activate(initial.btn);
});
// 触摸已在抬手时完成操作。随后合成的按下事件不能把焦点移到新出现的控件。
document.addEventListener('mousedown',e=>{
  if(e.sourceCapabilities?.firesTouchEvents&&recentTouch?.btn&&performance.now()-recentTouch.time<600)e.preventDefault();
});
document.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if(e.detail>0&&(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents))return;
  if(recentTouch&&e.detail>0&&performance.now()-recentTouch.time<600&&
    (e.pointerId===recentTouch.id||(btn===recentTouch.btn&&e.pointerType!=='mouse')))return;
  // 鼠标或笔按住按钮时可能已用键盘重来、撤销。只拦截旧按下产生的原生点击。
  if(e.detail>0&&mousePress){
    const old=mousePress;
    mousePress=null;
    if(old.cancelled&&old.btn===btn)return;
  }
  activate(btn);
});
document.addEventListener('keydown',event=>{
  if(document.hidden||event.altKey||event.metaKey||event.ctrlKey||event.isComposing)return;
  // 长按确认跨过弹窗关闭时，浏览器会把连发交给刚恢复焦点的按钮。
  if(event.repeat&&(event.key==='Enter'||event.key===' ')){event.preventDefault();return}
  if(dialog.open&&overlay){
    if(overlay.pair.length===2&&['ArrowLeft','ArrowRight','Home'].includes(event.key)){
      event.preventDefault();
      const j=event.key==='Home'?-1:event.key==='ArrowLeft'?0:1;
      if(j!==overlay.selection)showLines(j);
      if(j>=0)dialog.querySelector('[data-run="'+j+'"]').focus({preventScroll:true});
    }
    return;
  }
  if(dialog.open&&tracing){
    // 滑杆保留浏览器原生方向键和 Home / End。其他控件也能用左右键逐步查看。
    if(event.target!==$('#trace-range')&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
      event.preventDefault();
      seek(event.key==='Home'?0:event.key==='End'?history.length:+$('#trace-range').value+(event.key==='ArrowLeft'?-1:1));
    }
    return;
  }
  if(dialog.open&&dialog.classList.contains('journal-page')){
    const delta={ArrowLeft:-1,ArrowRight:1}[event.key];
    if(delta){
      event.preventDefault();
      if(!event.repeat){
        turnLeaf((pageIndex+delta+stages.length)%stages.length);
      }
    }
    return;
  }
  if(dialog.open&&dialog.classList.contains('instructions'))return;
  const k=event.key.length===1?event.key.toLowerCase():event.key;
  if(!(k in keys||k==='z'||k==='r'))return;
  event.preventDefault();
  if(event.repeat)return;
  if(k==='z')rollback();else if(k==='r'){start(chapter);actionTap('restart')}else move(keys[k]);
});
dialog.addEventListener('cancel',e=>{if(!dialog.classList.contains('instructions'))e.preventDefault();if(overlay)closeRoutes();else if(tracing)rejoin();else if(dialog.classList.contains('journal-page'))foldJournal()});
let pointer=null;
surface.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||dialog.open||s.ended)return;
  pointer={x:e.clientX,y:e.clientY,id:e.pointerId};
  surface.setPointerCapture(e.pointerId);
});
surface.addEventListener('pointercancel',()=>{pointer=null});
surface.addEventListener('pointerup',e=>{
  if(!pointer||e.pointerId!==pointer.id||dialog.open||s.ended)return;
  const rect=surface.getBoundingClientRect();
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  pointer=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))>=Math.max(13,rect.width/rows[0].length*.5)){
    move(Math.abs(dx)>Math.abs(dy)?(dx<0?'L':'R'):(dy<0?'U':'D'));return;
  }
  const x=Math.floor((e.clientX-rect.left)*rows[0].length/rect.width);
  const y=Math.floor((e.clientY-rect.top)*rows.length/rect.height);
  const dir=Object.keys(commands).find(k=>s.x+commands[k][0]===x&&s.y+commands[k][1]===y);
  if(dir)move(dir);else feedback('轻点相邻的一格，或朝想走的方向滑动。');
});
function cancelGesture(){
  pointer=null;
  if(mousePress)mousePress.cancelled=true;
  if(press)recentTouch={id:press.id,time:performance.now(),btn:press.btn};
  press=null;
}
window.addEventListener('blur',cancelGesture);
window.addEventListener('orientationchange',cancelGesture);
function rest(){
  document.body.classList.toggle('resting',document.hidden);
  if(document.hidden){
    cancelGesture();clearFeedback();
    if(tracing&&tracing.pending!=null)seek(+$('#trace-range').value);
  }
}
document.addEventListener('visibilitychange',rest);
rest();
updateMotion();
start(0);
})();

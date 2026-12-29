/* 本地游戏逻辑。每次成功移动产生一个完整的回退点，碰壁不入栈。 */
(() => {
'use strict';
const stages=window.RAIN_ALLEYS;
const $=q=>document.querySelector(q);
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dialog=$('#dialog');
const surface=$('#surface');
const commands={U:[0,-1],L:[-1,0],D:[0,1],R:[1,0]};
const keys={ArrowUp:'U',ArrowRight:'R',ArrowDown:'D',ArrowLeft:'L',w:'U',d:'R',s:'D',a:'L'};
const numbers=['一','二','三'];
const art=(name)=>'<svg aria-hidden="true" class="glyph" viewBox="-36 -36 72 72"><use href="#'+name+'"/></svg>';
const icon=name=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#'+name+'"/></svg>';
const bookKey='rain-alley.10182.moon.v1';
let chapter=0,level,rows,history=[],s,stored={},canStore=true;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let ambientChoice=null,ambientOn=!reduced.matches;
try{const value=JSON.parse(sessionStorage.getItem(bookKey)||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))stored=value}
catch{canStore=false}
function score(i){
  const l=stages[i],v=stored[l.id];
  return v&&v.map===JSON.stringify([l.rows,l.oil])&&Number.isInteger(v.cost)&&Number.isInteger(v.steps)&&
    v.steps>0&&v.steps<=v.cost&&v.cost<=l.oil?v:null;
}
// 只保存仍匹配当前地图的通关纪录。换图后再切回旧图，旧分数也不会复现。
function saveScores(){
  try{sessionStorage.setItem(bookKey,JSON.stringify(stored))}catch{canStore=false}
}
if(Object.keys(stored).length){
  const valid=Object.fromEntries(stages.flatMap((l,i)=>score(i)?[[l.id,score(i)]]:[]));
  if(Object.keys(valid).length!==Object.keys(stored).length){stored=valid;saveScores()}
}
function record(){
  const old=score(chapter);
  const spent=level.oil-s.oil;
  if(old&&(old.cost<spent||(old.cost===spent&&old.steps<=history.length)))return false;
  stored[level.id]={map:JSON.stringify([rows,level.oil]),cost:spent,steps:history.length};
  saveScores();
  return true;
}
function paintNav(){
  const focused=document.activeElement?.dataset?.level;
  $('#levels').innerHTML=stages.map((l,i)=>'<button data-action="chapter" data-level="'+i+'" aria-pressed="'+(chapter===i)+'"><span class="medal">'+
    (score(i)?icon('done'):numbers[i])+'</span>'+escape(l.name)+'</button>').join('');
  if(focused!==undefined)$('#levels').children[Number(focused)]?.focus({preventScroll:true});
  const best=score(chapter);
  $('#best').textContent=best?'最省 '+best.cost+' 油 · '+best.steps+' 步':'尚未通关';
}
function feedback(message,kind=''){
  $('#hint-text').textContent=message;
  $('#message').className=kind;
}
function render(message,tone=''){
  // 快速撤销、重试和切巷不能留下上一个位置的补间。
  for(const node of [surface,$('#player'),$('#movement')])node?.getAnimations?.().forEach(a=>a.cancel());
  $('#movement').replaceChildren();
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
  $('#tide').hidden=!rows.some(line=>line.includes('H'));
  $('#phase').textContent=s.phase==='A'?'青门开':'紫门开';
  $('#phase').className=s.phase;
  $('.undo').disabled=history.length===0;
  // 路面代价也提供给触屏和辅助技术。当格子的结果还没触发，不提前扣油。
  for(const [d,[dx,dy]] of Object.entries(commands)){
    const btn=$('[data-dir="'+d+'"]');
    const tile=rows[s.y+dy]?.[s.x+dx];
    const reason=blockReason(tile);
    const name=({U:'上',R:'右',D:'下',L:'左'})[d];
    const desc=reason||((tile==='~'?'水洼，消耗 3':'消耗 1')+' 点灯油');
    btn.toggleAttribute('data-water',tile==='~');
    btn.setAttribute('aria-label','向'+name+'，'+desc);
  }
  feedback(message,tone);
}
function start(index){
  if(dialog.open)dialog.close();
  chapter=index;
  level=stages[chapter];
  rows=level.rows;
  const symbols=rows.join(''),p=symbols.indexOf('S');
  history=[];
  s={x:p%rows[0].length,y:Math.floor(p/rows[0].length),oil:level.oil,key:false,taken:[],total:[...symbols].filter(x=>x==='L').length,lights:0,phase:'A',face:1,ended:false};
  $('#number').textContent='第'+numbers[chapter]+'巷';
  $('#title').textContent=level.name;
  $('#surface').style.aspectRatio=rows[0].length+' / '+rows.length;
  window.ink.drawBase(rows);
  paintNav();
  render(level.clue);
}
function rollback(){
  if(!history.length)return;
  if(dialog.open)dialog.close();
  s=history.pop();
  render('已撤回一步，灯油、物件和门色一并复原。','good');
}
function stop(message){
  surface.getAnimations?.().forEach(a=>a.cancel());
  feedback(message,'warn');
  if(!reduced.matches&&typeof surface.animate==='function') surface.animate([{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:145});
}
function blockReason(tile){
  if(!tile||tile==='#')return '屋墙挡路，换个方向。未耗灯油。';
  if(tile==='D'&&!s.key)return '铜门紧锁，先去取铜钥。';
  if((tile==='A'||tile==='B')&&s.phase!==tile)return (tile==='A'?'青':'紫')+'门已闭，踩响潮铃才能换色。';
  if(tile==='E'&&(!s.key||s.lights<s.total))return !s.key?'归舟亭尚未开门，先取铜钥。':'还差 '+(s.total-s.lights)+' 簇灯火，暂不能入亭。';
  return '';
}
function move(dir){
  if(dialog.open||s.ended||!commands[dir])return;
  const [dx,dy]=commands[dir];
  const x=s.x+dx,y=s.y+dy;
  const tile=rows[y]?.[x];
  const reason=blockReason(tile);
  if(reason)return stop(reason);
  if(!reduced.matches){
    const button=$('[data-dir="'+dir+'"]');
    button.animate?.([{backgroundColor:'#6e7160',transform:'translateY(2px)'},{backgroundColor:'#162a3d',transform:'none'}],{duration:130});
  }
  history.push(s);
  const cost=tile==='~'?3:1;
  s={...s,x,y,oil:Math.max(0,s.oil-cost),face:dx||s.face};
  let message='',tone='';
  const pos=y*rows[0].length+x;
  if(tile==='K'&&!s.key){
    s.key=true;message='铜钥到手，所有铜门已开启。';tone='good';
  }else if(tile==='L'&&!s.taken.includes(pos)){
    s.taken=s.taken.concat(pos);s.lights=s.taken.length;
    message='收下一簇灯火，还差 '+(s.total-s.lights)+' 簇。';tone='good';
    if(s.lights===s.total)message=s.key?'灯火已齐，去亮着「归」字的亭子。':'灯火已齐，别忘了取铜钥。';
  }else if(tile==='H'){
    s.phase=s.phase==='A'?'B':'A';
    message=s.phase==='A'?'潮铃响，青门开启，紫门关闭。':'潮铃响，紫门开启，青门关闭。';tone='good';
  }else if(tile==='~'){
    message='淌过积水，水洼每格消耗 3 点灯油。';tone='warn';
  }else if(tile==='D')message='已穿过铜门，铜钥仍在身上。';
  else if(tile==='A'||tile==='B')message='已通过'+(tile==='A'?'青门。':'紫门。');
  else if(s.oil<=5){message='只剩 '+s.oil+' 点灯油。可以撤销，另找近路。';tone='warn'}
  else if(s.lights===s.total&&s.key)message='已备齐灯火与铜钥，前往归舟亭。';
  else if(s.key)message='铜门已开。还要收集 '+(s.total-s.lights)+' 簇灯火。';
  else if(s.lights)message='已收 '+s.lights+' 簇灯火，接着寻找铜钥。';
  else message=level.clue;
  // 入亭判定在耗尽判定之前，允许最后一点灯油抵达。
  if(tile==='E'||s.oil===0){
    s.ended=true;
    render(tile==='E'?'已抵达归舟亭。':'灯油耗尽。',tile==='E'?'good':'warn');
    return finish(tile==='E');
  }
  render(message,tone);
  if(!reduced.matches){
    window.ink.stride(dx,dy,s,history.length,tile==='~');
    if(ambientOn&&(tile==='~'||tone==='good'||tile==='H'))window.ink.spark(x,y,tile);
  }
}
function finish(won){
  const improved=won&&record();
  paintNav();
  const last=chapter===stages.length-1;
  dialog.className=won?'success':'defeat';
  const title=won?(last&&stages.every((l,i)=>!!score(i))?'三巷灯明':'灯火归舟'):'灯油耗尽';
  dialog.innerHTML='<div class="badge">'+art(won?'pavilion':'lamp')+'</div><p class="result-level">第'+numbers[chapter]+'巷　'+escape(level.name)+'</p>'+
    '<h2 id="dialog-title">'+title+'</h2><p class="result-note">'+(won?(improved?'本巷新纪录，灯火已送达。':'灯火已送达，再试试更省油的路。'):'撤销上一步，或重走一条更省油的路。')+'</p>'+
    '<div class="result-stats"><div>步数<strong id="result-steps">'+history.length+'</strong></div><div>耗油<strong id="result-used">'+(level.oil-s.oil)+'</strong></div><div>剩余<strong id="result-left">'+s.oil+'</strong></div></div>'+
    (won?'<button class="primary" data-action="next">'+(last?'回到第一巷':'前往下一巷')+'</button>':'<button class="primary" data-action="undo">撤销一步</button>')+
    '<div class="result-actions">'+(won?'<button data-action="undo">撤销一步</button>':'')+'<button data-action="restart">本巷重来</button></div>'+
    (!canStore&&won?'<p class="fine">此浏览器无法保存纪录，刷新后可能丢失。</p>':'');
  dialog.showModal();
}
function showGuide(){
  const item=(image,title,body)=>'<div class="legend-item">'+art(image)+'<div><strong>'+title+'</strong><p>'+body+'</p></div></div>';
  dialog.className='instructions';
  dialog.innerHTML='<div class="guide-title"><h2 id="dialog-title">雨巷行路诀</h2><button data-action="close" aria-label="关闭玩法">'+icon('close')+'</button></div>'+
    '<p class="intro">带黄衣小使穿过雨巷。方向键、WASD、屏幕方向按钮、滑动或轻点相邻格都能走一步。</p>'+
    item('light','收集灯火','每簇只收一次。屋顶是墙，路上的金点是足迹。')+
    item('brass-key','铜钥与铜门','取钥后所有铜门一起打开。过门后仍持有铜钥。')+
    item('water','留心灯油','通常一步耗 1，水洼耗 3。方向按钮旁的蓝色 −3 表示下一格有水。撞墙或闯闭门不耗油。')+
    item('tide-bell','潮铃换门','每次踏入铃格，青紫两色门互换。离开铃格不切换。')+
    '<div class="gate-legend">'+art('gate-A-open')+'青门开　'+art('gate-B-closed')+'紫门闭</div>'+
    item('pavilion','归舟亭','集齐灯火并持钥才能入亭。最后一点灯油正好抵达也算赢。')+
    '<p class="fine">Z 撤销一步，R 本巷重来。切换小巷从头开始。纪录先比耗油，再比步数。<br>关闭环境动效可停下雨丝、浮光和待机动作。开启系统的「减少动态效果」后，移动会直接到位。</p>'+
    '<button data-action="close" class="primary">继续行路</button>';
  dialog.showModal();
  dialog.scrollTop=0;
}
// “环境动效”只管持续装饰。切换时不更新地图，不清历史，不取消当前迈步。
function updateMotion(){
  document.body.classList.toggle('still',!ambientOn);
  $('#motion').setAttribute('aria-pressed',String(ambientOn));
  $('#motion .switch-state').textContent=ambientOn?'开':'关';
  $('#motion').title='环境动效 · 雨丝、灯火浮动与待机。'+(reduced.matches?'系统已选择减少动态效果，移动即时到位。':'关闭后仍保留迈步动作。');
}
function clearFeedback(){
  for(const el of [surface,$('#movement'),...document.querySelectorAll('[data-dir]')]){
    el.getAnimations?.({subtree:true}).forEach(a=>{
      if(a.playState!=='finished'&&a.effect?.getTiming().iterations!==Infinity)a.cancel();
    });
  }
  $('#movement').replaceChildren();
}
reduced.addEventListener('change',()=>{
  ambientOn=reduced.matches?false:(ambientChoice??true);
  updateMotion();
  if(reduced.matches)clearFeedback();
});
function activate(btn){
  if(!btn||btn.disabled)return;
  if(btn.dataset.dir)return move(btn.dataset.dir);
  switch(btn.dataset.action){
    case 'undo':rollback();break;
    case 'restart':start(chapter);break;
    case 'next':start((chapter+1)%stages.length);break;
    case 'chapter':if(+btn.dataset.level!==chapter)start(+btn.dataset.level);break;
    case 'guide':showGuide();break;
    case 'close':dialog.close();break;
    case 'motion':ambientChoice=ambientOn=!ambientOn;updateMotion();break;
  }
}
// 滑动后的下一次触摸可能只有 pointerup 而无 click。抬手执行一次，
// 忽略同一次触摸生成的兼容点击，同时保留鼠标与键盘原生操作。
let press=null,recentTouch=null;
document.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||!e.isPrimary)return;
  const btn=e.target.closest('button');
  press=btn?{btn,id:e.pointerId,x:e.clientX,y:e.clientY}:null;
});
document.addEventListener('pointercancel',()=>{press=null});
document.addEventListener('pointerup',e=>{
  if(!press||press.id!==e.pointerId)return;
  const initial=press;
  press=null;
  recentTouch={id:e.pointerId,time:performance.now(),btn:initial.btn};
  if(Math.hypot(e.clientX-initial.x,e.clientY-initial.y)<14)activate(initial.btn);
});
document.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if(recentTouch&&e.detail>0&&performance.now()-recentTouch.time<600&&
    (e.pointerId===recentTouch.id||(btn===recentTouch.btn&&e.pointerType!=='mouse')))return;
  activate(btn);
});
document.addEventListener('keydown',event=>{
  if(event.altKey||event.metaKey||event.ctrlKey||event.isComposing)return;
  if(dialog.open&&dialog.classList.contains('instructions'))return;
  const k=event.key.length===1?event.key.toLowerCase():event.key;
  if(!(k in keys||k==='z'||k==='r'))return;
  event.preventDefault();
  if(event.repeat)return;
  if(k==='z')rollback();else if(k==='r')start(chapter);else move(keys[k]);
});
dialog.addEventListener('cancel',e=>{if(!dialog.classList.contains('instructions'))e.preventDefault()});
let pointer=null;
surface.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  pointer={x:e.clientX,y:e.clientY,id:e.pointerId};
  surface.setPointerCapture(e.pointerId);
});
surface.addEventListener('pointercancel',()=>{pointer=null});
surface.addEventListener('pointerup',e=>{
  if(!pointer||e.pointerId!==pointer.id)return;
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
function rest(){
  document.body.classList.toggle('resting',document.hidden);
  if(document.hidden){pointer=null;press=null;clearFeedback()}
}
document.addEventListener('visibilitychange',rest);
rest();
updateMotion();
start(0);
})();

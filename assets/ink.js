/* 雨巷 · 潮铃
   关卡固定坐标每格 72，绘景和操作共享同一格心。人物、建筑与道具均由本文件生成。
   地面与河岸只在换图或尺寸变化时绘制；步进时只移动独立图层。 */
(() => {
'use strict';
const $=s=>document.querySelector(s);
const N=72;
const use=(id,x=0,y=0)=>'<use href="#'+id+'" x="'+x+'" y="'+y+'"/>';
const group=(x,y,d,more='')=>'<g transform="translate('+x+' '+y+') '+more+'">'+d+'</g>';
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
function dice(seed){
  let m=seed|0;
  return (limit=1)=>{m=(Math.imul(m,1664525)+1013904223)>>>0;return limit*(m/4294967296)};
}
const gradient=(id,...colors)=>'<linearGradient id="'+id+'" x1="0" y1="0" x2=".24" y2="1">'+colors.map((v,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+v+'"/>').join('')+'</linearGradient>';
const halo=(id,color)=>'<radialGradient id="'+id+'"><stop stop-color="'+color+'" stop-opacity=".85"/><stop offset=".46" stop-color="'+color+'" stop-opacity=".33"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></radialGradient>';
const spot=(x,y,rx,ry,col)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+col+'"/>';
const shadow=spot(0,25,27,6,'#07182c44')+spot(0,25,22,4,'#08192766');
const ico=(id,inner)=>'<g id="'+id+'" stroke-linecap="round" stroke-linejoin="round">'+inner+'</g>';
const marks=[
 gradient('sun','#fff9be','#ffdf4e','#f39a19','#c45114'),
 gradient('wax','#fffbe0','#ffcd68','#bf5620'),
 gradient('rim','#fffbc1','#f7ca6f','#ae532d'),
 gradient('persimmon','#ffb74b','#f95223','#b3231e','#751926'),
 gradient('night','#346170','#132e48','#090f24'),
 gradient('honey','#fffab9','#ffb729','#ef5420'),
 gradient('blaze','#ffba34','#ff7a16','#bd2514'),
 gradient('jade','#e4ffdb','#5eeed3','#088f93','#146376'),
 gradient('mist','#c6ffff','#6adfde','#3f789d'),
 gradient('pool','#247891','#32bec7','#3196b1'),
 halo('ember','#ffb928'),halo('mint','#30fddc'),halo('pearl','#fff799'),halo('shine','#fffaff'),
 '<path id="glint" d="M0-6Q.5-.5 5 0Q.5.5 0 6Q-.5.5-5 0Q-.5-.5 0-6" fill="#fffbd2"/>'
].join('');
/* 送灯小使。大兜帽、朱红围巾、玉扣与六棱小灯，衣角和脚底投影落在格心下方。 */
const hood=ico('rain-hood',`
 <path d="M-23 2Q-24-7-19-14Q-22-25-21-30Q-12-29-7-24Q0-27 7-24Q14-30 19-31Q22-25 19-15Q27-3 21 5Q16 12 0 11Q-19 12-23 2Z" fill="url(#sun)" stroke="#2a1920" stroke-width="2.8"/>
 <path d="M-19-27Q-13-25-11-23L-17-18ZM17-27L12-23L17-19Z" fill="#c05b1c"/>
 <path d="M-21-6Q-19-18-7-22Q-1-24 5-21Q-7-21-16-6Z" fill="#fffda5"/>
 <path d="M-17 2Q-20-5-11-12Q-4-17 3-17Q16-17 20-5Q24 6 11 8Q-7 11-17 2Z" fill="#301c21" stroke="#ffbd33" stroke-width="1.2"/>
 <path d="M-15 0Q-13-12 4-13Q17-13 18-3Q20 6 5 7Q-10 8-15 0Z" fill="url(#night)"/>
 <path d="M-20-2Q-5-22 22-8Q19-12 16-13Q-5-24-20-5" fill="#bf6826"/>
 <path d="M-19-5Q-4-23 19-11" fill="none" stroke="#fffba1" stroke-width="2.1"/>
 <g fill="#fff7ad"><ellipse cx="-4.5" cy="-1.6" rx="2.1" ry="4.1"/><ellipse cx="10.5" cy="-2.5" rx="2.1" ry="4.1"/></g>
 <g fill="#ff9467"><ellipse cx="-10" cy="2" rx="2" ry="1"/><ellipse cx="15" cy="1" rx="2" ry="1"/></g>
`);
const outfit=`
 <g stroke="#301e27" stroke-width="2.5">
  <path class="scarf" d="M-13 13Q-20 16-30 11Q-28 16-22 19L-29 21Q-19 25-9 19" fill="url(#persimmon)"/>
  <path class="boot-a" d="M-11 16L-13 27Q-11 31-3 28L-2 18" fill="#552c25"/>
  <path class="boot-b" d="M4 17L3 28Q15 30 15 26L10 18" fill="#552c25"/>
  <path d="M-10 6Q-11 12-19 21Q-11 26-1 25L2 22L6 24Q12 24 15 21Q13 11 9 6" fill="url(#sun)"/>
  <path d="M-12 10Q-25 13-18 18L-11 16M9 9Q19 8 22 15L12 17" fill="url(#wax)"/>
 </g>
 <path d="M-12 21L-6 14L-8 21ZM4 14L8 21H5Z" fill="#fff998"/>
 <path d="M-14 6Q-8 18 11 13L12 6" stroke="#54232b" stroke-width="2" fill="url(#persimmon)"/>
 <path d="M-11 9Q-6 13 6 11" stroke="#ffb34d" fill="none" stroke-width="1.35"/>
 <circle cx="5" cy="13" r="2.2" fill="#5cf4d1" stroke="#6d3918"/>
 <use href="#rain-hood"/>
 <g class="hand-lamp">
 <path d="M20 14Q24 5 28 14" stroke="#351f22" fill="none" stroke-width="2"/>
 <path d="M19 13H29L32 18L29 25H20L17 18Z" fill="url(#honey)" stroke="#482027" stroke-width="2"/>
 <circle cx="24" cy="19" r="14" fill="url(#ember)"/>
 <rect x="21" y="15" width="6" height="8" rx="3" fill="#fffccc"/>
 <path d="M19 13H29M21 25H28M24 25V29" stroke="#632920" stroke-width="2"/>
 <path d="M22 27H26L27 31H21Z" fill="#ff562a"/>
 </g>
`;
const player=hood+ico('courier',shadow+outfit);
const light=ico('light',spot(0,23,16,4,'#94451c64')+`
 <path d="M-16 13C-24-2-6-8-4-27C1-26 9-16 9-7Q15-9 16-14C28 5 17 23 0 23Q-11 22-16 13Z" fill="url(#blaze)" stroke="#ffcf53" stroke-width="2"/>
 <path d="M-13 12C-19 1-4-5-4-20Q5-12 4 2Q10 0 13-7Q22 18 0 21Q-10 20-13 12" fill="#ffdd44"/>
 <path d="M-8 12C-9 6-1 4-1-6Q1-4 3 6Q6 5 8 2Q12 19 0 19Q-7 19-8 12" fill="#fffed0"/>
 <path d="M-20-16Q-21-21-18-24Q-15-21-20-16M19-20L21-27L23-23Z" fill="#ffd45d"/>
 <use href="#glint" x="-22" y="-8"/><use href="#glint" x="10" y="-22"/>
 `);
const key=ico('brass-key',shadow+`
 <g transform="rotate(41)" stroke-linejoin="round">
  <path d="M-5-7V28H4V24H11V17H5V14H11V8H4V-7Z" fill="url(#rim)" stroke="#5e2c19" stroke-width="3"/>
  <path d="M-2-6V25M1 11H8M2 19H8" stroke="#fff9aa" stroke-width="2.4"/>
  <path d="M0-32Q5-32 8-27Q15-27 15-20Q20-14 15-8Q15-2 8-2Q0 7-8-2Q-15-2-15-8Q-20-15-15-20Q-15-27-8-27Q-5-32 0-32Z" fill="url(#rim)" stroke="#63321c" stroke-width="2.2"/>
  <circle cy="-15" r="10" fill="#9b511c" stroke="#fff2a2" stroke-width="2"/>
  <path d="M0-23L8-15L0-7L-8-15Z" fill="url(#jade)" stroke="#4c3522" stroke-width="1.5"/>
  <path d="M-6 2H6" stroke="#ffe993" stroke-width="3"/>
 </g><use href="#glint" x="18" y="-23"/>
 `);
const bell=ico('tide-bell',shadow+`
 <circle cy="-23" r="6" fill="none" stroke="#fff193" stroke-width="4"/>
 <path d="M-22 10Q-14 6-14-8Q-13-19 0-19Q13-19 14-8Q14 5 22 10V14H-22Z" fill="url(#rim)" stroke="#46283a" stroke-width="2.5"/>
 <path d="M-12 4Q-11-13-6-14Q-9-10-8 4" fill="#fff9c1"/>
 <path d="M-20 10H20M-14-6H14" stroke="#fff0a6" stroke-width="2"/>
 <path d="M0-6L5 0L0 6L-5 0Z" fill="#802b1e"/>
 <circle cy="17" r="4" fill="#ffcd5d" stroke="#71421e"/>
 <path d="M-3 21L-6 31L0 28L6 31L3 21Z" fill="#78ffdc" stroke="#154346" stroke-width="1.6"/>
 <path d="M-22-13Q-28-6-24 2M-27-18Q-35-7-31 6M22-13Q28-6 24 2M27-18Q35-7 31 6" fill="none" stroke="#acfff2" stroke-width="3"/>
 `);

const lamp=ico('lamp',`
 <path d="M-8-20Q0-33 8-20M-10-22H10L13-16H-13Z" fill="url(#rim)" stroke="#622923" stroke-width="1.7"/>
 <path d="M-19-10Q-16-18 0-18T19-10Q23 3 17 11Q10 16 0 16T-17 11Q-23 3-19-10Z" fill="url(#persimmon)" stroke="#532238" stroke-width="2"/>
 <ellipse cy="-1" rx="13" ry="17" fill="url(#honey)"/><ellipse cy="-1" rx="6" ry="16" fill="#fff29f"/>
 <path d="M-12-17H12M-14 13H14" fill="none" stroke="#fee190" stroke-width="2"/>
 <path d="M-10 16H10V20H-10Z" fill="url(#rim)" stroke="#712a17"/>
 <path d="M0 20V24M-1 23L-5 31M1 23L5 31M0 23V32" fill="none" stroke="#f56127" stroke-width="2.4"/>
 `);
const pavilion=ico('pavilion',shadow+`
 <path d="M-30 27H30L25 21H-25Z" fill="#ffe789" stroke="#3d262b" stroke-width="2"/>
 <rect x="-22" y="-9" width="44" height="31" fill="#88202a" stroke="#31162d" stroke-width="3"/>
 <g fill="#e44125" stroke="#ff9f44" stroke-width="1.4">
  <rect x="-22" y="-6" width="6" height="28"/><rect x="16" y="-6" width="6" height="28"/>
 </g>
 <path d="M-33-20Q-20-14-5-28Q0-33 5-28Q20-14 33-20Q30-10 24-8H-24Q-30-10-33-20Z" fill="url(#persimmon)" stroke="#62232a" stroke-width="3"/>
 <path d="M-33-21Q-23-14-4-29L0-31L4-29Q22-14 33-21M-26-9H26" stroke="#fff19a" fill="none" stroke-width="2.5"/>
 <path d="M-30-9Q-27 2-23 1H23Q27 2 30-9Z" fill="url(#rim)" stroke="#5d2725" stroke-width="1.4"/>
 <path d="M-13-5H13V20H-13Z" stroke="#ffe798" fill="#852732" stroke-width="2"/>
 <path d="M-9 1V10M-5-1V10Q-5 15-9 17M0 0H9V16M0 8H9M0 16H9" stroke="#fff4bc" stroke-width="3.1" fill="none"/>
 <path d="M-27 0V4M27 0V4" stroke="#542d39" stroke-width="2"/>
 <g fill="url(#honey)" stroke="#7c2f1c" stroke-width="1.8"><ellipse cx="-27" cy="8" rx="4.5" ry="6"/><ellipse cx="27" cy="8" rx="4.5" ry="6"/></g>
 <path d="M-11 23H10M-13 27H14" stroke="#92352b" stroke-width="2"/>
 <circle cy="-31" r="3" fill="#fff392"/>
 `);
const water=ico('water',`
  <path d="M-28-16Q-4-27 20-18Q33-14 31 5Q30 26 2 24L-20 22Q-40 14-28-16" stroke="#9dfaff" stroke-width="2" fill="url(#pool)"/>
  <g fill="none" stroke="#c6ffff" stroke-width="2"><ellipse rx="18" ry="6" cy="4"/><ellipse rx="7" ry="2" cy="4"/><path d="M0-10V-16M0-2V-3M-28 12H-10M13-12H25"/></g>
 `);
let gates='';
for(const [letter,deep,middle,edge,light] of [
  ['A','#103d44','#0a9184','#53efd0','#ebffe4'],
  ['B','#2e1946','#8c41b0','#dc97ff','#fff1ff'],
  ['D','#502424','#a74721','#f6aa3c','#ffed9b']
]){
 const gem=letter==='D'?`<path d="M-6 0V-5A6 6 0 0 1 6-5V0" stroke="#ffefb4" fill="none" stroke-width="4"/><rect x="-10" y="-2" width="20" height="14" rx="3" fill="url(#rim)" stroke="#482328" stroke-width="1.7"/><path d="M0 3V7" stroke="#5a2925" stroke-width="3.5"/>`:'<path d="'+(letter==='A'?'M0-10L11 8H-11Z':'M0-11L10 0L0 11L-10 0Z')+'" stroke="'+light+'" stroke-width="3.9" fill="'+middle+'"/>';
 const post=(x)=>'<g transform="translate('+x+',0)"><rect x="-5" y="-22" width="10" height="48" fill="'+middle+'" stroke="#101b2c" stroke-width="2"/><path d="M-3-20V24M-5-14H5M-5 16H5" fill="none" stroke="'+edge+'" stroke-width="2.4"/><path d="M-7-17H7V-23L0-30L-7-23ZM-7 26H7L5 19H-5Z" fill="'+deep+'" stroke="'+edge+'" stroke-width="1.8"/><path d="M-2-22H2" stroke="'+light+'" stroke-width="3"/></g>';
 for(const open of [true,false]){
  const doors=(!open?'<rect x="-23" y="-21" width="46" height="44" rx="2" fill="'+deep+'" stroke="#101829" stroke-width="2"/>'+
    rep(6,j=>'<path d="M'+(j*7-18)+'-18V21" stroke="'+middle+'" stroke-width="4"/>')+
    '<path d="M-25-18H25M-24-11H24M-23 14H23M-25 21H25" stroke="'+edge+'" stroke-width="2.2"/>'+
    '<rect x="-21" y="-16" width="42" height="33" fill="none" stroke="'+deep+'" stroke-width="4"/>'+
    '<circle cy="1" r="16" stroke="'+edge+'" stroke-width="1.8" fill="'+deep+'"/>'+gem :
   '<path d="M-20 23H20" stroke="'+edge+'" opacity=".7" stroke-width="2"/>'+
    (letter==='D'?'':'<path d="M-24-20H24" stroke="'+deep+'" stroke-width="4"/><g transform="translate(0,-20) scale(.85)"><circle r="15" fill="'+deep+'"/>'+gem+'</g>'));
  gates+=ico('gate-'+letter+(open?'-open':'-closed'),shadow+doors+post(-25)+post(25));
 }
}
$('#ink').innerHTML='<defs>'+marks+player+light+key+bell+lamp+pavilion+water+gates+'</defs>';
/* 可复用的绘景笔刷。所有随机落笔都固定种子，角色不移动时不重画底图。 */
function paper(width,height,ratio,seed){
 const canvas=document.createElement('canvas');
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
 const c=canvas.getContext('2d'),r=dice(seed);
 c.scale(canvas.width/width,canvas.height/height);
 c.lineCap='round';c.lineJoin='round';
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 function mix(g,cols){cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
 const fade=(x,y,a,b,...cols)=>mix(c.createLinearGradient(x,y,a,b),cols);
 function shape(d,col,stroke,weight=1){
   const p=typeof d==='string'?new Path2D(d):d;
   if(col){c.fillStyle=col;c.fill(p)}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=weight;c.stroke(p)}
 }
 function poly(points,col,stroke,lw=1){
   const a=new Path2D();a.moveTo(points[0],points[1]);
   for(let i=2;i<points.length;i+=2)a.lineTo(points[i],points[i+1]);
   if(col)a.closePath();shape(a,col,stroke,lw);
 }
 const line=(x,y,a,b,col,w=1)=>poly([x,y,a,b],null,col,w);
 function ellipse(x,y,rx,ry,col,ang=0,stroke,weight=1){
   if(!(rx>0&&ry>0))return;
   const p=new Path2D();p.ellipse(x,y,rx,ry,ang,0,Math.PI*2);shape(p,col,stroke,weight);
 }
 function shine(x,y,rad,col,vertical=1,hot=false){
   c.save();c.translate(x,y);c.scale(1,vertical);
   if(hot)c.globalCompositeOperation='screen';
   const g=c.createRadialGradient(0,0,0,0,0,rad);
   g.addColorStop(0,col);g.addColorStop(.43,col.slice(0,7)+Math.round(parseInt(col.slice(7)||'ff',16)*.38).toString(16).padStart(2,'0'));g.addColorStop(1,col.slice(0,7)+'00');
   rect(-rad,-rad,rad*2,rad*2,g);c.restore();
 }
 function local(x,y,fn,scale=1,ang=0){
   c.save();c.translate(x,y);c.rotate(ang);c.scale(scale,Math.abs(scale));fn();c.restore();
 }
 function grain(amount){
   const noise=dice(seed+303),im=c.getImageData(0,0,canvas.width,canvas.height),d=im.data;
   for(let i=0;i<d.length;i+=4){
     const a=noise(amount)-amount*.49;d[i]+=a;d[i+1]+=a;d[i+2]+=a;
   }c.putImageData(im,0,0);
 }
 return {canvas,c,r,rect,fade,shape,poly,line,ellipse,shine,local,grain};
}

/* 城中行路。先铺湿石板，再按地图相邻关系铺瓦和木构。墙的暗部与路面的亮部独立控制。 */
function atlas(rows){
 const W=rows[0].length*N,H=rows.length*N;
 const act=rows.some(l=>l.includes('H'))?(rows.some(l=>l.split('L').length>2)||rows.join('').split('L').length===4?2:1):0;
 const p=paper(W,H,1.5,61031+act*109);
 const {canvas,c,r,rect:b,fade,shape,poly,line:l,ellipse:e,shine,local,grain}=p;
 const wall=(x,y)=>rows[y]?.[x]==='#';
 const tiles=fn=>rows.forEach((row,j)=>[...row].forEach((t,i)=>fn(i,j,t,i*N,j*N)));
 const int=n=>Math.floor(r(n));
 const plum=act===0?['#883544','#b44447','#e96e53','#ffad72']:act===1?['#64516b','#95597e','#c38298','#f2afbd']:['#995677','#d58091','#ffbcc0','#ffe0bd'];
 const leaf=act===0?['#0c2c38','#124346','#286454','#649260']:act===1?['#112a40','#234461','#286570','#4c9682']:['#10253c','#274065','#4d5e83','#5d9a97'];
 const wet=[['#749fa7','#507d91','#8fbab5'],['#82aabc','#5a809e','#93bfce'],['#92a3b7','#606e96','#b3c3dd']][act];
 b(0,0,W,H,'#0c2130');
 function slab(x,y){
   const ar=1+r(3),a=1+r(3);
   b(0,0,N,N,wet[1]);
   const st=new Path2D();st.roundRect(1,1,N-2,N-2,[ar,a,3,2]);
   shape(st,fade(0,0,N*r(),N,wet[0],wet[2],wet[0]),'#2c515e',1.5);
   c.save();c.clip(st);
   const flip=r(5);
   if(flip<2){
     const sep=flip<1?23:48;
     l(0,sep,72,sep-.5,'#34536077',1.8);l(0,sep+1,72,sep+1,'#d3f1e1a3',1.3);
     const m=21+r(29);l(m,sep,m,flip<1?0:72,'#4669769a',1.6);l(m+1,sep,m+1,flip<1?0:72,'#cbe3db70',1.2);
   }
   for(let i=0;i<23;i++){
     const a=r(72),d=r(72);
     e(a,d,r(25)+7,r(1.5)+.2,r()<.6?'#274a6915':'#e3ffc915',r(.4)-.23);
   }
   if(!int(4)){
     const a=15+r(40);
     poly([a,71,a-3,63,a+3,59,a+1,54,a+7,46],null,'#24445a70',1.6);
     l(a+3,59,a+12,57,'#24445a77');l(a-2,64,a+3,60,'#d9efcf8a');
   }
   for(let i=0;i<35;i++)e(r(72),r(72),r(2)+.25,r(1),r()<.5?'#113b5526':'#e7fff036',r());
   // 靠墙处是反光与潮渍。格线在长路的中间始终保留。
   if(wall(x,y-1))b(0,0,72,25,fade(0,0,0,25,'#071a36dd','#06173552','#0a335000'));
   if(wall(x,y+1))b(0,60,72,12,fade(0,60,0,72,'#0b284000','#19325368'));
   if(wall(x-1,y))b(0,0,15,72,fade(0,0,15,0,'#03254088','#12284700'));
   if(wall(x+1,y))b(57,0,15,72,fade(57,0,72,0,'#12284700','#03254063'));
   if(r()<.36){
     const a=14+r(37),d=10+r(50);
     for(let j=0;j<6;j++)l(a+r(15)-9,d+j*1.1,a+r(14),d+j*1.1,'#e5fff165',r(1.8));
   }
   c.restore();
   if(rows[y][x]==='S'){
     const diamond=k=>poly([36,36-k,36+k,36,36,36+k,36-k,36],null,'#40657495',2);
     diamond(17);diamond(12);e(36,36,5,5,'#58808d');
   }
   if(r()<.45){
     const X=int(2)?9:61,Y=r(60)+6;
     for(let j=0;j<1+int(4);j++)e(X+r(10)-5,Y+r(12)-6,1+r(3),.5+r(1.2),plum[1+int(3)],r(3));
   }
 }
 function pond(x,y){
   const up=rows[y-1]?.[x]==='~',right=rows[y]?.[x+1]==='~',down=rows[y+1]?.[x]==='~',left=rows[y]?.[x-1]==='~';
   const pool=new Path2D();pool.roundRect(left?-3:1,up?-3:1,70+(right?4:0)+(left?4:0),70+(down?4:0)+(up?4:0),[up||left?0:10,up||right?0:12,right||down?0:8,left||down?0:12]);
   c.save();c.beginPath();c.rect(0,0,72,72);c.clip();shape(pool,fade(0,0,12,74,'#134065','#196e93','#229fba','#358fa2'),'#1c425a',3.5);c.clip(pool);
   for(let i=0;i<26;i++){
     const yy=4+r(67),xx=r(90)-12;
     l(xx,yy,xx+4+r(20),yy+.6,r()<.5?'#94ffff4f':'#13477340',r(1.6)+.5);
   }
   if(!up){
     shape('M-4 10Q14 4 36 8T80 6',null,'#53e3ec',1.6);
     for(let i=0;i<8;i++)b(r(62),8+r(5),1+r(8),.8,'#86ffff9f');
   }
   if(!down)shape('M-3 66Q9 63 18 66T39 65T76 64',null,'#b1fff8',2);
   if(!left)l(3,13,3,60,'#b1fffb66',2);
   if(!right)l(68,8,69,63,'#b1fffb94',1.8);
   shine(32,39,36,'#37ddff5e',.7,true);
   const a=25+r(20),d=25+r(20);
   e(a,d,19,6.5,null,0,'#a7fffe',2);
   e(a,d,8.4,2.2,null,0,'#defffc',1.6);
   shape('M'+(a-25)+' '+(d+2)+'q6 10 30 9',null,'#68eefe',1.3);
   e(a+1,d-7,1.5,3,'#f2ffff');e(a-2,d-16,1.5,1.5,'#fff');e(a+3,d-21,1,1,'#fff');
   for(let j=0;j<3;j++)e(10+r(52),49+r(9),r(4)+2,1.6,'#edb465',r(1.8)-.9);
   if(left)l(0,0,0,72,'#adf3e688',2);if(up)l(0,0,72,0,'#adf3e688',2);
   c.restore();
 }
 tiles((x,y,t,X,Y)=>{if(t!=='#')local(X,Y,()=>{slab(x,y);if(t==='~')pond(x,y)})});
 const shops=[],gardens=[],lamps=[];
 // 屋面自前向后有两坡，坡脚的圆瓦头和飞檐接住月光。
 function roof(len,vertical,kind){
   let top=kind===1?14:4,front=vertical?65:kind===2?47:53;
   const mid=vertical?33:kind===1?29:21;
   const tilt=a=>Math.pow(Math.max(0,1-Math.min(a,len-a)/30),2)*6;
   b(0,0,len,72,'#152637');
   b(0,front,len,72-front,fade(0,front,0,72,'#0b1526','#462831','#1e1b2b'));
   if(vertical){b(0,0,len,8,'#1f3141');b(0,64,len,8,'#162336')}
   const sky=act===2?'#657294':'#527680',high=act===2?'#929fc9':'#84abb2';
   const m=Math.max(4,Math.round(len/8.2)),w=len/m;
   for(let i=0;i<m;i++){
     const x=i*w,h=tilt(x),h2=tilt(x+w),col=r()<.26?'#27465b':'#22334c';
     const rear=mid-h;
     poly([x,top-h,x+w,top-h2,x+w,mid-h2+1,x,rear+1],fade(0,top-h,0,rear,sky,col,'#102137'));
     poly([x,mid-h,x+w,mid-h2,x+w,front-h2,x,front-h],fade(0,mid-h,0,front-h,'#09182a',col,'#315168',col));
     l(x,top-h,x,front-h,'#08172ae6',2);
     l(x+1,top-h,x+1,mid-h-1,sky,1.45);
     l(x+1,mid-h+4,x+1,front-h-2,sky,1.5);
     for(let yy=mid+10;yy<front-2;yy+=9){
       l(x+1,yy-h,x+w-2,yy-h2,'#0e2337',1.5);
       l(x+1,yy-h+1,x+4,yy-h+.5,'#6d91aa7d',.8);
     }
     e(x+w/2,front-h-1,w*.52,3.3,'#102133');
     e(x+w/2,front-h-2,w*.38,2.2,sky);e(x+w/2,front-h-1,1.6,1.5,col);
     if(!int(3))l(x+2,front-h-4,x+3,front-h-4,high,1.2);
   }
   for(const [dy,col,w] of [[4,'#0b1829',6],[0,'#0c2133',7],[-2,sky,4],[-3,high,1.25],[1,'#28415b',3]]){
     shape('M1 '+(mid+dy-6)+'Q15 '+(mid+dy)+' '+(len/2)+' '+(mid+dy)+'T'+(len-1)+' '+(mid+dy-6),null,col,w);
   }
   for(let x=10;x<len-3;x+=18){
     const y=mid-tilt(x);l(x,y-3,x+.3,y+3,'#132a40',1.6);l(x+2,y-3,x+2,y-.2,'#769da9',1.2);
   }
   for(const a of [0,len]){
     local(a,mid-6,()=>{
       shape('M0-8Q3-7 8 0L21 5L5 6Q0 4 0-8','#456879','#162538',2.2);
       shape('M1-7Q4-1 16 3',null,'#b0b9a1',1.6);
       e(3,0,2.5,2.5,'#c7955a');
     },a?-1:1);
   }
   if(!vertical){
     for(let i=5;i<len-1;i+=22)b(i,front+3,3,11,'#502d2f');
     l(1,front+4,len-1,front+4,'#734036',2);
     l(2,69,len-2,69,'#653637',1.5);
   }
 }

 // 一整条屋檐只画一次。纵向窄墙先画，交点由横向瓦檐盖上。
 function across(x,y){return wall(x,y)&&(wall(x-1,y)||wall(x+1,y)||(!wall(x,y-1)&&!wall(x,y+1)))}
 tiles((x,y,t,X,Y)=>{
   if(t!=='#'||across(x,y)||wall(x,y-1)&&!across(x,y-1))return;
   let len=1;while(wall(x,y+len)&&!across(x,y+len))len++;
   const gutter=wall(x,y-1)?16:0,tail=wall(x,y+len)?16:0;
   local(X+N,Y-gutter,()=>roof(len*N+gutter+tail,true,0),1,Math.PI/2);
 });
 tiles((x,y,t,X,Y)=>{
   if(!across(x,y)||across(x-1,y))return;
   let count=1;while(across(x+count,y))count++;
   local(X,Y,()=>roof(count*N,false,0));
   for(let j=0;j<count;j++){
     const at=x+j;
     if(!wall(at,y+1)&&y<rows.length-1){
       const shop=int(6);
       if(shop<4||!y)shops.push([at*N+36,Y+63,int(2)]);
       if((y===0&&at%4===2)||(shop===4&&int(2)===0))lamps.push([at*N+8,Y+56]);
     }
   }
 });
 for(const [x,y,dim] of shops){
   const w=14+int(10);
   b(x-w-2,y-6,w*2+4,13,'#25192a');
   b(x-w,y-5,w*2,10,fade(0,y-5,0,y+5,dim?'#543446':'#a94f2c',dim?'#b76633':'#ffc165',dim?'#d98942':'#ffe294'));
   for(let i=-w;i<=w;i+=5)l(x+i,y-6,x+i,y+5,'#4c2826',1.8);
   l(x-w,y-2,x+w,y-2,'#65312d',1.8);l(x-w,y+5,x+w,y+5,'#803633',1.65);
   shine(x,y,w*1.9,dim?'#ff753120':'#ff7d2739',.7,true);
   if(!dim){
     shine(x,y+9,w*1.45,'#ffa62e49',1.08,true);
     for(let i=0;i<10;i++){
       const X=x-w+r(w*2),Y=y+10+r(16);l(X,Y,X+r(6),Y,'#fee2a672',r(1.6));
     }
   }
 }
 // 墙缝处的叶丛与少数花枝，树冠投影不改变地面可行走范围。
 function bush(x,y,size,palette){
   const col=palette;
   e(x+1,y+5,size*1.15,size*.85,'#0310219b');
   for(let j=0;j<6;j++){
     const u=x+r(size)-size*.5,d=y+r(size*.68)-size*.27,s=size*(.23+r(.38));
     e(u,d,s,s*.83,col[0]);e(u,d-2,s*.88,s*.73,col[1]);
     for(let k=0;k<18;k++){
       const t=r(6.28),radius=r(s);
       const a=u+Math.cos(t)*radius,z=d-3+Math.sin(t)*radius*.78;
       e(a,z,r(3)+1.6,r(1.8)+.9,col[z<d-4?1+int(3):int(3)],t+.8);
     }
   }
 }
 tiles((x,y,t,X,Y)=>{
   if(t!=='#')return;
   const corner=(x===0||x===14)&&(y===0||y===10),edge=x===0||x===14||y===0||y===10;
   const a=X+22+r(26),d=Y+17+r(27);
   if(corner||!int(edge?3:6)){
     const base=corner?35:13+r(9);
     bush(a+4,d+5,base,leaf);
     if(corner||r()<.36)bush(a-6,d-5,base*.8,plum);
   }else if(r()<.53){
     const m=4+int(5);
     for(let i=0;i<m;i++){
       const ang=r(4),w=r(16),a1=a+w*Math.cos(ang),d1=d+w*Math.sin(ang);
       e(a1,d1,2+r(2),.8+r(1.1),int(2)?plum[2]:leaf[3],r(4));
     }
   }
 });
 for(const [x,y] of lamps){
   shine(x,y+6,59,'#ff7c1769',1,true);
   l(x,y-8,x,y+7,'#773425',2.4);
   e(x,y+6,8,10,'#72272b');
   e(x,y+5,7,9,fade(x-7,y,x+7,y,'#e34519','#ff9936','#ffde61','#ec4427'));
   for(let i=-1;i<=1;i++)l(x-6,y+2+i*4,x+6,y+2+i*4,'#92241980',1);
   l(x-4,y-4,x+4,y-4,'#ffd45e',2);
   l(x,y+13,x,y+21,'#e74c21',2.2);
   shine(x,y+7,34,'#ff881991',1,true);
 }
 // 对角天光与局部反射在建筑上叠色，不把已收集道具的光影烘焙在地图内。
 b(0,0,W,H,fade(0,H,W,0,'#11223a35','#1534590c','#a3faed18'));
 for(let j=0;j<13;j++){
   const x=r(W*1.65);
   const bright=c.createLinearGradient(x,0,x+60,35);
   bright.addColorStop(0,'#9ccfff00');bright.addColorStop(.5,'#b3ffff12');bright.addColorStop(1,'#82ffdf00');
   b(0,0,W,H,bright);
 }
 const vignette=c.createRadialGradient(W*.48,H*.44,H*.27,W*.49,H*.46,W*.64);
 vignette.addColorStop(0,'#0d2d4700');vignette.addColorStop(.73,'#0920430c');vignette.addColorStop(1,'#0607198f');
 b(0,0,W,H,vignette);grain(9);
 return canvas.toDataURL();
}

const atlasCache=new Map();
const stage=$('#valley');
let former='';
function drawBase(rows){
  former='';
  const W=rows[0].length*N,H=rows.length*N,key=rows.join('|');
  if(!atlasCache.has(key))atlasCache.set(key,atlas(rows));
  stage.setAttribute('viewBox','0 0 '+W+' '+H);
  $('#streets').innerHTML='<image width="'+W+'" height="'+H+'" href="'+atlasCache.get(key)+'"/>';
}
function glow(fill,r){return '<circle fill="url(#'+fill+')" r="'+r+'"/>'}
function paint(rows,s,history){
  const path=history.slice(-12).concat(s).map(m=>(m.x*N+36)+','+(m.y*N+36)).join(' ');
  $('#footprints').innerHTML='<polyline points="'+path+'" stroke="#563a3780" stroke-width="9" stroke-linecap="round" fill="none"/>'+
   '<polyline points="'+path+'" stroke="#ffea8b" stroke-dasharray="1 17" stroke-linecap="round" stroke-width="6" fill="none"/>';
  const done=s.key&&s.lights===s.total;
  const state=[s.key,s.phase,s.taken.join(',')].join('/');
  if(former!==state){
  let items='';
  rows.forEach((row,y)=>[...row].forEach((tile,x)=>{
    let body='';
    const item=(id,halo,r)=>glow(halo,r)+'<g class="float" style="animation-delay:-'+((x+3*y)%7*.27)+'s">'+use(id)+'</g>';
    if(tile==='K'&&!s.key)body=item('brass-key','pearl',43);
    if(tile==='L'&&!s.taken.includes(y*row.length+x))body=item('light','ember',58);
    if(tile==='E')body=glow(done?'pearl':'ember',done?80:36)+use('pavilion');
    if(tile==='H')body=item('tide-bell','mint',42);
    if('DAB'.includes(tile))body=use('gate-'+tile+((tile==='D'?s.key:tile===s.phase)?'-open':'-closed'));
    if(body)items+=group(x*N+36,y*N+36,body);
  }));
  $('#actors').innerHTML=items;
  former=state;
  }
  $('#player').setAttribute('transform','translate('+(s.x*N+36)+' '+(s.y*N+36)+')');
  const puppet='<g class="shoe-shadow">'+shadow+'</g><g class="breathe"><g class="runner">'+outfit+'</g></g>';
  $('#player').innerHTML=glow('ember',49)+group(0,0,puppet,(s.face<0?'scale(-1 1) ':'')+'scale(1.065)');
  stage.setAttribute('aria-label','第 '+(s.y+1)+' 行，第 '+(s.x+1)+' 列。已集齐 '+s.lights+' / '+s.total+' 簇灯火。'+(s.key?'已有铜钥。':'还没有铜钥。'));
}
// 单次动作反馈，声音始终关闭。机关和物件的判定全部由 play.js 负责。
function spark(x,y,tile){
  const node=$('#movement');
  const water=tile==='~';
  const hue=water?'#a8fffa':tile==='H'?'#a7ffdf':'#ffe788';
  const out=rep(8,i=>{
    const a=i*Math.PI*.25;
    const u=Math.round(39*Math.cos(a)),v=Math.round((water?14:35)*Math.sin(a))+ (water?21:0);
    return '<path d="M'+u+' '+v+'l2.7 3 -2.7 3 -2.7 -3z" fill="'+hue+'"/>';
  });
  node.innerHTML=group(x*N+36,y*N+36,out);
  const pos='translate('+(x*N+36)+'px,'+(y*N+36)+'px)';
  const transform=(k,dy)=>pos+' scale('+k+') translate('+(-(x*N+36))+'px,'+(-(y*N+36)+dy)+'px)';
  const effect=node.animate([{transform:transform(.65,0),opacity:0},{transform:transform(.98,0),opacity:1,offset:.29},{transform:transform(1.32,water?0:-6),opacity:0}],{duration:360,easing:'ease-out'});
  effect.onfinish=()=>{if(node.getAnimations().length===0)node.replaceChildren()};
}
// 移动只在成功走出一格时播放一次。地影贴地，斗篷、靴子和提灯有各自的支点。
// 改动环境开关不会中断已经开始的一步，规则也不依赖动画完成事件。
function stride(dx,dy,s,step,wet){
  const actor=$('#player');
  if(!actor.animate)return;
  const duration=wet?196:174;
  const frame=(p)=>'translate('+((s.x-dx*(1-p))*N+36)+'px,'+((s.y-dy*(1-p))*N+36)+'px)';
  actor.animate([
    {transform:frame(0)},{offset:.15,transform:frame(.065)},
    {offset:.51,transform:frame(.555)},{offset:.82,transform:frame(.954)},{transform:frame(1)}
  ],{duration,easing:'linear'});
  const side=step%2?1:-1;
  const lift=wet?5:7;
  const lean=dx?4:side*3.2;
  const arc=(selector,poses,origin='0 0')=>{
    const part=actor.querySelector(selector);
    part.style.transformOrigin=origin;
    part.animate(poses.map((transform,i)=>({transform,offset:[0,.15,.48,.81,1][i]})),{duration});
  };
  const base='translate(0px,0px) rotate(0deg)';
  const pose=(x,y,rot)=>'translate('+x+'px,'+y+'px) rotate('+rot+'deg)';
  arc('.runner',[base,pose(-.6,1.3,-lean*.4),pose(dx?1.5:side*1.6,-lift,lean),pose(.7,1.2,-lean*.44),base]);
  // 两脚轮换领步。前后行走时收窄横向摆幅，抬脚幅度加大。
  for(const [selector,sign,heel] of [['.boot-a',side,'-7px 17px'],['.boot-b',-side,'8px 17px']]){
    const reach=dx?sign*4.8:sign*1.9;
    const rise=sign>0?(dx?-1.6:-3.3):2.7;
    arc(selector,[base,pose(-reach*.22,0,0),pose(reach,rise,-sign*(dx?19:10)),pose(reach*.55,0,-sign*5),base],heel);
  }
  arc('.scarf',[base,pose(0,.2,2),pose(0,-1.6,14),pose(-.5,.2,-6),base],'-12px 16px');
  arc('.hand-lamp',[base,pose(0,0,6),pose(0,0,dx?15:side*10),pose(0,0,-11),base],'22px 11px');
  arc('.shoe-shadow',['scale(1)','scale(1.03)','scale(.7)','scale(1.07)','scale(1)'],'0 25px');
}
window.ink={drawBase,paint,spark,stride};

// 河岸绘卷。背景使用独立画布，缩放到视口，水上倒影从同一张静景采样。
const view=$('#village');
let riverKey='';
function paintRiver(){
 const W=view.clientWidth,H=view.clientHeight;
 if(!W||!H)return;
 const small=W<=820,thin=W<=580;
 const chapter=document.querySelector('[data-level][aria-pressed=true]')?.dataset.level||'0';
 const scale=Math.min(window.devicePixelRatio||1,1.65,2350/W,1850/H);
 const k=[W,H,scale,chapter].join(':');if(k===riverKey)return;riverKey=k;
 const pen=paper(W,H,scale,110346+Number(chapter));
 const {canvas,c,r,rect:b,fade,shape,poly,line:l,ellipse:e,shine,local,grain}=pen;
 c.lineCap='round';
 const water=Math.round(H*(small?.7:.723));
 const compact=W<=1080&&W/H>1.12;
 const moonX=compact?W*.57:(small?W*.78:W*.9),moonY=compact?H*.34:(small?H*.18:H*.204);
 const R=Math.min(87,small?W*.088:W*.042,H*.078);
 const sky=[
   ['#061627','#10364a','#296073','#659898','#e7b87b'],
   ['#111831','#1b314c','#2b5375','#6f93ab','#c7ab98'],
   ['#13112d','#242248','#414673','#806997','#ffa981']
 ][Number(chapter)]||[];
 b(0,0,W,water,fade(0,0,0,water,...sky));
 shine(moonX,moonY,R*4.9,'#a3e5dc8c',1,true);
 shine(moonX,moonY,R*2.35,'#ffde948c',1,true);
 for(let i=0;i<W*H/4100;i++){
   const x=r(W),y=r(H*.49),z=r(1.25);
   e(x,y,z,z,'#faedd080');if(z>1)shine(x,y,4,'#acf8ed73',1,true);
 }
 // 绢上月轮与薄云
 e(moonX,moonY,R,R,fade(moonX,moonY-R,moonX,moonY+R,'#fffde8','#fff3bf','#fcd697'));
 c.save();c.beginPath();c.arc(moonX,moonY,R,0,7);c.clip();
 for(let i=0;i<90;i++){
   const an=r(6.28),d=Math.sqrt(r())*R;
   const x=moonX+Math.sin(an)*d,y=moonY+Math.cos(an)*d;
   e(x,y,r(R*.24),r(R*.1),'#c3824711',r(3));
 }
 c.restore();e(moonX,moonY,R*1.02,R*1.02,null,0,'#fcffc58c',1.3);
 for(let i=0;i<W/30;i++){
   const x=r(W*1.1)-.05*W,y=H*.1+r(H*.35),s=20+r(190);
   const col=fade(x-s,y,x+s,y,'#99dcef00','#f1ece326','#99dcef00');
   for(let j=0;j<8;j++)e(x+r(28),y+r(10),s*(.25+r(.65)),r(2),col,-.035);
 }
 function cloud(x,y,size){
   local(x,y,()=>{
     const col=fade(-120,0,112,0,'#bed9cd00','#c1d5cf95','#f6dfb38a','#f9e7b129');
     shape('M-120 0L-68-2Q-67-6-54-8Q-46-12-32-9Q-25-15-15-16Q2-20 8-13Q13-11 16-9Q36-11 44-4L110 0Z',col);
     l(-52,4,114,4,'#ffedbf80',1.3);l(-95,7,38,7,'#c4daca88',.8);
   },size);
 }
 cloud(moonX+R*.92,moonY+R*.33,R/76);
 cloud(moonX-R*.97,moonY+R*.82,R/136);
 // 山体由多层轮廓和随坡向延伸的皴线组成。
 const slopes=[
   ['#5e9298','#87aaad',.40,.083],
   ['#386979','#608893',.49,.10],
   ['#204561','#497483',.565,.117],
   ['#183348','#2a5463',.62,.09]
 ];
 for(const [index,[a,z,base,rise]] of slopes.entries()){
   const pts=[],heightAt=[],off=r(1000),step=2.5;
   const mountain=x=>{
     const t=(x+off)/H;
     return H*base+H*rise*(.68*Math.sin(13*t)+.21*Math.cos(29*t)+.26*Math.sin(38*t)+.14*Math.cos(49*t)+.068*Math.cos(98*t)+.022*Math.sin(244*t));
   };
   let walk=0;
   for(let x=-4;x<=W+6;x+=step){
     walk=walk*.68+r(4)-2;
     const y=mountain(x)+walk;
     heightAt.push([x,y]);pts.push(x,y);
   }
   const tint=fade(0,(base-rise)*H,0,(base+.14)*H,a,z);
   poly([...pts,W+10,water+1,0,water+1],tint);
   for(const [x,y] of heightAt){
     const dy=mountain(x+6)-mountain(x);
     if(r()<.43){
       const len=r(50)+6;
       poly([x,y+2,x+dy,y+len*.3,x-6+dy*1.4,y+len,x+5+dy,y+len*.45,x+4,y+6],'#092e4612');
     }
     if(r()<.4&&index>=1){
       const h=r(6)+2+index;
       poly([x-3,y+4,x,y-h,x+4,y+6],a);
     }
   }
   for(let i=0;i<17;i++){
     const x=r(W),y=(base+r(.06))*H;
     shine(x,y,r(210)+100,'#c8dfd337',r(.11)+.03,true);
   }
 }
 if(!small){
   for(const [x,y,z] of [[-.82,1.12,1.1],[-1.31,1,.7],[-1.14,1.34,.82],[1.17,.95,.57]]){
     local(moonX+x*R,moonY+y*R,()=>{
       shape('M-10-4Q-5-6 0 1Q4-6 10-4Q5-3 0 4Q-4-2-10-4','#183449');
     },z);
   }
 }
 // 江南店铺。远屋压入雾中，檐口留细金线。
 const S=Math.max(.56,Math.min(H/930,W/(small?635:1420),1.5));
 function wing(x,y,w,h,roofH,close,bright=true){
   local(x,y,()=>{
     const a=close?'#0b2533':'#234253',z=close?'#172431':'#293c4c';
     b(-w*.43,-h,w*.86,h,z);
     const pth='M'+(-w*.56)+' '+(-h-roofH*.43)+' Q'+(-.39*w)+' '+(-h-roofH*.19)+' '+(-w*.14)+' '+(-h-roofH)+' H'+(.14*w)+' Q'+(.39*w)+' '+(-h-roofH*.19)+' '+(.56*w)+' '+(-h-roofH*.43)+' Q'+(.45*w)+' '+(-h)+' 0 '+(-h)+' Q'+(-.45*w)+' '+(-h)+' '+(-w*.56)+' '+(-h-roofH*.43);
     shape(pth,fade(0,-h-roofH,0,-h,'#17374a',a),close?'#0a192b':'#2e5461',2);
     const count=Math.floor(w/5);
     for(let i=1;i<count;i++){
       const v=i/count-.5,d=Math.abs(v*2);
       l(v*w*.35,-h-roofH*.94+Math.pow(d,7)*4,v*w,-h-Math.pow(d,3)*roofH*.28,'#5e869550',.8);
     }
     for(const d of [-1,1]){
       const c1=close?'#a6c9be':'#91b6bc77';
       shape('M0 '+(-h-roofH)+'L'+(d*.14*w)+' '+(-h-roofH)+'Q'+(d*.39*w)+' '+(-h-roofH*.17)+' '+(d*.56*w)+' '+(-h-roofH*.43),null,c1,1.6);
       shape('M0 '+(-h+1)+'Q'+(d*.46*w)+' '+(-h+1)+' '+(d*.56*w)+' '+(-h-roofH*.43),null,close?'#f6b35b99':'#83a8b85c',1);
       e(d*w*.56,-h-roofH*.46,1.5,2.5,c1);
     }
     if(!bright)return;
     for(let v=-w*.39;v<w*.38-3;v+=8){
       if(r()<.09)continue;
       const col=r()<.73?'#f7bc68':'#9c5039';
       b(v,-h+5,5,h*.53,fade(0,-h+5,0,-h+h*.65,'#ad502f',col));
     }
     for(let i=0;i<5;i++)b(-w*.42+i*w*.21-2,-h,4,h,'#0b1a2b');
     for(let i=0;i<4;i++)l(-w*.42,-h+4+i*h*.18,w*.42,-h+4+i*h*.18,'#1e2130',1.5);
     shine(0,-h*.55,w*.63,'#ff8b2a45',.34,true);
   });
 }
 if(!small)for(const side of [1,-1]){
   const x=(side===1?.96:.075)*W,y=water-61*S;
   for(let floor=0;floor<4;floor++){
     const h=side===1?37:33;
     wing(x,y-floor*h*S,(148-20*floor)*S,h*S,(27+floor*5)*S,false,false);
   }
   const t=y-(side===1?193:177)*S;l(x,t,x,t-24*S,'#234253',2);
   for(let i=1;i<4;i++)e(x,t-i*5*S,(6-i)*S,1.5*S,'#1b4051');
 }
 for(let j=0;j<2;j++){
   let x=-20;
   while(x<W+130){
     const w=(69+r(88))*S,h=(20+r(29)+j*11)*S;
     wing(x,water-(1-j)*42*S,w,h,(24+r(24))*S,!!j,j!==0||r()>.42);
     x+=w*(.65+r(.24));
   }
 }
 // 水纹分带反射天光、檐口和暖窗，同一画面只取样一次。
 b(0,water,W,H-water,fade(0,water,0,H,'#224453','#113043','#0b2135','#07182b'));
 const depth=H-water;
 const fy=canvas.height/H,fx=canvas.width/W;
 c.save();c.beginPath();c.rect(0,water,W,H-water);c.clip();
 for(let j=0;j<depth;j+=1){
   const n=j/depth,dx=(r(1)-.5)*(6+35*n)+Math.sin(j*.55)*(1+n);
   const sy=Math.max(0,water-4-j*.87);
   c.globalAlpha=(1-n)*.52+.02;
   c.drawImage(canvas,0,sy*fy,canvas.width,fy,dx,water+j,W,1.08);
 }
 c.globalAlpha=1;
 for(let i=0;i<W*depth/240;i++){
   const x=r(W),y=water+r(depth),f=(y-water)/depth;
   const t=f>.4?'#87cbd02b':'#a2e4d638';
   const hot=Math.abs(x-moonX)<r(38)*f+R*.65;
   e(x,y,1+r(22)*f+r(8),.26+r(.72),hot?'#ffc67466':r()<.7?t:'#07172777');
 }
 c.restore();
 l(0,water-2,W,water-2,'#0b1b2b',4);
 // 乌篷船，船舱中留一盏灯。小屏把船移至按键之外。
 const skiff=(x,y,scale)=>{
   local(x,y,()=>{
     e(0,3,72,5,'#0b152793');
     shape('M-78-21Q-67-10-43-9H52Q69-13 72-15L60-1Q3 7-51 1Q-69-1-78-21','#0b1725');
     shape('M-78-20Q-63-10-43-10L50-10L73-16',null,'#a27653',1.7);
     shape('M-32-10Q-29-41-13-41L22-41Q39-39 40-11','#101d2a','#386274',2);
     shape('M-31-11Q-29-39-14-39Q-4-38-2-11','#7d3921','#040e1a',3);
     b(-24,-26,15,15,'#ffb052');
     l(-17,-28,-17,-10,'#461f1a',2);
     for(let i=0;i<5;i++)shape('M'+(-13+i*11)+'-40q12 2 13 28',null,'#254055',2);
     l(48,-10,52,-48,'#101623',2);
     l(46,-44,64,-44,'#101623',2);
     l(60,-44,60,-34,'#b6712e');
     e(60,-30,4.8,7,'#ff712f');e(60,-30,3.4,5,'#ffe193');
     shine(60,-30,28,'#ff6414bf',1,true);
     shine(-17,-19,40,'#ff702692',1,true);
     for(let i=0;i<25;i++){const x=(i%2?60:-18)+r(18)-10,y=r(52)+3;e(x,y,r(10)+2,.5+r(.5),i<15?'#ffc67e84':'#ffbb5b4a')}
   },scale);
 };
 skiff(thin?W*.106:W*.09,water+depth*(small?.76:.38),S*(small?.56:1.14));
 // 两岸老枝。远梢朝向月面，近叶只落在画面边沿。
 function twig(x,y,len,a,n,pink){
   const u=x+len*Math.cos(a),v=y+len*Math.sin(a),w=Math.pow(n,1.73)*.8;
   const d='M'+x+' '+y+'Q'+(x+len*.55*Math.cos(a-.21))+' '+(y+len*.55*Math.sin(a-.21))+' '+u+' '+v;
   shape(d,null,'#091b28',w);if(n>=3)shape(d,null,'#435d6080',w*.22);
   if(n>1){
     twig(u,v,len*(.58+r(.27)),a-.34+r(.33),n-1,pink);
     twig(u,v,len*(.48+r(.23)),a+.42+r(.45),n-1,pink);
     if(n===4)twig(u,v,len*.56,a-.86,n-1,pink);
   }
   if(n<=3)for(let j=0;j<10;j++){
     const A=u+r(41)-22,B=v+r(30)-15,rad=r(Math.PI),size=r(8)+4;
     e(A,B,size,size*.34,r()<.53?'#122f35':'#0e2531',rad);
     if(r()<.66)l(A,B,A+size*Math.cos(rad),B+size*Math.sin(rad),'#53766780',1);
     if(pink&&r()<.15){
       for(let q=0;q<5;q++){
         const t=q*1.257;
         e(A+3*Math.cos(t),B+3*Math.sin(t),3.4,2.6,r()<.56?'#de715d':'#eea376',t);
       }
       e(A,B,1.7,1.7,'#fce3b3');
     }
   }
 }
 for(const side of [1,-1]){
   local(side<0?W:0,0,()=>twig(-20,-16,94,.33,4,true),side*(small?.53:S));
   local(side<0?W:0,H,()=>twig(-15,-5,84,-.48,4,chapter!=='1'),side*(small?.46:S*.9));
 }
 function lantern(x,y,q){
   l(x,0,x,y,'#291b29',q*1.7);
   shine(x,y,q*88,'#ed6e247d',1,true);
   local(x,y,()=>{
     for(const i of [-1,1]){
       l(i*3,22,i*5,44,'#c44825',3);l(i*3,22,i*3,38,'#f0904d',1.5);
       b(-10,i===1?20:-25,20,5,'#982e1a');l(-10,i*23,10,i*23,'#ffd986',1.8);
     }
     e(0,0,19,21,fade(-19,0,19,0,'#c72a1e','#f46723','#ffdc62','#f97927','#a92c23'));
     for(let i=-2;i<=2;i++)e(0,i*7,18-Math.abs(i)*2,1.6,null,0,'#9d2d213b',1);
     for(let i=0;i<3;i++)e(0,0,7+i*5,20,null,0,'#88201c82',1.2);
     e(0,0,7,18,'#fff19b8c');shine(0,0,47,'#ff9c30a6',1,true);
   },q);
 }
 if(!small){
   lantern(W*.024,Math.min(H*.117,101),S*1.04);lantern(W*.055,H*.059,S*.67);lantern(W*.978,H*.112,S*.84);
 }
 for(let i=0;i<W*H/9200;i++){
   const x=r(W),y=r(H),size=r(2)+.45;
   if(r()<.25)e(x,y,size*2,size*.65,'#f39b71a2',r(Math.PI));
   else{e(x,y,size*.71,size*.71,'#f9d37cbd');shine(x,y,size*4,'#f8bd6e40',1,true)}
 }
 grain(7);
 view.width=canvas.width;view.height=canvas.height;
 view.getContext('2d').drawImage(canvas,0,0);
}
if(view instanceof HTMLCanvasElement){
  let queued=0;
  const invalidate=()=>{
    if(queued||document.hidden)return;
    queued=requestAnimationFrame(()=>{queued=0;paintRiver()});
  };
  let delayed=0;
  window.addEventListener('resize',()=>{
    clearTimeout(delayed);
    delayed=setTimeout(invalidate,115);
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)invalidate()});
  // 关卡配色只跟随选巷变化。
  new MutationObserver(invalidate).observe($('#levels'),{childList:true});
  invalidate();
}
})();

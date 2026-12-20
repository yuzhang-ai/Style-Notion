// D–G 馆内原创印刷习作。尺寸和最后一层纸纹由 drawStudy 统一处理。
export const labelsDG = {
  D01: ['Velocità','排成直线','读一遍 VELOCE，留意视线从哪个字母开始加速。'],
  D02: ['Vlak','展开色板','沿黑线看过去，哪一块色面变成了隔墙？'],
  D03: ['Radio','改变声向','从喇叭口出发，顺着红色的播音带读标题。'],
  D04: ['Blick','重排剪报','比较眼睛与齿轮的前后关系。'],
  D05: ['Konzert','显示网格','先找演出时间，再看它与哪几行字对齐。'],
  D06: ['Versatz','收紧字距','用上一站的节目单对照倾角、字距和墨色。'],
  E01: ['Bent ply','查看侧影','留意弯木座面和椅背之间的空隙。'],
  E02: ['Continuo','收起格网','沿桌面的一根线看向远处的城市。'],
  E03: ['Totem','去掉颜色','只看轮廓，书架的重心偏向哪一侧？'],
  E04: ['Recess','减浅洞口','比较同一片楼板下阴影的厚度。'],
  E05: ['Services','追踪蓝管','顺着蓝色管道找它接入的楼层。'],
  F01: ['Interference','旋转条纹','比较两片条纹相交处形成的明暗波纹。'],
  F02: ['Balance','拨转悬片','看薄片转动后，墙上的影子落到哪里。'],
  F03: ['Fizz','换一处颜色','在重复的汽水罐中找出变色的标签。'],
  F04: ['Passage','关上门','用桌上的鸡蛋估一估这扇门有多高。'],
  F05: ['Interval','拉开间距','只看体块之间透出的地面。'],
  F06: ['Afterglow','分开色面','比较两块颜色相接和分开时边缘的亮度。'],
  G01: ['Liquid Sun','拉直字形','试着在花纹里读出乐队的名字。'],
  G02: ['Cut Noise','再次复印','留意复印后失去的灰色和留下的毛边。'],
  G03: ['Drift','错开套印','找一找标题开始盖住正文的位置。'],
  G04: ['Orbital','翻到背面','翻过传单，找出派对的集合点。'],
  G05: ['Poolside','遮住天空','遮去上半幅，看泳池还能留下多少夏日感。'],
  G06: ['Flow','只看骨架','沿每一笔的转折读出 FLOW。']
};

export function paintDG(g, code, alt = false) {
  const black='#16191b', paper='#f4ebd6', red='#df3727', blue='#154891', yellow='#ffc633';
  const tau=2*Math.PI, sin=Math.sin, cos=Math.cos;
  g.save();
  g.lineJoin='miter'; g.lineCap='butt';
  let seed=7543;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  function at(x,y,angle,draw,sx=1,sy=sx) {
    g.save(); g.translate(x,y); g.rotate(angle); g.scale(sx,sy); draw(); g.restore();
  }
  function rect(x,y,w,h,c) {g.fillStyle=c; g.fillRect(x,y,w,h);}
  const bg=c=>rect(0,0,1000,750,c);
  function paint(p,c,s,w) {
    if(c){g.fillStyle=c;g.fill(p);}
    if(s){g.strokeStyle=s;g.lineWidth=w;g.stroke(p);}
  }
  function path(d,c,s,w=2) {paint(new Path2D(d),c,s,w);}
  function line(x,y,u,v,s,w=2) {g.strokeStyle=s;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();}
  function oval(x,y,r,h,c,s,w=2,a=0) {
    const p=new Path2D();p.ellipse(x,y,r,h,a,0,tau);paint(p,c,s,w);
  }
  function colors(f,cs) {cs.forEach((c,i)=>f.addColorStop(i/(cs.length-1),c));return f;}
  const grad=(x,y,u,v,...cs)=>colors(g.createLinearGradient(x,y,u,v),cs);
  const radial=(x,y,r,...cs)=>colors(g.createRadialGradient(x,y,0,x,y,r),cs);
  function shadow(x,y,w,h,alpha=.34) {
    at(x,y,0,()=>rect(-1,-1,2,2,radial(0,0,1,'rgba(30,18,7,'+alpha+')','#22150000')),w,h);
  }
  function type(t,x,y,size,c,width,font='Arial',weight=900) {
    g.font=weight+' '+size+'px '+font+', sans-serif'; g.fillStyle=c;g.textAlign='left';
    const k=width ? width/Math.max(g.measureText(t).width,1) : 1;
    at(x,y,0,()=>g.fillText(t,0,0),k,1);
  }
  function dots(x,y,w,h,d,r,c) {
    g.beginPath();
    for(let j=0;j*d<h;j++) for(let i=j%2/2;i*d<w;i++){
      g.moveTo(x+i*d+r,y+j*d);g.arc(x+i*d,y+j*d,r,0,tau);
    }
    g.fillStyle=c;g.fill();
  }
  function flecks(n,c,w,h) {
    g.fillStyle=c;
    for(let i=0;i<n;i++) g.fillRect(1000*rand(),750*rand(),w*rand(),h*rand());
  }
  function tear(x,y,w,h,c) {
    const p=new Path2D();
    for(let i=0;i<w;i+=6) p.lineTo(x+i,y+rand()*9);
    for(let i=0;i<h;i+=6) p.lineTo(x+w-rand()*6,y+i);
    for(let i=w;i>0;i-=6) p.lineTo(x+i,y+h-rand()*9);
    for(let i=h;i>0;i-=6) p.lineTo(x+rand()*6,y+i);
    p.closePath();paint(p,c);
  }
  switch (code) {
    case 'D01': {
      bg('#e7d2a5');
      at(56,alt?448:624,alt?0:-.43,()=>{
        for(let i=0;i<13;i++) line(-120,-24-i*10,840-i*39,-24-i*10,black,i%4?2:6);
        rect(-64,-158,340,26,red);
        for(let i=0;i<6;i++) {
          const x=alt?i*147:i*59+i*i*21, k=alt?1:.49+i*.16;
          type('VELOCE'[i],x,0,210*k,i<3?black:red,alt?140:51+i*27);
        }
        rect(-30,15,1100,9,black);
        type('M O T O    +    R I T M O',6,69,36,black,395);
        type('+++',410,126,146,red,295);
      });
      type('F',29,155,162,black,90,'Georgia');
      type('T',127,117,110,red,92,'Georgia');
      type('19  •  14',33,192,26,black,176);break;
    }
    case 'D02': {
      bg('#e2dfd6');
      const panels=[[0,0,415,320,red],[415,0,315,320,paper],[0,320,118,230,yellow],[118,320,297,230,paper],[415,320,315,230,blue]];
      at(alt?132:508,alt?100:370,0,()=>{
        if(!alt) g.transform(.92,-.27,.48,.4,-460,18);
        for(const [x,y,w,h,c] of panels){
          rect(x,y,w,h,c);g.lineWidth=14;g.strokeStyle=black;g.strokeRect(x,y,w,h);
        }
        if(!alt){
          rect(118,110,17,541,black);
          rect(-49,309,879,23,black);
        }
      });
      if(!alt) {
        path('M475 410L862 297V92L475 205Z',paper,black,9);
        path('M475 410L289 255V42L475 197Z',red,black,9);
        path('M475 410L610 521V370L475 258Z',blue,black,9);
        path('M376 490L750 381L807 429L435 539Z',yellow,black,8);
        line(436,533,436,699,black,12);line(803,428,803,590,black,12);
      }break;
    }
    case 'D03': {
      bg('#dccaac');oval(220,412,224,224,black);
      for(let i=0;i<18;i++) rect(0,477+i*15,412-i*10,7,'#dccaac');
      at(167,alt?336:413,alt ? .33 : -.32,()=>{
        path('M201 -80L1010 -286V283L201 80Z','#c52e1d');
        path('M110 -42L232 -154V153L110 47H-53V-42Z',grad(0,-135,0,150,'#17171a','#eeead9','#9c9180',black),black,7);
        oval(230,0,39,152,black,paper,7);
        dots(25,-36,158,80,5,1.45,'#1513159c');
        type('РАДИО',289,70,219,paper,513);
        rect(294,94,680,7,black);rect(354,115,680,24,black);
      });
      type('№ 03',39,83,69,black,170);
      type('Э Ф И Р',658,alt?99:715,49,black,289);break;
    }
    case 'D04': {
      bg('#d9c9a7');
      at(130,-38,.12,()=>{
        tear(0,0,550,716,paper);
        type('BERLIN',23,152,158,black,503,'Georgia');
        for(let i=0;i<72;i++) for(let j=0;j<3;j++) rect(23+172*j,182+7*i,122+rand()*39,3,'#33312bd0');
      });
      at(630,48,.45,()=>{tear(0,0,415,493,red);type('23',11,377,414,black,372,'Georgia');});
      const eye=()=>at(441,366,-.19,()=>{
        tear(-347,-144,688,298,grad(0,-126,0,152,'#403b33','#d5cbb0','#867e68'));
        path('M-302 28Q-63 -168 251 -13Q30 143 -302 28Z',paper,black,16);
        oval(-22,-1,89,89,radial(-22,0,96,black,black,'#998e73',black));
        oval(-49,-36,25,18,paper);dots(-323,-121,649,250,6,1.46,'#17141597');
        path('M-311 -16Q-121 -213 259 -46',null,black,12);
      });
      const cog=()=>at(621,476,.21,()=>{
        for(let i=0;i<16;i++) at(0,0,i*tau/16,()=>rect(-23,-212,46,86,black));
        oval(0,0,151,151,null,black,55);oval(0,0,51,51,null,black,29);
        for(let i=0;i<6;i++) at(0,0,i*tau/6,()=>rect(-14,-147,28,91,black));
      });
      if(alt){cog();eye();}else{eye();cog();}
      at(114,542,.14,()=>{tear(-10,-11,341,151,black);type('daDa',12,100,127,paper,292,'Georgia');});
      break;
    }
    case 'D05':
    case 'D06': {
      const wave=code==='D06';
      bg(wave?'#f2eacb':'#e7e7dc');
      at(453,246,wave&&!alt?-.55:-.23,()=>{
        for(let i=-6;i<=6;i++) {
          const h=133+sin(i*.57+1.7)*65;
          rect(i*62-25,-h,48,2*h,wave?'#1b48a6':'#e73b22');
          if(wave) rect(i*62-10,-h-55,42,h*2,'#ff006687');
        }
      });
      if(wave) at(691,320,.56,()=>dots(-210,-330,438,670,13,alt?2:5,'#20172aab'));
      at(49,599,wave&&!alt?-.28:0,()=>{
        type(wave&&!alt?'k  o n z   e  r  t':'konzert',0,0,199,black,wave&&!alt?896:684);
        rect(0,21,900,4,black);
        type('Basel',0,72,39,black,106);
        type('Stadtcasino',224,72,39,black,210);
        type('16. Mai',563,72,39,black,132);
        type('20.00',789,72,39,black,108);
      });
      if(!wave&&alt){
        for(const x of [49,273,497,612,838,949]) line(x,0,x,750,blue,2);
        for(const y of [49,454,599,624,671,701]) line(0,y,1000,y,blue,2);
      }
      break;
    }
    case 'E01': {
      bg(grad(0,0,230,720,'#bfb9aa','#f1ecdf','#dad4c8'));
      shadow(539,653,402,59,.23);
      function ply(d,x,y,u,v,...stops) {
        path(d,alt?black:grad(x,y,u,v,...stops),alt?black:'#402316',2);
        if(!alt){
          g.save();g.clip(new Path2D(d));
          for(let i=0;i<148;i++){
            const a=rand()*746;
            g.beginPath();g.moveTo(99,a);g.bezierCurveTo(242,a+rand()*37,567,a-88,948,a+4);
            g.strokeStyle=i%3?'#47210c22':'#ffc57636';g.lineWidth=rand()*2;g.stroke();
          }
          g.restore();
        }
      }
      const wood=['#422010','#915028','#e9a367','#813a1d','#3d1c0d'];
      for(let i=0;i<2;i++){
        at(alt?0:i*116,alt?0:i*38,0,()=>{
          shadow(252,618,77,11,.54);shadow(704,619,67,10,.58);
          ply('M217 618L302 409Q320 364 379 361L582 346Q628 349 648 398L721 618H694L605 428Q593 408 564 406L378 421Q350 421 337 442L251 619Z',222,497,692,521,...wood);
          ply('M215 616L287 398Q304 341 366 342L580 330Q627 330 642 372L692 527L633 403Q613 368 582 369L365 384Q338 384 323 413L236 618Z',286,331,328,592,...wood);
        });
      }
      ply('M573 381Q713 377 705 267L683 134L725 127L754 270Q773 394 636 412L542 418Z',610,404,767,365,...wood);
      ply('M309 315Q388 291 435 313Q550 340 689 289L711 329Q643 409 451 391Q327 413 243 377L231 345Z',235,319,673,329,...wood);
      ply('M239 346Q255 297 391 290C484 288 529 344 659 287Q704 271 713 314C662 349 533 383 439 359Q344 397 239 362Z',343,278,375,393,'#7c3818','#d28a50','#944417','#e8a262');
      ply('M519 84Q656 45 776 94Q803 108 789 151L759 226Q752 253 712 245Q641 219 548 246Q495 259 485 213L468 135Q459 97 519 84Z',487,102,764,209,...wood);
      ply('M511 85Q646 47 759 88Q785 96 774 137L741 215Q732 237 699 229Q629 209 537 233Q498 239 488 207L468 134Q459 97 511 85Z',482,141,784,113,'#b8672d','#d79151','#ad5524','#663017');
      if(!alt){
        path('M490 209Q501 239 539 231Q634 209 699 228Q733 239 742 215L773 139M242 359Q345 396 439 359Q536 383 711 314',null,'#ffca89',3);
        path('M478 107Q501 78 615 70M519 239Q637 211 704 236M251 369Q352 400 440 364',null,'#fed28a88',1.7);
      }break;
    }
    case 'E02': {
      bg(grad(0,0,0,437,'#6d8a9e','#d4dbd1','#f1e5d1'));
      oval(699,140,66,66,'#fdedc7');
      for(let j=0;j<3;j++) for(let x=-25;x<1010;){
        const y=110+rand()*197+j*47,w=rand()*72+31;
        rect(x,y,w,498-y,['#b8bbb3','#8a9593','#616965'][j]);
        for(let k=x+5;k<x+w-6;k+=9) for(let l=y+10;l<472;l+=15) if(rand()>.34) rect(k,l,5,8,'#1d292a65');
        x+=w+rand()*7;
      }
      function grid(x1,y1,x2,y2,x3,y3,x4,y4,n,m,c) {
        path('M'+x1+' '+y1+'L'+x2+' '+y2+' '+x3+' '+y3+' '+x4+' '+y4+'Z',c);
        for(let i=0;i<=n;i++){
          const f=i/n;
          line(x1+(x2-x1)*f,y1+(y2-y1)*f,x4+(x3-x4)*f,y4+(y3-y4)*f,black,1.8);
        }
        for(let i=0;i<=m;i++){
          const f=i/m;
          line(x1+(x4-x1)*f,y1+(y4-y1)*f,x2+(x3-x2)*f,y2+(y3-y2)*f,black,1.8);
        }
      }
      if(!alt){
        grid(692,278,1060,137,1060,471,692,409,17,11,'#d2d6cf');
        grid(203,139,692,278,692,409,203,523,16,9,'#9a9f98');
        grid(-1,39,203,139,203,523,-1,611,5,9,'#dce0d8');
      }
      rect(0,438,1000,322,'#c2c3bb');
      for(let i=-8;i<=8;i++) line(446,438,446+i*191,754,'#48473d',1.8);
      for(let j=0;j<10;j++){const y=438+8*(1.52**j);line(0,y,1000,y,black,2);}
      shadow(474,687,546,110,.43);
      grid(215,519,820,519,820,698,215,698,14,4,'#b7b6ac');
      grid(348,397,677,397,820,519,215,519,14,5,'#f7f3e6');
      oval(448,476,66,13,'#15151738');oval(480,430,45,45,radial(495,409,61,'#ffae62','#d83418','#3a170e'));
      flecks(14850,'#24170a27',3,2);break;
    }
    case 'E03': {
      bg(grad(0,0,0,750,'#ebd7cb','#f4e9e1','#ddc8bb'));shadow(500,688,372,41,.28);
      function shelf(x,y,w,h,a,c,pattern=false){
        at(x,y,a,()=>{
          path('M0 0L21 -12H'+(w+21)+'L'+w+' 0Z',alt?black:'#f5e8d9',black);
          path('M'+w+' 0l21 -12v'+h+'l-21 12Z',alt?black:'#383035',black);
          rect(0,0,w,h,alt?black:c);
          g.strokeStyle=black;g.lineWidth=2;g.strokeRect(0,0,w,h);
          if(pattern&&!alt) {
            g.save();g.beginPath();g.rect(0,0,w,h);g.clip();
            for(let i=0;i<w*h/250;i++) at(w*rand(),h*rand(),tau*rand(),()=>path('M-6 -3H0V4H7',null,black,3));
            g.restore();
          }
        });
      }
      shelf(357,587,286,98,0,'#f3eee6',true);
      shelf(271,556,458,31,0,'#1d2121');
      shelf(253,360,260,30,1.01,'#20b3ae');shelf(749,367,260,29,2.11,'#eb694e');
      shelf(455,429,136,32,Math.PI/2,yellow);shelf(543,429,136,32,Math.PI/2,yellow);
      shelf(154,390,692,37,0,'#f75e52');
      shelf(306,392,196,34,-1.16,'#f9e480');
      shelf(662,397,192,34,-1.99,'#4a79c3');
      shelf(98,296,142,29,.71,'#ee9fb1');shelf(883,316,142,29,2.44,'#ee9fb1');
      shelf(248,226,506,37,0,'#222021');
      shelf(316,75,210,26,.68,'#fff9e8',true);shelf(670,96,187,26,2.46,'#fff9e8',true);
      shelf(455,116,100,112,0,'#24b6b1');
      shelf(420,77,146,38,0,'#f26855');
      if(!alt){
        rect(381,607,237,50,'#202121');rect(385,610,228,42,'#f3ce4a');
        oval(498,626,8,8,black);oval(504,161,15,15,black);
      }
      break;
    }
    case 'E04': {
      bg(grad(0,0,200,742,'#8ba3ae','#e4e5d7','#e9e6d8'));
      const concrete=grad(90,0,955,530,'#d2bfa2','#939389','#bbb39d');
      path('M0 507L1000 472V750H0Z',grad(0,480,0,724,'#6e7067','#cfbda1'));
      for(let i=0;i<=11;i++) line(i*114,750,810,462,'#1c1c1a65',1.5);
      for(let j=0;j<5;j++) {
        const y=555-j*152, v=505-j*68;
        path('M-5 '+y+' L823 '+v+'v-72L-5 '+(y-158)+'Z','#252926');
        for(let i=7;i>=0;i--){
          const t=1/(1+i*.176), x=1480-1501*t;
          const yy=464+(y-464)*t;
          const depth=alt?15:106;
          at(x,yy,0,()=>{
            path('M0 0V-148H'+depth+'V-10Z',grad(0,-128,0,-10,'#181c19','#474a43','#8e8b79'));
            rect(0,-153,46,156,concrete);
            for(let k=0;k<4;k++) rect(4+k*10,-151,1,149,'#28251c39');
          },t);
        }
        path('M-16 '+(y-151)+'L827 '+(v-68)+'v20L-16 '+(y-102)+'Z',concrete);
        path('M-16 '+(y-102)+'L827 '+(v-48)+'l21 17L-16 '+(y-102+(alt?7:42))+'Z','#2d302bd6');
        line(-15,y-148,826,v-67,'#f2e8cf',3);
      }
      path('M796 532V163L906 108V551Z','#ab9e83');
      path('M906 551V108L1050 135V604Z','#5f6158');
      for(let x=802;x<906;x+=13) line(x,163-(x-796)*.5,x,532+(x-796)*.17,'#251f1c47',2);
      for(let y=190;y<543;y+=55) line(798,y,906,y-((470-y)*.17),'#2c312b4f',2);
      path('M-20 583L802 525V544L-26 697Z',concrete);
      path('M-11 701L804 542L1041 608V657L811 552L-11 743Z','#312d24a1');
      path('M0 592L811 525V505L0 548Z','#8a867a');
      for(let i=0;i<43;i++) {
        const x=832-i*i*.49;
        line(x,485+x*.019,x,594-x*.078,black,2);
      }
      line(0,485,830,501,black,6);
      shadow(756,592,42,7,.39);oval(752,534,5,6,black);
      path('M749 540L758 539L765 564H760L764 590H759L751 569L746 593H740Z',black);
      flecks(49000,'#1e1e182b',3.5,3);flecks(23200,'#fffbdf42',2,3);break;
    }
    case 'E05': {
      bg(grad(0,0,0,750,'#82999d','#294755','#87a098'));
      g.lineJoin=g.lineCap='round';
      for(let x=43;x<1022;x+=75){
        rect(x,0,6,750,'#253735');
        for(let y=32;y<750;y+=141) rect(x+6,y,68,128,rand()>.6?'#ffffff1c':'#05243327');
      }
      for(let y=26;y<820;y+=143) {
        rect(0,y,1000,30,'#202820');
        rect(0,y,1000,17,grad(0,y,0,y+16,'#f8f8ec','#989d93','#d3d5c9'));
        for(let x=-75;x<1040;x+=107){
          line(x,y+16,x+54,y+121,'#e1e4d8',5);line(x+54,y+121,x+107,y+16,'#d2dace',5);
        }
      }
      function pipe(d,w,c,hi) {
        at(10,10,0,()=>path(d,null,'#10171466',w+3));
        path(d,null,'#142423',w+3);path(d,null,c,w);
        at(-w*.15,-w*.12,0,()=>path(d,null,hi,w*.55));
        at(-w*.26,-w*.19,0,()=>path(d,null,'#fcffff60',w*.099));
      }
      pipe('M90 803V185Q90 126 153 126H447Q485 126 485 72V-75',58,'#295344','#539768');
      pipe('M-53 663H341Q397 663 397 609V341Q397 284 454 284H1034',57,'#a1251e','#ed5035');
      pipe('M1017 85H812Q758 85 758 150V599Q758 679 825 679H1009',76,'#bb8128','#f6b827');
      for(let x=185;x<1052;x+=322) {
        pipe('M'+x+' -12V780',35,'#8b8e83','#edeee4');
        for(let y=26;y<816;y+=143) {
          rect(x-23,y-7,46,19,'#dadcd0');
          for(let k=-1;k<=1;k+=2) oval(x+k*15,y+2,4,4,'#3d443e');
        }
      }
      if(alt) bg('#121f32bf');
      pipe('M286 -67V361Q286 424 344 424H830Q917 424 917 473V492Q917 550 850 550H685',73,'#0b3e79','#238bd2');
      for(let x=380;x<844;x+=86) rect(x,385,9,78,grad(0,385,0,463,'#37405e','#d2d9e2','#5b6c76'));
      for(let y=35;y<357;y+=70) rect(247,y,77,9,grad(247,0,324,0,'#48596f','#c2ccd3','#435667'));
      oval(689,550,16,39,'#263238','#dce7ea',5);
      if(alt) path('M769 538L750 550L769 563M573 411L591 424L573 437M271 274L285 294L298 274',null,paper,7);
      break;
    }
    case 'F01': {
      bg('#dfddd0');
      // 仅切换两张固定的丝印版，避免自动运动引起频闪。
      for(const sign of [-1,1]) at(500+sign*86,375,sign*(alt ? .27 : .085),()=>{
        g.beginPath();g.arc(0,0,319,0,tau);g.clip();
        for(let u=-464;u<=464;u+=13) {
          g.beginPath();
          for(let y=-324;y<=325;y+=5) {
            const d=Math.exp(-(u*u+y*y)/62000);
            g.lineTo(u+114*d*sin(y*.012),y);
          }
          g.strokeStyle=sign>0?'#274744a3':'#484055a3';g.lineWidth=6;g.stroke();
        }
      });
      break;
    }
    case 'F02': {
      bg(grad(0,160,997,706,'#ebe7d6','#ede6d5','#a49a83'));
      function mobile(shaded){
        const wire=shaded?'#26180461':'#242323';
        const blade=(x,y,w,h,a,c)=>{
          at(x,y,a,()=>{
            path('M-100 0C-70 -93 51 -135 103 -38C139 70 -37 152 -100 0Z',shaded?wire:grad(-10,-76,7,99,c[0],c[1]),shaded?null:'#3e301b99',1);
          },w/100,h/100);
        };
        const reach=alt?163:271, low=alt?-15:51;
        line(495,-2,495,135,wire,3);
        path('M'+(495-reach)+' '+(202+low)+'Q371 155 495 145Q652 134 741 167',null,wire,5);
        oval(495,140,7,9,null,wire,3);
        line(740,166,740,311,wire,3);
        blade(760,335,alt?65:139,92,alt?-.8:.26,['#352f2a','#131314']);
        at(495-reach,202+low,alt?-.2:.1,()=>{
          line(0,-3,0,110,wire,3);
          path('M-127 150Q-27 81 236 137',null,wire,4);
          line(-127,150,-127,203,wire,3);
          blade(-106,225,alt?113:71,56,-.48,['#dc3319','#962411']);
          line(236,137,236,257,wire,2.5);
          path('M111 281Q229 243 426 289',null,wire,3);
          blade(133,291,61,21,alt ? .9 : -.29,['#1d4d81','#0e2842']);
          blade(423,303,alt?82:124,47,alt?-.71:.15,['#ffbd22','#e79d08']);
          blade(241,266,38,19,-.6,['#3a332c','#171718']);
        });
      }
      at(74,58,0,()=>{g.globalAlpha=.52;mobile(true);});
      mobile(false);break;
    }
    case 'F03': {
      bg('#eac888');
      for(let i=0;i<8;i++){
        const hue=[yellow,'#f47e98','#43b9b3',red,'#269aa1','#ef4c33',yellow,'#ec759e'][i];
        at((i%4)*250,Math.floor(i/4)*375,0,()=>{
          rect(0,0,250,375,hue);
          dots(3,3,244,369,9,2,'#20252555');
          at(130,180,-.09,()=>{
            oval(13,143,86,21,black);
            path('M-66 -130L-78 -106V116L-66 139Q0 158 66 139L78 116V-106L66 -130Z',paper,black,6);
            const label=alt&&i===2?'#145399':'#df342a';
            rect(-75,-97,150,197,label);
            rect(40,-97,31,197,'#15121552');
            rect(-63,-97,11,197,'#fff7db87');
            dots(-74,-96,148,186,8,1.9,'#1310138c');
            oval(0,-133,70,18,paper,black,5);oval(0,-132,60,11,null,black,2);
            oval(8,-131,16,6,black);oval(-17,-131,16,6,null,black,2);
            at(-67,33,-.25,()=>{
              type('FIZZ',5,6,99,black,133,'Impact');type('FIZZ',0,0,99,paper,133,'Impact');
            });
            type('S O D A',-40,68,18,paper,77);
            path('M-77 106Q0 124 77 106M-67 130Q0 144 67 130',null,black,3);
          });
        });
      }
      break;
    }
    case 'F04': {
      bg(grad(205,0,0,563,'#192d34','#457069','#959370'));
      rect(0,535,1000,215,grad(0,543,0,752,'#976436','#b78045','#623d22'));
      for(let i=0;i<210;i++){
        const y=535+rand()*215;
        line(rand()*670,y,rand()*1000,y+rand()*5,'#38241840',rand()*2);
      }
      shadow(511,614,481,38,.49);
      path('M308 605L615 605L973 700L416 632Z','#39291d7d');
      rect(300,90,312,517,grad(300,0,610,0,'#342a24','#ac9367','#5c4834'));
      rect(307,98,298,507,'#2a241c');
      rect(315,106,282,493,'#cbb589');
      rect(323,115,266,484,grad(0,115,0,456,'#295d8c','#83b7c6','#ffe2b8'));
      for(let j=0;j<3;j++) {
        const x=368+rand()*144,y=168+rand()*178;
        for(let i=0;i<55;i++){
          const a=rand()*110-55;
          oval(x+a,y-rand()*(48-Math.abs(a)*.68),9+rand()*12,8+rand()*11,'#fff5d738');
        }
      }
      rect(323,441,266,158,grad(0,440,0,604,'#2c6070','#327791','#749c94'));
      for(let i=0;i<510;i++) rect(324+rand()*246,442+rand()*155,rand()*19,1.1,'#ffedbe6e');
      path('M419 450L450 444L441 453H425Z',black);
      path('M435 406L435 442H417Z M437 418V440H448Z',paper);
      if(!alt) path('M586 599L719 665H425L330 599Z','#ffe8a272');
      at(alt?323:589,115,0,()=>{
        if(!alt) g.transform(.53,-.18,0,1,0,0);
        rect(0,0,266,486,grad(0,32,244,477,'#70432c','#442c21','#301c15'));
        for(const y of [22,242]){
          rect(20,y,224,202,'#2c211a');rect(23,y+4,221,197,'#917152');rect(31,y+9,202,182,'#59402a');
          rect(36,y+15,188,172,grad(0,y,64,y+163,'#41271b','#6d4831'));
        }
        oval(243,236,12,14,radial(240,229,16,'#fff3bc','#c29242','#3b1e10'));
      });
      shadow(224,645,152,22,.65);
      const egg='M154 642C89 625 113 499 174 487C234 473 299 610 230 638Q196 657 154 642Z';
      path(egg,radial(162,526,130,'#fff9e4','#dfc9a3','#866a46','#46311a'));
      flecks(24337,'#241d1930',2.4,2.2);break;
    }
    case 'F05': {
      bg(grad(0,0,0,750,'#b2aca1','#eee9df','#e6e1d5'));
      path('M0 361L1000 240V750H0Z',grad(0,344,52,750,'#b4ada0','#e0d6c7'));
      line(0,361,1000,240,'#6d685f',4);
      for(let i=-4;i<12;i++) line(i*115,750,798,263,'#493c3029',1.8);
      for(const y of [373,453,589]) line(0,y,1020,y-134,'#48392822');
      for(let i=4;i>=0;i--){
        const k=1-i*.106, x=alt?82+i*201:202+i*144, y=alt?632-i*49:608-i*36;
        at(x,y,0,()=>{
          path('M-146 -16L40 -95L265 -83L171 0H0Z','#58493751');
          shadow(78,-8,187,35,.52);
          path('M0 0V-175L171 -193V-17Z',grad(0,-175,123,-8,'#8e8073','#494239'));
          path('M0 -175L80 -252L250 -267L171 -193Z',grad(66,-253,76,-177,'#f6f3ed','#c9c3af'));
          path('M171 -17V-193L250 -267V-94Z',grad(171,0,258,0,'#8a867c','#b5aa95'));
          line(171,-193,171,-17,'#fff9e6a8',1.4);
          for(let j=0;j<105;j++){
            const u=rand()*170;
            line(u,-u*.1,u,-175-u*.1,'#f2e7c510',1);
          }
        },k*.6);
      }
      break;
    }
    case 'F06': {
      bg('#9e351f');
      // 轻薄的釉层和参差的画布边，不随视角重采样。
      for(let i=0;i<8;i++) {
        const x=alt?84:95,w=alt?380:430;
        for(const [left,width,c] of [[x,w,'#fa9630a9'],[alt?537:525,alt?376:391,'#841830be']]){
          const t=73+rand()*12,h=607-rand()*9;
          rect(left,t,width,h,c);
          for(let j=0;j<450;j++) {
            const a=left+rand()*width;
            rect(a,t-rand()*29,2+rand()*12,h+rand()*47,c);
            rect(left-rand()*17,rand()*h+t,width+rand()*33,rand()*7,c);
          }
        }
      }
      for(let i=0;i<1130;i++) rect(rand()*1000,0,rand()*2,750,rand()>.5?'#f99c5708':'#35181909');
      flecks(27591,'#ffce8421',4,2);break;
    }
    case 'G01': {
      const violet='#4d2262', orange='#ed5d2f', lemon='#f9c545';
      bg(violet);
      for(let i=0;i<48;i++) at(500,375,i*tau/48,()=>{
        path('M0 0C-175 -230 207 -328 0 -731L86 -718C254 -302 -98 -227 0 0Z',i%2?orange:lemon);
      });
      for(let i=0;i<10;i++) oval(500,376,444-i*8,327-i*8,i%2?violet:i%4?orange:lemon);
      for(let j=0;j<2;j++) {
        const word=j?'SUN':'LIQUID', pitch=j?189:110;
        for(let i=0;i<word.length;i++){
          const f=i-(word.length-1)*.5,a=alt?0:.188*f;
          at(500+pitch*f,(j?563:369)+(j?-1:1)*(alt?0:17*f*f),j?-a:a,()=>{
            const size=(j?213:236)-(alt?0:13*f*f);
            type(word[i],-pitch*.48,0,size,lemon,pitch*.95,'Georgia');
            type(word[i],-pitch*.48+2,-5,size,orange,pitch*.94,'Georgia');
          });
        }
      }
      at(500,168,.02,()=>{
        for(let j=0;j<18;j++) at(0,0,j*tau/18,()=>oval(0,-27,6,19,lemon));
        oval(0,0,21,21,orange);oval(0,0,8,8,violet);
      });
      type('F I L L M O R E',387,612,32,lemon,231,'Georgia');
      break;
    }
    case 'G02': {
      bg('#e4dfc6');
      at(110,62,.08,()=>{
        tear(-50,-50,745,664,black);
        for(let i=0;i<165;i++) rect(-22,13+rand()*584,590+rand()*68,rand()*2.1,'#f0ead34c');
        const jaw='M-16 30Q109 -142 282 -81Q371 -123 548 -38Q504 155 274 145Q92 118 -16 30Z';
        at(129,316,-.31,()=>{
          path(jaw,paper,black,9);
          path('M46 26Q205 -60 273 -27Q382 -65 507 -28Q377 125 197 69Z',black);
          for(let i=0;i<8;i++){
            at(93+i*48,-22+(i-4)**2*2,-.05+i*.011,()=>{
              path('M0 0L41 -9L39 31Q17 38 2 30Z',paper,black,3);
            });
          }
          if(!alt) dots(88,-21,367,52,5,1.22,'#151314b5');
          path('M319 -133L382 147Q391 181 362 177Q346 177 341 151L296 -83Q292 -108 308 -116L323 -115',null,black,15);
          path('M319 -133L382 147Q391 181 362 177Q346 177 341 151L296 -83Q292 -108 308 -116L323 -115',null,paper,6);
        });
      });
      for(const [s,x,y,w,a] of [['CUT',48,71,158,-.09],['NOISE',119,509,164,.02]]) {
        for(let i=0;i<s.length;i++) at(x+i*w,y+rand()*41,a+(rand()-.5)*.3,()=>{
          const paper2=i%2?paper:'#db2835';
          tear(-10,-43,w,197,paper2);type(s[i],0,107,166,black,w-31,i%2||s[i]==='I'?'Georgia':'Impact');
        });
      }
      at(596,59,.24,()=>{tear(0,-18,336,140,paper);type('NO. 07',17,83,98,black,291,'Courier New');});
      at(787,333,-.68,()=>tear(-26,-14,230,72,'#a1966dba'));
      at(18,194,-.82,()=>tear(-19,-14,230,63,'#cfc5a5aa'));
      flecks(alt?28400:12166,'#180f1499',alt?7:3,3);
      flecks(alt?18500:8397,'#f5efd7ab',alt?8:4,3);
      if(alt) for(let i=0;i<20;i++) rect(0,rand()*750,1000,rand()*3,'#171615a9');
      break;
    }
    case 'G03': {
      bg('#c4c2a2');
      rect(0,0,502,750,'#222c35');
      at(239,407,-.25,()=>{
        for(let i=0;i<42;i++){
          const r=rand()*245;
          oval(-81,78,r*1.08,r*1.23,null,rand()>.4?'#bfd4c951':'#1d171480',rand()*12);
        }
        path('M-243 111L162 -250L138 -76L202 -100L173 246L71 103L-47 244L-8 38Z','#ddd6bd57');
      });
      type('03',30,159,167,paper,141,'Georgia');
      type('FIELD RECORDINGS',551,71,33,black,326,'Courier New');
      type('vol. xii',552,113,24,black,111,'Georgia');
      const words=['sand collects in the seams','the edge begins to flicker','we left the street behind','only the room tone remains','magnetic tape runs again','a thin line on the water','until it all turns to dust','sound leaks from the wall'];
      for(let col=0;col<2;col++) for(let i=0;i<26;i++){
        type(words[(i+col*3)%words.length],551+col*213,219+i*18,12,black,192-rand()*32,'Georgia',500);
      }
      at(alt?118:35,alt?576:462,-.12,()=>{
        for(let i=0;i<5;i++) at(i*169,-rand()*43,(rand()-.5)*.29,()=>{
          const f=i%2?'Georgia':'Impact', h=303+rand()*135;
          type('drift'[i],alt?51:8,alt?39:8,h,'#ee4c2e',183,f);
          type('drift'[i],0,0,h,'#080e13',183,f);
          if(i<3)type('drift'[i],-6,-3,h,paper,183,f);
        });
      });
      for(let i=0;i<134;i++) rect(rand()*898,rand()*750,rand()*245,rand()*4,'#1e191372');
      flecks(23682,'#111018aa',3,3);flecks(17320,'#f1ebcdaa',5,3);
      rect(456,0,79,750,grad(456,0,535,0,'#100f0f00','#100f0fd2','#1c0d0300'));
      break;
    }
    case 'G04': {
      bg(radial(466,395,568,'#5c28d7','#101849','#060819'));
      const lime='#c3f93c',ice='#7ae2ed';
      for(let i=0;i<21;i++){
        line(500,355,-580+105*i,750,'#71b9d780');
        const y=433+313*(i/21)**3;line(0,y,1000,y,'#71b9d75c');
      }
      if(!alt){
        const fill=grad(0,107,0,610,'#fcfce9','#327ab7','#5b00ab','#0b0431');
        oval(503,359,259,259,fill);
        g.save();g.beginPath();g.arc(503,359,259,0,tau);g.clip();
        for(let i=-7;i<=7;i++){
          oval(503,359,259*Math.cos(i*.207),259,null,'#c8f2ff94',2);
          const y=sin(i*.207)*259,r=cos(i*.207)*259;
          oval(503,359+y,r,r*.091,null,'#c8f2ff8c',2);
        }
        g.restore();
        for(let i=0;i<10;i++) oval(506,356,492-i*4,106-i*7,null,i%2?lime:'#dfffa1',4,-.33);
        type('O R B I T A L',90,463,182,'#130726',817,'Impact');
        type('O R B I T A L',83,449,182,lime,817,'Impact');
        type('X L I I',437,706,35,ice,128,'Courier New');
      }else{
        type('ORBITAL     X L I I',74,134,88,lime,837,'Impact');
        line(75,166,924,166,lime,5);
        type('FRI   18   MAY',72,296,124,paper,845,'Impact');
        type('23.00  —  06.00',76,397,90,ice,818,'Courier New');
        rect(70,475,849,150,lime);
        type('MEET AT GATE 4',92,573,86,black,796,'Impact');
        type('S O U T H   W A R E H O U S E',83,682,36,paper,812);
      }
      break;
    }
    case 'G05': {
      const sky=grad(0,0,0,451,'#2057ab','#298ed4','#99dae5');
      bg(sky);
      for(let i=0;i<29;i++) {
        const x=rand()*866,y=230+rand()*106;
        oval(x,y,rand()*58,rand()*3,'#fff4e799');
      }
      rect(0,369,1000,89,grad(0,369,0,458,'#004f99','#4cbee0'));
      rect(0,432,1000,319,'#fae1c4');
      path('M340 488L1025 488V770H-98Z',grad(0,489,0,745,'#1598c4','#39c7d5','#04accb'));
      for(let i=0;i<245;i++){
        const y=495+rand()*261,x=353-(y-489)*1.45+rand()*689;
        rect(x,y,rand()*108,rand()*3,'#d2f1dd94');
      }
      path('M-35 724L338 483H1000',null,'#ffffff',11);
      path('M-9 752L341 498H1016',null,'#195484',8);
      path('M548 434L713 265L1022 265V455Z','#eceee0');
      rect(638,255,368,192,'#ffe6cf');
      rect(676,288,324,129,'#2c4480');
      path('M691 415L729 288H807L770 415Z M808 415L846 288H869L830 415Z','#679ec1');
      for(let x=688;x<1012;x+=93) rect(x,292,7,125,'#fff3df');
      rect(580,241,438,23,'#fff4e3');rect(638,264,370,31,'#f1a690');
      rect(903,126,66,115,'#ea8973');rect(891,126,24,115,'#fedfbd');
      function palm(x,y,k) {
        at(x,y,0,()=>{
          path('M-12 0Q11 -146 39 -304L51 -304Q27 -148 18 0Z','#522f3d');
          for(let i=0;i<22;i++) line(-6+i*2,-13*i,14+i*1.8,-13*i-2,'#9c6a5c',4);
          for(let j=0;j<12;j++) at(45,-302,Math.PI*j/6,()=>{
            const hue=j%3===0?'#168572':'#094950';
            const r=94+rand()*86;
            g.beginPath();g.moveTo(0,0);
            for(let i=0;i<34;i++){
              const u=i/33,v=-42*sin(u*3)+u*40;
              g.lineTo(r*u,v-(i%2?0:18*sin(u*3.14)));
            }
            for(let i=33;i>=0;i--){
              const u=i/33,v=-42*sin(u*3)+u*40;
              g.lineTo(r*u,v+(i%2?5:27*sin(u*3.14)));
            }
            g.closePath(); g.fillStyle=hue;g.fill();
          },1, .71);
        },k);
      }
      palm(78,453,1.06);palm(469,430,.56);
      path('M0 455L197 433L405 438L101 469Z','#6c72a77d');
      type('Poolside',385,127,87,'#fff9e9',377,'Georgia',500);
      type('S T E R E O',537,165,19,'#fff9e9',118);
      if(alt) rect(0,0,1000,369,'#eeebdd');
      break;
    }
    case 'G06': {
      bg(grad(0,0,0,750,'#ac9981','#c4b5a2','#8b806e'));
      for(let j=0;j<12;j++){
        const y=j*67;
        rect(0,y,1000,4,'#514b44');rect(0,y+4,1000,3,'#d6cbb8');
        for(let i=-1;i<6;i++) {
          const x=i*202+j%2*101;
          rect(x,y,5,68,'#5d554b');rect(x+5,y+6,100,57,'#44211c18');
        }
      }
      flecks(33750,'#170e0e36',3.1,3.6);
      const letters=['M124 501L185 207L323 221M122 358L254 342','M409 189L330 477L508 458','M587 225C490 233 450 469 556 464C657 448 733 188 587 225Z','M704 207L701 465L812 296L801 472L939 203'];
      g.lineJoin='round';g.lineCap='round';
      at(11,123,-.116,()=>{
        if(!alt){
          for(let i=0;i<81;i++) {
            const x=45+rand()*852, y=215+rand()*252;
            oval(x,y,17+rand()*80,rand()*129,'#263238');
            if(i%6===0) line(x,y,x,y+189,'#132729',2+rand()*6);
          }
          for(let i=0;i<84;i++) {
            const c=i%2?'#85e2d6':'#ec5276';
            oval(rand()*981,70+rand()*551,rand()*13,rand()*13,c);
          }
          for(const [x,y,c,w] of [[15,41,'#ffdc66',152],[12,29,'#111624',148],[0,0,'#fadde8',130],[0,0,'#20213e',119]]){
            at(x,y,0,()=>letters.forEach(d=>path(d,null,c,w)));
          }
        }
        letters.forEach(d=>{
          if(alt) path(d,null,'#1c2134',21);
          else {
            path(d,null,'#211933',105);
            path(d,null,grad(0,147,0,518,'#fff5b0','#ffa43d','#eb3857','#ae2070'),80);
            at(-13,-13,0,()=>path(d,null,'#fff5d775',16));
          }
        });
        if(!alt) {
          path('M66 584Q339 530 864 573L814 548L944 580L828 612L858 591Q446 549 66 584Z','#b4edda','#1e2136',7);
          path('M78 170L44 78L115 118L161 42L176 121L246 83L203 172Z',yellow,black,10);
        }
      },.908);break;
    }
    default: g.restore(); throw new Error('Unknown study '+code);
  }
  g.restore();
}

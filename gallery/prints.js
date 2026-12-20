// 原创馆内习作。每幅在同一张纸上重绘两个状态，近看时可以拆层比较。
import { paintDG } from './prints-dg.js';
import { paintHJ } from './prints-hj.js';

export function drawStudy(canvas, code, alt = false, phase = 0) {
  const g = canvas.getContext('2d');
  const ink = '#19272a', paper = '#faebcc', red = '#b82c25', gold = '#e0b764', blue = '#214a74';
  const tau = Math.PI * 2;
  g.save();
  g.scale(canvas.width / 1000, canvas.height / 750);
  g.lineJoin = g.lineCap = 'round';
  const rect = (x,y,w,h,c) => { g.fillStyle=c; g.fillRect(x,y,w,h); };
  const bg = c => rect(0,0,1000,750,c);
  function paint(c,s,w) {
    if(c) { g.fillStyle=c; g.fill(); }
    if(s) { g.strokeStyle=s; g.lineWidth=w; g.stroke(); }
  }
  function oval(x,y,r,h,c,s,w=2,a=0) {
    g.beginPath(); g.ellipse(x,y,r,h,a,0,tau); paint(c,s,w);
  }
  function line(data,c,w=2,fill) {
    const p = new Path2D(data);
    if(fill) {g.fillStyle=fill;g.fill(p);}
    if(c) {g.strokeStyle=c;g.lineWidth=w;g.stroke(p);}
  }
  function local(x,y,a,draw,scale=1) {
    g.save();g.translate(x,y);g.rotate(a);g.scale(scale,scale);draw();g.restore();
  }
  function radial(n,x,y,fn) {
    for(let i=0;i<n;i++) local(x,y,i*tau/n,()=>fn(i));
  }
  function text(t,x,y,size,c,font='Georgia, "Songti SC", SimSun, serif',weight=500) {
    g.fillStyle=c;g.font=weight+' '+size+'px '+font;g.textAlign='center';g.fillText(t,x,y);
  }
  function flower(x,y,r,c,mid,n=8) {
    radial(n,x,y,()=>oval(0,-r*.57,r*.21,r*.5,c)); oval(x,y,r*.24,r*.24,mid);
  }
  function grad(...cols) {
    const f=g.createLinearGradient(0,0,0,750);
    cols.forEach((c,i)=>f.addColorStop(i/(cols.length-1),c));return f;
  }
  function rim(x,y,w,h,c,d=4) {
    g.strokeStyle=c;g.lineWidth=d;g.strokeRect(x,y,w,h);
  }
  function polygon(x,y,r,n,c,s,w=2,turn=0,notch=1) {
    g.beginPath();
    for(let i=0;i<2*n;i++){
      const a=turn+Math.PI*i/n, rr=i%2 ? r*notch:r;
      g.lineTo(x+rr*Math.cos(a),y+rr*Math.sin(a));
    }
    g.closePath();paint(c,s,w);
  }
  function threads(dx,dy) {
    for(let x=1;x<1000;x+=dx) rect(x,0,dx*.45,750,'#2c110d30');
    for(let y=0;y<750;y+=dy) rect(0,y,1000,dy*.36,'#ffefc531');
  }
  switch(code) {
    case 'A01': {
      bg('#edcb91');
      const tones=['#301e29','#9d3023','#d36033','#f4ba70','#edcf95','#9b4935','#5f2f35','#211d2d','#ca5b37','#94422b','#db9553','#f2cc8f','#342332'];
      for(let i=0;i<tones.length;i++){
        for(let x=0;x<1000;x+=10) {
          const wave = Math.sin(x/132+i*.66)*23+Math.sin(x/250+1.5*i)*40;
          rect(x,Math.floor((i*56+(alt?0:wave))/6)*6,10,760,tones[i]);
        }
      }
      if(!alt) {
        for(let i=0;i<5;i++) polygon(98+i*201,367,94,4,i%2?paper:'#b53623',ink,8,0,.707);
        for(let i=0;i<5;i++) for(let k=0;k<3;k++) polygon(98+i*201,367,65-k*21,4,[ink,gold,red][k],null,0,0,.707);
      }
      for(let i=0;i<15;i++)for(let y of [i*8,750-i*8]) rect(0,y,1000,4,i%3===0?paper:ink);
      threads(3,5);break;
    }
    case 'A02': {
      bg('#33211f');
      const palette=['#e3950e','#2c492c','#c13720','#efb818','#271d24'];
      for(let i=0;i<8;i++) local(i*125+(alt?10:0),0,0,()=>{
        if(alt)g.scale(.83,1);
        rect(0,0,125,750,palette[i%2?1:3]);
        for(let j=0;j<24;j++)rect(j*5,0,2,750,palette[(j+1)%5]);
        for(let k=-1;k<5;k++){
          const y=195*k+(i%2)*96;
          rect(0,y,125,122,palette[(i+k+6)%5]);
          for(let z=0;z<13;z++)rect(0,y+z*9,125,4,palette[(k+z+3)%5]);
          for(let z=0;z<4;z++) polygon(62,y+59,60-z*14,4,palette[(2*i+z)%5],null,0,0,.71);
          rect(0,y+132,125,9,ink);rect(0,y+152,125,6,gold);
        }
      });
      threads(4,3);break;
    }
    case 'A03': {
      bg('#f3dbab'); const r=alt?paper:'#df4e2a', b=alt?paper:'#418f83';
      rim(40,40,920,670,ink,5);rim(49,49,902,652,r,7);
      for(let i=0;i<11;i++)for(const y of [92,658])flower(100+i*80,y,27,b,red,7);
      line('M438 528 Q180 600 119 318 Q239 466 349 345 Q300 251 98 205 Q285 128 468 262',ink,7,r);
      for(let i=0;i<5;i++)line('M400 '+(470-i*25)+' Q180 '+(510-i*50)+' 146 '+(223+i*9),ink,4);
      line('M674 220 Q620 110 743 169 Q845 121 782 223 L913 246 789 284 728 252',ink,6,r);
      line('M316 400 Q433 240 550 301 Q718 371 656 245 Q732 154 798 235 Q838 584 559 522 Q390 514 316 400Z',ink,7,b);
      oval(746,242,24,22,paper,ink,4);oval(753,241,12,14,ink);
      line('M348 364 Q585 246 652 393 Q498 531 348 364Z',ink,6,r);
      for(let i=0;i<7;i++)line('M'+(385+i*30)+' 365q26 39 61 18',ink,4);
      line('M507 523l-9 50 -43 11m151-67 21 49 34 9',ink,7);
      text('Ж А Р  ·  П Т И Ц А',500,627,42,ink);break;
    }
    case 'A04': {
      bg('#dabf9f');const n=alt?4:1;
      for(let i=0;i<n;i++)for(let j=0;j<n;j++)local((1000-960)/2+960*i/n,15+720*j/n,0,()=>{
        g.scale(1,.75);rect(0,0,960,960,'#f6efdc');rim(8,8,944,944,blue,7);
        radial(4,480,480,()=>{
          line('M-433 -176Q-399 -399 -184 -433Q-360 -362 -433 -176',blue,9);
          flower(-373,-373,79,blue,paper,6);
          oval(0,0,384,384,null,blue,2);
        });
        local(480,480,0,()=>{
          line('M-41 201L-82 128 -22 -94 10 -142 53 -98 97 190Z',blue,7,'#99b7ce');
          rect(-17,55,55,135,blue);
          radial(4,0,-91,()=>line('M0 0L-37 -278 -97 -237Z',blue,9,blue));
          oval(0,-91,23,23,paper,blue,8);
          for(let k=0;k<7;k++)line('M-260 '+(201+15*k)+'q58 -12 115 0t125 0t137 0t94 0',blue,6);
        });
      },1/n);break;
    }
    case 'A05': {
      bg('#e9dfcc');rect(0,495,1000,255,'#bdc1ae');
      oval(511,627,342,38,'#6c776c68');
      if(!alt)oval(490,263,309,98,'#875329');
      for(let i=0;i<3;i++) local([227,495,758][i],[238,316,238][i],0,()=>{
        if(i===2)g.scale(-1,1);
        for(let j=0;j<8;j++)line('M'+(alt?160:78)+' '+(j*4)+'H50 Q0 '+(j*4)+' 0 51 V'+(i===1?348:320),j%2?'#e6bd78':'#bf8d4d',8);
        rect(-12,49,28,i===1?302:273,'#ce9557');
        rect(-11,49,9,i===1?302:273,'#f6cf8d');
      });
      oval(490,alt?121:223,311,101,'#be8246');oval(490,alt?102:201,311,101,'#f7d08e');
      if(alt) {line('M227 178v49 M495 204v99 M758 163v60',ink,3);}
      break;
    }
    case 'A06': {
      bg('#153d56');
      [350,330,271,254,237,220,178].forEach((r,i)=>oval(500,375,r*1.15,r,[gold,paper,blue,'#dd8028',paper,blue,'#ffd671'][i]));
      if(alt) {g.filter='grayscale(100%)';bg('#ece3ca');}
      local(500,375,0,()=>{
        g.scale(1.15,1);
        radial(20,0,0,()=>{flower(0,-299,29,alt?paper:'#d67725',blue);line('M-23 -245Q-80 -319 -42 -340',blue,5);});
        radial(12,0,0,()=>line('M0 -104Q-140 -201 0 -212 Q80 -127 0 -104',blue,6,alt?paper:'#5b927c'));
        radial(24,0,0,()=>line('M0 -57L-16 -77 0 -110 12 -77Z',blue,3,alt?paper:red));
        flower(0,0,65,blue,paper);
      });g.filter='none';break;
    }
    case 'A07': {
      bg('#ead6ac');g.save();
      if(alt){g.translate(-722,-374);g.scale(2.5,2.5);}
      line('M-50 697Q300 635 453 322T997 33M310 504Q539 476 725 220M457 316Q397 186 231 119','#584e35',13);
      for(const [x,y,a] of [[198,577,-2.9],[329,424,-1.8],[441,445,.4],[629,290,0],[736,91,.5],[324,155,-2.5],[835,101,.2]]){
        local(x,y,a,()=>{line('M0 0Q63 -99 206 -22Q136 75 0 0','#817343',3,'#486e5c');line('M0 0L186 -23','#d1b86d',3);});
      }
      for(const [x,y,r] of [[206,122,85],[428,330,146],[729,212,119],[837,581,72]]) {
        flower(x,y,r,'#b94d39',gold,12);flower(x,y,r*.75,'#e98a6a',gold,10);flower(x,y,r*.51,paper,red,9);
      }
      g.restore();threads(alt?14:3,alt?8:2);break;
    }
    case 'B01': {
      bg('#ede1bd');
      for(let x=0;x<=1000;x+=29)rect(x,0,.9,750,'#b9987240');
      rim(123,75,754,600,ink,6);rim(134,85,732,580,ink,2);
      for(let x=195;x<860;x+=61)rect(x,84,1.7,582,ink);
      const book=['山居秋暝','唐王維','','空山新雨後','天氣晚來秋','明月松間照','清泉石上流','竹喧歸浣女','蓮動下漁舟','隨意春芳歇','王孫自可留',''];
      if(!alt)book.forEach((t,i)=>[...t].forEach((ch,k)=>text(ch,836-i*61,155+k*76+(i===1?177:0),i?46:53,'#120e09',undefined,700)));
      rim(61,553,39,81,red,3); text('山',81,586,26,red);text('居',81,617,26,red);
      break;
    }
    case 'B02': {
      bg(grad('#b78b37','#f4d07a','#c99b41'));
      for(let i=0;i<7;i++) for(let j=0;j<5;j++) rect(i*150,j*150,149,149,(i+j)%3?'#80540817':'#fff8b11c');
      for(let i=0;i<5;i++){
        local(110+i*195,730,0,()=>{
          line('M0 30q-190 -204 0 -330t0 -410','#254932',6);
          for(let j=0;j<7;j++){
            const x=Math.sin(j+1)*-74,y=-40-j*88+Math.cos(i)*68;
            local(x,y,j,()=>{
              line('M0 0Q-99 -26 -42 -76L19 -121Q-2 -74 48 -71Q88 -4 0 0',null,0,j%3?'#395a38':'#667e44');
              if((i+j)%3===0) {flower(39,8,62,'#304770',paper,16);flower(39,8,31,'#6785a9',paper,7);}
            });
          }
        });
      }
      if(!alt) for(let i=0;i<6;i++){rect(i*167,0,166,750,i%2?'#ffefa224':'#311d0956');rect(i*167,0,2,750,ink);}
      break;
    }
    case 'B03': {
      bg(alt?paper:grad('#294875','#f5ca96','#fdf2d3'));
      oval(689,200,109,109,alt?paper:'#db5335',ink,2);
      line('M-30 531L487 176 992 520',blue,5,alt?paper:'#4f7191');
      line('M297 308L487 176 642 282 512 248 519 273 458 244 387 304 401 264Z',null,0,paper);
      for(let i=0;i<5;i++)local(-20,366+i*84,0,()=>{
        const col=['#78999e','#527898','#2e5276','#163763','#10254d'][i];
        line('M0 5Q134 -74 320 34T627 -3Q745 -119 910 3T1080 6V280H0Z',ink,4,alt?paper:col);
        for(let k=0;k<9;k++)line('M0 '+(10+k*7)+'q134 -79 320 29t307 -37q118 -116 283 6t170 3',alt?ink:paper,k%3?1.6:4);
      });
      for(let i=0;i<4;i++)line('M'+(120+i*70)+' '+(119+Math.cos(i)*50)+'q25 -8 39 12q6 -26 40 -22',ink,4);
      break;
    }
    case 'B04': {
      bg('#e6dbbc');
      const colors=['#d36b4e','#95a7a1','#5a7771','#e8b55d','#f6e8ce','#305468','#b77075','#e9cfb7'];
      function piece(x,y,w,h,i) {
        if(i>0){
          const p=.27+.24*(1+Math.sin(y*.04+x*.125+i));
          if(w>h){piece(x,y,w*p,h,i-1);piece(x+w*p,y,w*(1-p),h,i-1);}
          else{piece(x,y,w,h*p,i-1);piece(x,y+h*p,w,h*(1-p),i-1);}
        }else{
          rect(x,y,w,h,colors[Math.floor(x+y+w)%colors.length]);rim(x,y,w,h,'#352c2040',7);rim(x+3,y+3,w-6,h-6,'#f9dfbca6',1.5);
        }
      }
      piece(0,0,1000,750,6);
      if(alt){g.globalCompositeOperation='screen';bg('#e7cca3');g.globalCompositeOperation='source-over';rim(130,5,740,740,red,3);}
      threads(3,3);break;
    }
    case 'B05': {
      bg('#cec4a5');rect(0,532,1000,218,'#827461');
      function pot(x,y,s,c,k) {
        local(x,y,0,()=>{
          g.scale(k,1);oval(27,0,173,22,'#31281975');
          const p=new Path2D('M-96 0 Q-228 -215 -99 -275 Q-33 -301 -57 -404 H57 Q42 -316 115 -272 Q219 -204 88 0Z');
          g.fillStyle=c;g.fill(p);g.save();g.clip(p);
          for(let j=0;j<20;j++) rect(-200,-25-j*17,400,4,j%3?'#faf9da26':'#1419113b');
          for(let j=0;j<5;j++) line('M-240 '+(-117-j*16)+'q52 -65 100 0t100 0t100 0t100 0t100 0',paper,6);
          oval(-111,-202,44,165,'#fff3db36');g.restore();oval(0,-404,59,12,ink,c,10);
        },s);
      }
      pot(340,556,1.11,'#3a5654',alt ? .72 : 1);
      pot(634,556,.81,'#955530',alt?1.4:.84);
      local(637,561,0,()=>{line('M-168 0Q-147 143 0 137Q157 124 168 0',null,0,'#ede3bf');oval(0,0,169,32,'#372c25',paper,8);line('M-146 52Q4 109 147 52',blue,11);});
      break;
    }
    case 'B06': {
      bg('#f7dfae');rim(20,20,960,710,'#9c4936',5);rim(31,31,938,688,'#9c4936',2);
      rect(64,64,872,406,'#769b91');oval(500,302,228,228,'#f4c67f');
      for(let i=0;i<17;i++){
        const h=65+53*Math.sin(i*4)+Math.abs(i-9)*17;
        rect(73+i*51,453-h,50,h,'#21434a');
        for(let k=1;k<h/24;k++)rect(84+i*51,449-h+22*k,26,5,gold);
      }
      line('M450 416V283L463 271V225H478V181H489L500 119L511 181H522V225H537V271L550 283V416Z',ink,3,'#ae402d');
      for(let i=0;i<7;i++)rect(470+i*10,240,4,191,gold);
      text('上  海',500,534,67,red,undefined,700);
      for(let i=0;i<5;i++)for(let x of [110+i*52,676+i*52])flower(x,511+i%2*17,21,red,gold);
      if(!alt) for(let i=0;i<12;i++) {
        const x=98+73*i; text(i+1,x,589,28,ink);
        for(let d=0;d<30;d++)text(d+1,x-27+(d%7)*9,610+Math.floor(d/7)*17,9,d%7===0?red:ink);
      }
      else text('S H A N G H A I',500,647,37,ink);
      break;
    }
    case 'B07': {
      bg('#10152b');
      for(let i=0;i<10;i++)rect(0,i*75,1000,3,'#283047');
      const tube=(p,c)=>{g.shadowBlur=alt?0:25;g.shadowColor=c;line(p,alt?'#574e53':c,14);line(p,alt?'#979496':paper,3.5);g.shadowBlur=0;};
      tube('M155 423Q378 71 681 349L876 202Q789 344 867 473L689 399Q452 580 155 423Z M326 290Q406 335 367 487M155 423L253 395','#ff2944');
      tube('M393 242Q433 77 618 111L520 259M450 509L617 562 570 463 M499 354Q604 325 604 385L485 410','#21d6d5');
      tube('M96 133H283M690 133H914M105 608H357M658 608H913','#fa3558');
      oval(288,354,18,18,null,alt?'#999':'#fce78a',8);
      g.shadowBlur=alt?0:22;g.shadowColor='#ff282e';text('金 魚',504,664,99,alt?'#888':'#ffd691');g.shadowBlur=0;break;
    }
    case 'C01': {
      const clay='#ce7741', black='#251d1e'; bg(clay);
      for(const y of [24,668])for(let x=0;x<1020;x+=56)line('M'+x+' '+y+'h48v42h-35v-28h19v14',black,7);
      for(let i=0;i<2;i++)local(253+i*494,378,0,()=>{
        const a=Boolean(i)===alt?clay:black,b=a===clay?black:clay;
        line('M-74 -200 Q-214 -263 -135 -103 M74 -200 Q214 -263 135 -103',black,18);
        const p=new Path2D('M-92 -246H92L72 -222Q41 -143 129 -111Q221 -33 90 150L52 214L84 242H-84L-52 214L-90 150Q-221 -33 -129 -111Q-41 -143 -72 -222Z');
        g.fillStyle=black;g.fill(p);g.clip(p);
        rect(-177,-108,354,235,a);for(let y of [-199,-135,-118,133,145,225])rect(-188,y,376,6,clay);
        if(i)g.scale(-1,1);
        oval(22,-75,23,24,b);
        line('M13 -39L-25 19 13 58 57 47 M-23 17 L-49 70 -96 93 M-6 -8 L-60 -25 -101 16M1 -29L55 -6 94 -63',b,20);
        line('M-24 7L-70 26 8 45Z',b,4,b);
      });break;
    }
    case 'C02': {
      bg('#ead7a9');rim(79,40,842,670,blue,9);rim(94,56,812,638,red,4);
      for(let x of [78,922])for(let i=0;i<12;i++)flower(x,74+i*55,29,i%2?blue:red,gold,6);
      const lines=['urora surgit','super montes','et prima lux','per fenestras','lente fluit.','In hac pagina',
        'scriba tenui calamo aureas','litteras pingit. In margine','parvi flores inter folia','caerulea nascuntur. Tacet','domus et umbra sensim','cedit. Manet in membrana','lumen diei.'];
      lines.forEach((str,i)=>text(str,i<6?642:500,130+i*44,32,i===0||i===5?red:ink));
      local(alt?246:155,alt?96:92,0,()=>{
        rect(0,0,263,273,blue);rim(6,6,251,261,gold,10);
        text('A',132,224,232,gold,undefined,700);
        for(let i=0;i<4;i++)flower(25+214*(i%2),26+219*Math.floor(i/2),22,red,paper,6);
        line('M16 161Q50 57 159 166T240 75',paper,3);
        flower(133,135,31,red,paper,7);
      },alt?2:1);break;
    }
    case 'C03': {
      bg('#101c2a');local(500,375,0,()=>{
        // The rose window is mounted in a square frame.
        g.scale(4/3,1);
        for(let i=0;i<5;i++)oval(0,0,350-i*10,350-i*10,null,i%2?gold:'#463928',8);
        radial(16,0,0,i=>{
          line('M0 -83Q-88 -244 0 -313Q88 -244 0 -83Z','#dab672',7,alt?ink:i%2?'#13718a':'#3e4eaa');
          oval(0,-241,35,35,alt?ink:'#ae3c42',gold,5);
          line('M0 -84L0 -205 M-44 -197L44 -197',ink,5);
          oval(55,-277,11,17,alt?ink:'#f08e49',paper,2);
        });
        oval(0,0,117,117,ink,gold,9);flower(0,0,102,alt?ink:'#cc4734',gold,12);
      });break;
    }
    case 'C04': {
      bg('#114554');
      for(let i=-1;i<=5;i++)for(let j=0;j<=4;j++) {
        const x=i*215+73,y=j*215+53;
        polygon(x,y,140,8,'#12766f',paper,6,Math.PI/8,.72);
        polygon(x,y,93,8,blue,gold,4,0,.54);
        polygon(x,y,47,8,'#c07735',paper,3,0,.78);
        if(alt){
          oval(x,y,107,107,null,'#ffbe7a',3);
          for(let t=0;t<2;t++)local(x,y,t*Math.PI/4,()=>rim(-76,-76,152,152,paper,2));
        }
      }
      break;
    }
    case 'C05': {
      bg(grad('#191320','#b66833','#271e1a'));
      oval(500,358,158,230,'#f7e4b7',gold,12);rect(347,350,306,288,'#f7e4b7');
      line('M404 331L104 726H500L655 249Z',null,0,'#ffdc8c55');
      for(let x of [126,280,720,874])local(x,595,0,()=>{
        for(let j=0;j<8;j++) rect(-56+j*14,-509,14,527,['#644232','#ac835d','#dbc197','#a08059'][j%4]);
        for(let i=0;i<5;i++)for(let y of [-536+i*10,12+i*10])rect(-87+i*3,y,174-i*6,10,i%2?gold:'#45332c');
        for(let i=0;i<3;i++)flower(-46+46*i,-470,27,gold,'#95502c');
      });
      for(let i=0;i<6;i++)rect(246-34*i,556+i*32,508+68*i,29,i%2?'#cf9f63':'#75503d');
      if(!alt)for(let i=0;i<7;i++)line('M'+(1040-i*79)+' -12 Q520 386 '+(170-i*22)+' 394 Q231 622 '+(344-i*43)+' 780H-7V-12Z',gold,2,i%2?'#81242a':'#4f1420');
      break;
    }
    case 'C06': {
      bg('#aed3c4');
      oval(517,380,292,306,'#f5dfd2',gold,17);oval(517,380,270,284,null,paper,7);
      if(alt){g.translate(1000,0);g.scale(-1,1);}
      for(let i=0;i<2;i++)local(500,377,Math.PI*i,()=>{
        for(let j=0;j<8;j++)line('M'+(110+j*13)+' -234 C493 -427 514 156 302 143 C221 133 283 31 325 106',j%2?gold:paper,9);
        for(let j=0;j<5;j++)flower(187+j*40,-216+Math.cos(j)*20,52-j*5,j%2?paper:'#d88c86',gold);
      });
      local(482,461,0,()=>{for(let i=0;i<19;i++)local(0,0,(i-9)*.108,()=>oval(0,-97,19,103,paper,'#c79352',3));});
      break;
    }
    case 'C07': {
      bg('#eed39e');rim(47,40,906,670,ink,6);
      if(!alt) {
        rim(58,49,884,651,red,4);
        for(let x of [112,888])for(let y of [111,640])flower(x,y,49,ink,gold,10);
        text('T H E    R O Y A L',500,149,58,ink);
        text('EXHIBITION',506,320,120,ink,undefined,900);
        text('F I N E   A R T S   &   I N D U S T R Y',500,394,32,ink);
        text('LONDON',500,546,143,ink,undefined,900);
        text('◆     ADMIT   ONE     ◆',500,653,41,red);
        for(let y of [176,427,574])rect(182,y,636,6,red);
      }
      text('EXHIBITION',500,alt?395:312,120,red,undefined,900);break;
    }
    case 'C08': {
      bg('#163e38'); const n=alt?1:4;
      for(let i=0;i<n;i++)for(let j=0;j<n;j++)local(i*1000/n,j*750/n,0,()=>{
        for(let a=0;a<2;a++)local(125,94,a*Math.PI,()=>{
          line('M-125 16Q-47 -133 0 0Q51 139 125 -16','#b2ac6d',5);
          for(let k=0;k<5;k++)local(-120+k*24,-9-Math.sin(.64*k)*48,1-k*.5,()=>{
            line('M0 0Q-30 -33 1 -68Q26 -30 0 0',gold,1.3,'#698962');line('M0 0V-53',gold,1);
          });
          flower(-68,26,33,'#c75e40',gold,10);flower(-68,26,19,paper,red,7);
        });
      },4/n);break;
    }
    case 'C09': {
      bg('#f0dfb7');oval(500,324,279,279,alt?paper:'#c7794b',ink,9);
      for(let i=0;i<2;i++)local(i*1000,0,0,()=>{
        if(i)g.scale(-1,1);
        for(let j=0;j<11;j++)line('M'+(113+22*j)+' 768 C629 393 72 511 102 252 S458 45 296 250 Q207 349 198 221',j%3?'#295047':'#b68736',7);
        if(!alt)for(let j=0;j<4;j++)flower(128+j*52,351+j*44,39,red,paper,10);
      });
      line('M500 756Q500 432 497 311',ink,11);
      if(!alt){flower(500,304,124,paper,ink,17);flower(500,304,68,'#839a6b',gold,14);}
      break;
    }
    case 'C10': {
      bg('#efe5cf');rim(91,45,818,660,ink,8);
      for(let j=0;j<6;j++)for(let i=0;i<26;i++)rect(116+i*30,498+j*30,25,25,(i+j)%2?ink:'#bd9638');
      if(!alt) for(let i=0;i<29;i++)local(500,352,(i-14)*.103,()=>{
        for(let j=0;j<5;j++)oval(0,-126-j*40,11+j,23,j%2?'#b59137':'#d5b346',ink,1.5,i%2 ? .45 : -.45);
      });
      text('SECESSION',500,437,116,ink,'Arial',700);break;
    }
    case 'C12': {
      const metal=alt?'#9fabb0':gold;bg('#11212b');
      for(let i=0;i<41;i++)local(500,635,(i-20)*.065,()=>{
        line('M0 0L-18 -765H18Z',null,0,i%2?metal:'#294043');
      });
      for(let i=0;i<8;i++)for(let k of [0,1])local(k*1000,0,0,()=>{
        if(k)g.scale(-1,1);
        rect(i*60,175+i*55,74,650,ink);rim(i*60,175+i*55,74,650,metal,5);
      });
      for(let j=0;j<5;j++)line('M236 765L500 '+(378+j*61)+' 764 765',metal,9,ink);
      rim(32,32,936,686,metal,5);break;
    }
    case 'C13': {
      bg(grad('#234865','#73a8ac','#eee7c5'));oval(723,234,159,159,'#efd696');
      rect(0,543,1000,207,'#213649');
      if(!alt)for(let i=0;i<21;i++)rect(0,336+19*i,675+189*Math.sin(i*45),i%4?3:8,i%3?paper:'#d35231');
      for(let x of [265,745]) {oval(x,519,97,97,ink);oval(x,519,61,61,paper);oval(x,519,41,41,'#778b8d');}
      line('M74 474Q155 386 321 349Q496 179 626 239Q699 268 766 377Q895 370 947 504L811 511Q750 363 658 525H357Q278 366 165 526H65Z',ink,6,'#c34833');
      line('M388 347Q609 145 706 360Z',paper,7,'#203244');
      line('M142 445L911 425 M382 468L667 465',paper,7);break;
    }
    default:
      if (/^[D-G]/.test(code)) paintDG(g,code,alt);
      else if (/^[H-J]/.test(code)) paintHJ(g,code,alt,phase);
      else throw new Error('Unknown study '+code);
  }
  // 一层固定的纸纤维，不随相机移动闪烁。
  let seed = 663;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  g.fillStyle='#351b1024';
  if(code[0]!=='J') for(let i=0;i<10500;i++) g.fillRect(random()*1000,random()*750,random()*2.2,.85);
  g.restore();
}

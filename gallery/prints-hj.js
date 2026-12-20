// Original plates for the network, interface and motion galleries.
// All drawings share the 1000 × 750 coordinate space of drawStudy.
export const labelsHJ = {
  H01: ['ORBIT', '移动反光带', '沿字母的弧面看，最亮处总挨着一道深色。'],
  H02: ['BLUE HOUR', '移去水光', '看看天空和草坡怎样映进播放键。'],
  H03: ['AFTER HOURS', '关闭窗口', '关掉旧窗口，商场里还剩几层过去？'],
  H04: ['NIGHT DRIVE', '移动消失点', '顺着亮线看，公路会带你往哪边走？'],
  H05: ['SIGNAL LOSS', '恢复信号', '留意眼角被分开的红色和青色。'],
  H06: ['LOW TIDE', '放大网格', '看浪尖和帆索能留下多少细节。'],
  I01: ['LUNA ONLINE', '只看正文', '去掉星空与计数器，猜猜这是谁的主页。'],
  I02: ['RAW INDEX', '移除链接色', '拿走蓝色和下划线，哪些字还能点？'],
  I03: ['PUSH', '按下按钮', '按钮向右下方移动，刚好吃掉自己的阴影。'],
  I04: ['TAPE DECK', '卸下外壳', '去掉金属和凹槽，哪些按键还能一眼认出？'],
  I05: ['TOOLBOX', '加回立体感', '给图标加上高光，看形状是否还一眼可辨。'],
  I06: ['TRANSIT', '滑动玻璃', '留意数字经过深浅交界时的清晰度。'],
  J01: ['INK CAT', '叠放原画', '猫的轮廓几乎不动，细看耳尖的颤动。'],
  J02: ['FLIGHT', '反向描线', '沿着笔尖看，在哪一笔认出了鸟翼？'],
  J03: ['OPEN HOUSE', '拆开楼层', '视线穿过楼板，看柱子怎样撑住屋顶。'],
  J04: ['PAPER VALLEY', '分开纸景', '看影子和山脊之间隔着几层纸。'],
  J05: ['LOOP', '换成白模', '追踪高光沿着同一段扭结怎样滑动。'],
  J06: ['ECHO', '对齐节拍', '留意第一行和最后一行相差多少拍。'],
  J07: ['MELT', '展开轨迹', '圆角变尖时，拖尾里还留着上一拍。'],
  J08: ['ORBITAL SCAN', '只留读数', '拿走刻度和扫描线，看哪些数据还能读懂。'],
};

const tau = Math.PI * 2;
const { cos, sin, PI, round, abs } = Math;
const sans = 'Arial, Helvetica, sans-serif', serif = 'Georgia, serif', mono = 'Consolas, monospace';

export function paintHJ(g, code, alt = false, phase = 0) {
  const t = (phase % 1) * tau;
  let seed = 13579;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const repeat = (n, fn) => { for (let i=0; i<n; i++) fn(i); };
  const paper = '#fcf5e3', ink = '#171619', white = '#ffffff';
  function local(x,y,a,fn,s=1) {
    g.save(); g.translate(x,y); g.rotate(a); g.scale(s,s); fn(); g.restore();
  }
  function paint(c,s,w=2,p) {
    if(c) { g.fillStyle=c; p ? g.fill(p) : g.fill(); }
    if(s) { g.strokeStyle=s; g.lineWidth=w; p ? g.stroke(p) : g.stroke(); }
  }
  function box(x,y,w,h,c,r=0,s,d) {
    if(!r && !s) { g.fillStyle=c; g.fillRect(x,y,w,h); return; }
    g.beginPath(); g.roundRect(x,y,w,h,r); paint(c,s,d);
  }
  const bg = c => box(0,0,1000,750,c);
  function oval(x,y,r,h,c,s,w,a=0) {
    g.beginPath(); g.ellipse(x,y,r,h,a,0,tau); paint(c,s,w);
  }
  const dot = (x,y,r,c,s,w) => oval(x,y,r,r,c,s,w);
  const path = (data,c,s,w) => paint(c,s,w,new Path2D(data));
  function word(str,x,y,sz,c,weight=700,font=sans,s,w) {
    g.font = weight+' '+sz+'px '+font; g.textAlign='center'; g.textBaseline='middle';
    if(s) {g.strokeStyle=s; g.lineWidth=w; g.strokeText(str,x,y);}
    if(c) {g.fillStyle=c; g.fillText(str,x,y);}
  }
  function stops(f,cols) {
    cols.forEach((c,i)=>f.addColorStop(i/(cols.length-1),c)); return f;
  }
  const grad = (y,h,...cols) => stops(g.createLinearGradient(0,y,0,y+h),cols);
  const glow = (x,y,r,...cols) => stops(g.createRadialGradient(x,y,0,x,y,r),cols);
  function stars(n,h,c) {
    repeat(n, i=>{
      const x=rand()*1000,y=rand()*h,r=rand()*2;
      dot(x,y,r,c);
      if(i%10===0) {box(x-6,y,12,1,c); box(x,y-7,1,14,c);}
    });
  }
  function perspective(x,y,c) {
    for(let i=-16;i<=16;i++) path(`M${x} ${y} L${x+i*142} 755`,null,c,2);
    repeat(15,i=>box(0,y+(750-y)*((i+1)/15)**3,1000,2,c));
  }
  function star(x,y,r,n,ratio,c,s,w) {
    g.beginPath();
    repeat(n*2,i=>{
      const a=i*PI/n, d=i%2 ? r*ratio : r;
      g.lineTo(x+d*cos(a),y+d*sin(a));
    });
    g.closePath(); paint(c,s,w);
  }

  g.save();
  g.lineJoin=g.lineCap='round';
  switch(code) {
    case 'H01': {
      bg(grad(0,750,'#acb9fd','#f6fbff','#70ade3','#354596'));
      const blue='#1e2867';
      repeat(24,i=>oval(505,376,620-i*16,426-i*11,null,'#ffffff6e',2,-.27));
      const shine=grad(alt?315:222,262,white,'#829cdd','#eafaff','#364b97','#0a1537',
        '#a4dcff',white,'#667bc8','#172d68',white);
      local(502,380,-.12,()=>{
        oval(0,0,417,174,'#c7e7ff5e',white,5);
        oval(0,0,467,113,null,blue,13,-.27);
        oval(0,0,467,113,null,'#f0ffff',9,-.27);
        g.transform(1,0,-.24,1,0,0);
        const chrome=grad(alt?-62:-137,242,white,'#6589d6','#233e80','#b0cef8',white,
          '#273a72','#0d193e','#79cbff',white,'#6278ad','#0b2254');
        g.font='900 249px '+sans;
        g.scale(760/g.measureText('ORBIT').width,1);
        word('ORBIT',0,10,249,blue,900,sans,blue,21);
        word('ORBIT',0,2,249,chrome,900,sans,white,10);
        word('ORBIT',0,2,249,chrome,900,sans,blue,2);
        path('M-386 171Q-244 214 186 83 Q554 -51 418 -147 Q594 -48 197 103 Q-228 236 -386 171Z',white,blue,3);
      });
      for(const [x,y,r] of [[176,153,65],[859,570,85],[117,597,32],[916,125,32]]) {
        star(x,y,r,4,.19,shine,blue,4); star(x-4,y-5,r*.7,4,.09,white);
      }
      break;
    }
    case 'H02': {
      bg(grad(0,550,'#006cd6','#29caff','#bffffe','#f8fff4'));
      dot(166,147,264,glow(166,147,264,white,'#ffffff00'));
      repeat(54,()=> {
        const x=rand()*1000;
        oval(x,290+75*sin(x/190)+rand()*52,90,rand()*34,'#ffffff26');
      });
      path('M0 472 Q291 565 710 422 Q900 379 1000 402 V750 H0Z',grad(410,340,'#e3ff44','#569d06','#005a34'));
      path('M0 400 Q283 395 582 527 Q783 619 1000 559 V750 H0Z',grad(408,340,'#c4fd3e','#72bb10','#13742b'));
      repeat(1300,()=> {
        const x=rand()*1000, y=588+rand()*183;
        path(`M${x} ${y}q${rand()*14} -8 4 -${rand()*21}`,null,rand()<.5?'#e8ff9e50':'#14551640',2);
      });
      function bead(x,y,r) {
        local(x,y,0,()=>{
          dot(0,0,100,grad(-100,200,'#eefaffdc','#1475cdc5','#034584ba','#e0fbffad'),white,1.2);
          oval(0,-51,76,42,grad(-92,83,white,'#ffffff00'));
          oval(4,57,69,33,grad(16,74,'#a8ffff00','#ccffff'));
          oval(-52,-64,15,6,white,null,0,-.6);
        },r/100);
      }
      if(!alt) for(const b of [[168,294,93],[274,154,30],[800,453,67],[883,322,28],[92,442,24],[798,114,43],[702,601,19]]) bead(...b);
      oval(500,623,237,42,glow(500,623,237,'#1139438c','#1d572000'));
      dot(500,350,224,alt?'#10a3cf':grad(126,448,white,'#80e8ff','#004aa6','#02edff',white),'#3285ac',2);
      if(!alt) bead(500,350,210);
      path('M447 240L623 350L447 462Z',white,alt?white:'#0077a7',5);
      break;
    }
    case 'H03': {
      bg(grad(0,750,'#5946ab','#c989f5','#ffc3c9','#8b61cc'));
      dot(500,303,135,grad(166,248,'#fffed8','#ff78bc'));
      box(0,414,1000,336,grad(414,337,'#a55dde','#251144'));
      perspective(500,414,'#ebafff');
      for(const k of [-1,1]) {
        local(500,414,0,()=>{
          g.scale(k,1);
          for(let i=8;i>=0;i--) {
            const x=95+323*.744**i;
            local(x,0,0,()=>{
              box(-42,-437,84,556,stops(g.createLinearGradient(-42,0,42,0),['#ffe0f4','#e2b5ff','#a560bf','#7d3ba6']));
              repeat(3,j=>box(-58-j*3,98+j*12,116+j*6,12,j%2?'#cc8bf0':'#fff7fa'));
              box(-71,-448,142,65,grad(-442,58,'#ffe5ff','#d4a5fe','#703797'));
            },x/380);
          }
        });
      }
      if(!alt) local(244,125,0,()=>{
        box(16,16,512,396,'#45266dab');
        box(0,0,512,396,'#dedee1',0,white,4);
        box(7,7,498,41,'#5025a1');
        word('RECALL.EXE',127,29,25,white,500,mono);
        box(462,12,36,30,'#d9d7da'); word('×',480,27,27,ink);
        box(12,56,488,324,grad(56,324,'#4fe8f7','#ffade0','#e788cc'),0,'#6b6970',3);
        dot(246,196,86,'#fffcea');
        repeat(13,i=>box(12,248+i*10,488,3+i*.48,'#674dbc'));
        repeat(60,i=>box(102+rand()*210,248+rand()*131,rand()*80,2,'#fff5d1'));
        for(const x of [81,410]) local(x,336,x<250?.25:-.18,()=>{
          path('M-11 0L-3 -173L4 -170L10 0Z','#392363');
          repeat(10,i=>local(0,-166,i*tau/10,()=>{
            path('M0 0Q52 -45 105 35Q86 18 79 22L59 2L65 15L47 5L44 -2L41 3Q19 -6 0 0','#392363');
          }));
        });
      });
      repeat(187,i=>box(0,i*4,1000,1,'#3716692a'));
      break;
    }
    case 'H04': {
      const x=alt?687:481, y=451;
      bg(grad(0,460,'#0b092a','#441069','#dc3d91'));
      stars(218,374,'#ffcef7');
      dot(x,326,339,glow(x,326,339,'#ff7545','#ff793400'));
      g.save(); dot(x,307,195,'#0000'); g.clip();
      const sun=grad(106,334,'#fff682','#ff7c10','#ff28a9');
      box(0,101,1000,145,sun);
      repeat(10,i=>box(0,248+i*24,1000,22-i*2,sun));
      g.restore();
      for(const d of [-1,1]) local(x,y,0,()=>{
        g.scale(d,1);
        let prev=0;
        repeat(19,i=>{
          const xx=(i+1)*44, h=xx*(.14+rand()*.56);
          path(`M${xx-44} ${-prev}L${xx} ${-h}L${xx+116} 2H${xx-44}Z`,'#200e46','#ec38dd',2);
          path(`M${xx} ${-h}l-25 ${h}h-94Z`,'#4c165b','#9c32e7',1);
          prev=h;
        });
      });
      box(0,y,1000,299,grad(y,300,'#661174','#0a113b','#080d2b'));
      perspective(x,y,'#268bfd');
      path(`M${x} ${y}L159 754H841Z`,'#120d2a','#ff25b0',6);
      for(let j=1;j<6;j++) box(x+(500-x)*(j/6)**2-j*.98,y+300*(j/6)**2,j*2,j*j,white);
      break;
    }
    case 'H05': {
      bg('#071418');
      const eye=(c)=>{
        path('M21 405 Q451 -65 978 402 Q575 831 21 405Z M708 399A212 212 0 1 0 284 399A212 212 0 1 0 708 399Z',c);
        if(alt) dot(496,399,212,ink);
        repeat(120,i=>local(496,399,i*tau/120,()=>{
          box(-1,-196,2,34+51*(.5+.5*sin(i*37)),c);
        }));
        dot(496,399,108,null,c,3);
        dot(439,333,46,c); dot(527,450,18,c);
        path('M48 298 Q345 12 740 164 Q389 49 48 298 M256 617 Q544 753 852 537 Q570 697 256 617',c);
      };
      if(alt) eye('#f4faeb');
      else {
        g.globalCompositeOperation='screen';
        for(const [off,c] of [[-19,'#fb0b1a'],[13,'#00eded']]) {
          local(off,0,0,()=>{
            let y=0;
            while(y<750) {
              const h=rand()**2*79+7;
              g.save(); g.beginPath(); g.rect(-100,y,1200,h); g.clip();
              g.translate(rand()<.7?0:rand()*300-150,0); eye(c); g.restore();
              y+=h;
            }
          });
          repeat(94,()=>box(rand()*1000,rand()*750,rand()*262,rand()**5*22+1,c+'7a'));
        }
        g.globalCompositeOperation='source-over';
        repeat(187,i=>box(0,i*4,1000,1,'#00172560'));
      }
      break;
    }
    case 'H06': {
      bg('#7658a2');
      const step=alt?25:8, w=1000/step, h=750/step;
      const pixel=(x,y,a,b,c)=>box(round(x/step)*step,round(y/step)*step,Math.ceil(a/step)*step,Math.ceil(b/step)*step,c);
      const shades=['#53549b','#7964b2','#aa7cbb','#d589aa','#ffab84','#ffcd80','#ffd58f','#fba681'];
      repeat(Math.ceil(h),j=>{
        const y=j*step;
        box(0,y,1000,step,y<468?shades[Math.floor(y/59)]:['#9467ac','#7f66ad','#60549e','#423a80','#292256'][Math.floor((y-468)/58)]);
        if(abs(y-334)<134){
          const r=Math.sqrt(134**2-(y-334)**2);
          pixel(698-r,y,r*2,step,'#fff4b1');
        }
        if(y>=468) {
          repeat(6,()=>pixel(rand()*1000,y,rand()*78,step,rand()<.5?'#e397be':'#514787'));
          pixel(545+rand()*146,y,rand()*165,step,rand()<.5?'#ffba86':'#ffe797');
        }
      });
      repeat(67,i=>pixel(rand()*1000,24+(i%3)*75+rand()*28,rand()*145,step,i%2?'#ffadb0':'#ffe0b5'));
      const navy='#191844';
      repeat(w,j=>{
        const x=j*step, a=390-49*sin(x/128)-20*sin(x/76)-11*cos(x/22);
        if(x<445 || x>836) pixel(x,a+(x>440?30:0),step,Math.max(0,476-a-(x>440?30:0)),'#6e5791');
        const rock=abs(x-480)*.48+24*sin(x/38)+10*cos(x/15);
        if(x<360 || x>852) pixel(x,750-rock,step,rock,navy);
        if(x>453&&x<793) pixel(x,548,step,53-((x-624)/24)**2,navy);
      });
      pixel(629,253,8,325,navy);
      for(let j=0;j<round(252/step);j++){
        const y=j*step;
        pixel(617-y*.55,276+y,y*.55,step,'#fff2cc');
        if(y>41) pixel(648,276+y,(y-40)*.56,step,'#ffa974');
      }
      pixel(636,253,68,20,'#ed4659');
      pixel(177,314,11,376,navy);
      pixel(160,279,42,42,navy); pixel(181,281,20,14,'#ffde9a');
      pixel(141,347,77,133,navy); pixel(119,410,117,103,navy);
      pixel(124,516,29,142,navy); pixel(202,516,29,142,navy);
      for(let j=0;j<round(138/step);j++) pixel(194+j*step,349-16*sin(j*step/22),step,24,'#ed4659');
      for(const [x,y] of [[394,202],[451,166],[851,270]]) {
        pixel(x,y,14,8,navy); pixel(x+14,y+9,14,8,navy); pixel(x+28,y,14,8,navy);
      }
      break;
    }
    case 'I01': {
      const yellow=alt?ink:'#ffee64', blue=alt?'#2400ed':'#83efff', cream=alt?ink:white;
      bg(alt?white:'#0c074d');
      if(!alt) {
        stars(282,750,'#dbb5ff');
        for(const x of [114,886]) local(x,125,-.39,()=>{
          dot(0,0,55,grad(-47,100,'#fe94e9','#e152cd','#4425af'));
          oval(0,0,92,21,null,'#73eaff',8);
          path('M-54 -1A55 55 0 0 1 54 -1Z',grad(-47,100,'#fe94e9','#e152cd','#4425af'));
        });
        repeat(12,i=>box(170+i*55,235,55,8,`hsl(${i*30}, 100%, 64%)`));
      }
      word('Welcome to',500,76,39,cream,400,serif);
      word("Luna’s Space",500,161,85,yellow,700,serif);
      word('My corner of the World Wide Web',500,299,31,cream,400,serif);
      word('[ Diary ]     [ Photos ]     [ Mixtapes ]',500,371,35,blue,600,serif);
      if(!alt){
        box(188,414,624,64,'#ca61cd',0,white,3);
        word('Sign my guestbook!',500,448,36,'#170636',700,serif);
        for(const x of [242,758]) star(x,447,18,5,.5,'#170636');
        repeat(6,i=>{
          box(364+46*i,526,42,53,'#06050b',0,'#767878');
          word('001627'[i],384+i*46,554,38,'#39ff6c',500,mono);
        });
      } else word('Sign my guestbook!',500,448,36,blue,400,serif);
      word('Last updated   •   18 Nov 1998',500,642,25,cream,500,mono);
      word('~   Made by hand at 800 × 600   ~',500,689,20,cream,500,mono);
      break;
    }
    case 'I02': {
      bg('#f6f5f0');
      const link=alt?ink:'#0a1bff';
      local(387,166,0,()=>{
        g.font='900 264px '+sans;
        g.scale(683/g.measureText('INDEX').width,1);
        word('INDEX',0,0,264,ink,900,sans);
      });
      path('M791 230L947 74H803M947 74V218',null,link,31);
      box(33,294,936,11,ink);
      repeat(4,i=>{
        const y=357+i*99;
        word('0'+(i+1),82,y,33,ink,400,mono);
        const l=['Projects','Printed matter','Concrete','Contact'][i];
        g.font='400 74px '+serif;
        const w=g.measureText(l).width;
        word(l,184+w/2,y,74,link,400,serif);
        if(!alt) box(184,y+32,w,4,link);
        word(['[18]','[07]','[12]','[@]'][i],884,y,32,ink,400,mono);
        box(33,y+49,936,2,ink);
      });
      break;
    }
    case 'I03': {
      bg('#f6b5e2');
      repeat(13,j=>repeat(18,i=>dot(25+i*58,23+j*58,2.5,'#45133096')));
      local(497,356,-.21,()=>{
        star(0,0,426,17,.72,'#cdff43',ink,8);
        const p=alt?26:0;
        box(-323+26,-99+26,646,198,ink,92);
        box(-323+p,-99+p,646,198,'#fff3da',92,ink,10);
        word('PUSH',p,9+p,148,ink,900,sans);
      });
      local(729,440,-.23,()=>{
        path('M0 0L2 242L72 183L122 278L178 247L126 154L221 142Z',white,ink,10);
      },.88);
      star(126,133,65,4,.21,'#ff6337',ink,7);
      star(857,148,48,4,.21,'#5bb7ff',ink,7);
      break;
    }
    case 'I04': {
      bg(alt?'#f4ede2':grad(0,750,'#615350','#3f3534','#141414'));
      const metal=alt?'#fefef6':grad(104,519,'#ebe8e0','#858684','#d8d4cb','#f0ece3','#7b7978');
      if(!alt) box(90,125,820,529,'#100908bc',40);
      box(90,106,820,524,metal,40,alt?ink:'#aaa49e',5);
      if(!alt) {
        repeat(490,i=>box(120,122+i,760,.8,i%2?'#ffffff16':'#0400000d'));
        for(const x of [121,879]) for(const y of [137,599]){
          dot(x,y,9,'#414042','#fdf6ec',2); box(x-6,y-1.4,12,3,'#141518');
        }
      }
      box(151,158,698,289,alt?white:'#161716',24,alt?ink:'#b4b5b4',5);
      box(187,185,626,233,alt?white:'#44352b',14,'#161419',4);
      const dark=alt?ink:'#1e1714';
      path('M322 394L675 364L674 247L315 211Z',dark);
      for(const x of [325,675]){
        dot(x,302,107,alt?paper:'#a39485',dark,5);
        dot(x,302,x===325?89:69,dark);
        if(!alt) repeat(x===325?11:6,i=>dot(x,302,41+4*i,null,'#ffffff23',1));
        dot(x,302,47,metal);
        repeat(6,i=>local(x,302,tau*i/6,()=>box(-6,18,12,23,dark,3)));
        dot(x,302,17,dark);
      }
      if(!alt) {
        path('M169 169H460L254 433H169Z M520 169H578L376 433H323Z','#ffffff19');
        box(440,342,120,42,'#ed6625',4);
        word('STEREO',500,365,20,ink,800,mono);
      }
      repeat(5,i=>{
        const x=209+i*114;
        if(!alt)box(x-53,490,106,92,'#292323',10);
        box(x-53,481,106,90,alt?white:i===2?'#fb5d2c':grad(485,88,'#fffef2','#dedcd7','#afada6'),9,dark,2);
        local(x,525,0,()=>{
          if(i===2) path('M-14 -21L20 0L-14 21Z',dark);
          else if(i===4) {box(-17,-16,12,35,dark);box(5,-16,12,35,dark);}
          else if(!i) box(-15,-15,30,30,dark);
          else {g.scale(i===1?-1:1,1); path('M-24 -16L0 0L-24 16Z M0 -16L24 0L0 16Z',dark);}
        });
      });
      dot(787,528,56,alt?white:grad(471,120,'#f1ebe1','#a09e99','#dbd7cc'),dark,3);
      path('M787 528L806 492',null,dark,5);
      break;
    }
    case 'I05': {
      bg('#f6f0dd');
      const colors=['#ed553b','#2582bd','#e9ad18','#14a189','#202f51','#914ba7'];
      const icons=[
        'M-63 -40H63V42H-63Z M-63 -40L0 10L63 -40',
        'M-67 -37H-21L-7 -54H14L27 -37H67V49H-67Z M26 0A26 26 0 1 0 -26 0A26 26 0 1 0 26 0',
        'M-57 -50H56V33H-9L-44 59V33H-57Z M-27 -21H27M-27 3H7',
        'M-35 36V-40L42 -56V21 M-35 36A18 15 0 1 1 -71 36A18 15 0 1 1 -35 36 M42 21A18 15 0 1 1 6 21A18 15 0 1 1 42 21',
        'M31 -14A45 45 0 1 0 -59 -14A45 45 0 1 0 31 -14 M20 20L59 59',
        'M0 -35C28 -91 110 -26 0 59C-110 -26 -28 -91 0 -35Z',
      ];
      repeat(6,i=>local(202+(i%3)*298,i<3?182:506,0,()=>{
        if(alt) {dot(7,16,104,'#482f1d41'); dot(0,6,104,ink);}
        dot(0,0,104,colors[i],alt?ink:null,3);
        if(alt) oval(0,-48,82,45,grad(-90,90,'#ffffffa3','#ffffff00'));
        path(icons[i],null,white,11);
        word(['Inbox','Camera','Chat','Music','Search','Favorites'][i],0,156,30,'#242947',600);
      }));
      break;
    }
    case 'I06': {
      bg(grad(0,750,'#180e3a','#322077','#193273'));
      dot(828,95,351,glow(772,12,473,'#ffffb4','#ffaaa6','#e652bb','#760e7a'));
      dot(244,684,347,glow(162,487,469,'#66fff7','#129aff','#493cf2','#182958'));
      dot(170,119,76,glow(153,83,110,'#eff7ff','#77befc','#7341e8','#3c1a98'));
      local(alt?320:612,384,-.16,()=>{
        box(-286,-170,592,369,'#0903282e',38);
        // Repaint the softened colours within the pane, leaving the background sharp.
        g.save();
        g.beginPath(); g.roundRect(-296,-184,592,368,36); g.clip();
        g.rotate(.16); g.translate(alt?-320:-612,-384);
        bg(grad(0,750,'#180e3a','#322077','#193273'));
        dot(828,95,428,glow(828,95,428,'#ffffb4','#ffaaa6','#e652bb','#a73ea9','#760e7a00'));
        dot(244,684,447,glow(244,684,447,'#66fff7','#129aff','#493cf2','#3169c5','#18295800'));
        g.restore();
        box(-296,-184,592,368,grad(-184,369,'#fffaff69','#d8dcff30','#fbf4ff66'),36,'#ffffffdf',2);
        word('TRANSIT',-134,-112,44,white);
        word('08 : 42',-70,-5,102,white,400,sans);
        word('AIRPORT    /    EXPRESS',-85,112,25,white,500,mono);
        repeat(25,i=>box(167+3*i,57,1+rand()*1.5,67,white));
      });
      break;
    }
    case 'J01': {
      bg('#f7e8c5');
      const black='#212128', red='#e4432b';
      dot(498,352,302,red);
      for(const [x,y,k] of [[121,247,37],[145,164,18],[771,148,22],[854,232,49],[805,417,29]]) {
        star(x,y,k,4,.2,black);
      }
      // Each cel holds for one twelfth of a loop. The gesture stays registered.
      const frame=Math.floor(t/tau*12);
      function cat(n,colour,ghost) {
        const a=n*tau/12;
        local(ghost?-28+28*(n-frame):0,0,0,()=>{
          const f=i=>round(4*sin(a*5+i*11));
          const ear=48+f(0), x=356+f(1), y=292+f(2);
          const head=`M${x} ${y} L${x-37} ${112+ear}
          L468 ${226+f(3)} Q545 210 ${600+f(4)} 224 L${708+f(5)} 144L680 306
          Q724 422 599 455L654 645 L${355+f(6)} 645 L418 447 Q310 419 ${x} ${y}Z`;
          const tip=60*sin(a);
          const tail=`M566 627 Q864 689 831 527 C819 439 ${946+tip*.6} 393 ${901+tip} 346`;
          path(tail,null,colour,ghost?3:46);
          path(head,ghost?null:colour,colour,ghost?4:8);
          if(ghost) return;
          repeat(38,i=>{
            const dx=(i%2===0?-1:1), x=519+dx*(153-i*.5);
            path(`M${x} ${298+i*3}l${dx*(25+rand()*14)} ${-28+rand()*48}`,null,black,2);
          });
          for(const d of [-1,1]) local(520+d*79,337+f(6),-.14*d,()=>{
            const k=frame===7?.06:frame===8?.57:1;
            oval(0,0,53,53*k,'#f9cf37');
            oval(12*sin(a),-2,12,45*k,black);
            if(k>.4) dot(9+12*sin(a),-21*k,5,white);
            repeat(3,i=>path(`M${d*25} ${42+i*13} q${d*57} ${i*9} ${d*131} ${-8+i*20+f(i)}`,null,paper,3));
          });
          path('M501 383L537 381L519 397Z M519 397Q514 411 496 412 M519 397Q528 412 541 409',paper,paper,3);
          path('M421 458Q540 504 600 455',null,'#e4432b',19);
          dot(523,488,22,'#ffcb35',black,3);
          path('M523 489V511',null,black,5);
          repeat(9,i=>path(`M${422+i*19} 530l${3+f(i)} ${11+i%3*8}`,null,'#f7e8c59a',3));
          path('M380 643Q385 600 447 604Q492 605 496 647 M519 647Q520 600 572 604Q633 601 632 643',black,paper,3);
        });
      }
      box(90,643,835,7,black);
      cat(frame,black,false);
      if(alt) {
        cat(frame-1,'#4078ab',true);
        cat(frame+2,'#ff7953',true);
      }
      break;
    }
    case 'J02': {
      bg('#122850');
      const vermilion='#f25a3f';
      dot(722,302,147,vermilion);
      repeat(4,i=>path(`M0 ${586+i*21}q200 -28 372 0 t375 0 t380 0`,null,'#7da8cdd2',1.8));
      // Trace a continuous contour at constant arc length, with a moving nib.
      const wing=25*sin(t), plumage=wing*.48;
      const points=[
        [15,507],[202,468],[134,540],[302,472],[234,559],[363,481],
        [475,458],[528,448],[429,434],[297,408],[129,340],[269,347],
        [76,230+plumage],[307,307],[128,157+wing],[337,256],
        [208,95+wing],[401,230],[331,53+wing],[524,252],[559,139+wing],
        [589,232],[593,352],[662,340],[746,300],[772,248],[837,221],
        [874,246],[983,262],[864,263],[824,278],[797,341],[741,401],
        [618,449],[468,464],[311,516],[161,587],[242,523],[68,576],
      ];
      function trace(q,c,w) {
        g.beginPath(); g.moveTo(...q[0]);
        for(let i=1;i<q.length-1;i++){
          const [x,y]=q[i], [u,v]=q[i+1];
          g.quadraticCurveTo(x,y,x*.84+u*.16,y*.84+v*.16);
        }
        g.lineTo(...q[q.length-1]); paint(null,c,w);
      }
      const pts=alt ? points.reverse() : points;
      const span=pts.slice(1).map(([x,y],i)=>Math.hypot(x-pts[i][0],y-pts[i][1]));
      let len=span.reduce((a,b)=>a+b,0)*(.54+.46*cos(t+(alt?.98:0)));
      trace(pts,'#92b8d573',2);
      const used=[pts[0]];
      for(let i=0;i<span.length;i++){
        const [x,y]=pts[i], [u,v]=pts[i+1], k=Math.min(len/span[i],1);
        used.push([x+k*(u-x),y+k*(v-y)]);
        len-=span[i]; if(len<=0) break;
      }
      trace(used,paper,6);
      dot(...used[used.length-1],10,'#ffe16f');
      dot(837,243,6,paper);
      if(alt) for(const [x,y] of pts) dot(x,y,5,null,'#fdd256',2);
      break;
    }
    case 'J03': {
      bg('#bfd8cc');
      // Isometric basis, shared by walls, roof fascia, columns and interior details.
      g.translate(500,375); g.scale(.88,.88); g.translate(-500,-375);
      const lift=(alt?61:0)+21*(1-cos(t));
      const pt=(x,y,z)=>[500+(x-y)*.866,366+(x+y)*.5-z];
      function prism(x,y,z,u,v,w,top,left,right){
        const a=pt(x,y,z+w),b=pt(x+u,y,z+w),c=pt(x+u,y+v,z+w),d=pt(x,y+v,z+w);
        const poly=(p,c)=>{g.beginPath(); for(const xy of p)g.lineTo(...xy);g.closePath();paint(c,c,.9);};
        poly([d,c,pt(x+u,y+v,z),pt(x,y+v,z)],left);
        poly([b,c,pt(x+u,y+v,z),pt(x+u,y,z)],right);
        poly([a,b,c,d],top);
      }
      const lime=['#e8edac','#afbd75','#6f975d'], whiteStone=['#fffae3','#ebd9b7','#ac9b8e'];
      const cedar=['#e98755','#b5603d','#804638'], glass=['#7fbeae','#397a74','#275352'];
      const level=100+lift*.46;
      const tree=(x,y,h)=>{
        prism(x-4,y-4,level,9,9,h,...cedar);
        for(let j=0;j<4;j++){
          const r=39-j*6;
          prism(x-r,y-r,level+h-51+j*26,2*r,2*r,26,'#6f9c4b','#497951','#235447');
        }
      };
      prism(-244,-213,-level-35,488,426,20,'#84b09e','#84b09e','#84b09e');
      prism(-244,-213,-level-12,488,426,26,...lime);
      // Ground drops as the storeys separate, keeping the exploded view centred.
      local(0,2*level,0,()=>{
        tree(-185,-139,113); tree(-184,15,76);
        prism(-138,-157,level,289,293,14,...whiteStone);
        prism(-130,-140,level+14,240,110,78,...glass);
        for(let i=0;i<12;i++)prism(-130+i*22,-30,level+14,5,6,78,...cedar);
        for(const x of [-125,124]) for(const y of [-126,108])prism(x,y,level+14,10,10,91,...cedar);
        prism(-81,38,level+14,105,48,18,...cedar);
        prism(-81,38,level+32,105,48,7,...whiteStone);
        for(let i=0;i<4;i++) prism(151+i*14,-43,level,14,99,15-i*3,...whiteStone);
        tree(188,-129,71);
      });
      prism(-155,-163,0,309,314,14,...whiteStone);
      prism(-116,-121,14,232,232,79,...glass);
      for(let i=0;i<16;i++) {
        prism(-114+i*15,111,14,5,9,84,...cedar);
        prism(116,-119+i*15,14,7,5,84,...cedar);
      }
      const roof=97+lift;
      prism(-172,-172,roof,344,344,17,...whiteStone);
      prism(-152,-152,roof+17,304,304,6,'#f6b065','#c96237','#b65333');
      repeat(13,i=>prism(-145,-145+23*i,roof+23,290,5,3,...cedar));
      prism(-73,-87,roof+26,107,98,17,...whiteStone);
      prism(-65,-79,roof+43,91,82,3,...glass);
      break;
    }
    case 'J04': {
      bg('#f4d3a3');
      const flat=alt?1:0;
      function layer(z,c,draw) {
        const off=sin(t+.38*z)*z*6+flat*(z%2?46:-46);
        local(off,flat*(z-3)*14,0,()=>{
          if(!alt) {
            const scale=g.getTransform().a;
            g.shadowColor='#38251b8a'; g.shadowOffsetY=-7*scale;
            g.shadowOffsetX=6*scale; g.shadowBlur=10*scale;
          }
          draw(c);
        });
      }
      layer(0,'#f37b44',c=>dot(587,234,148,c));
      layer(1,'#dd9b59',c=>path('M-150 312Q0 340 184 183L242 210L348 130L422 213L506 178L686 321L863 133L1150 267V900H-150Z',c));
      layer(2,'#bd5d39',c=>path('M-150 349L109 220L325 356L386 333L562 415L741 240L824 272L1016 130L1150 169V900H-150Z',c));
      layer(3,'#78463a',c=>path('M-150 350Q207 275 499 489Q729 302 1150 325V900H-150Z',c));
      layer(4,'#458987',c=>path('M-150 469Q375 400 1150 470V900H-150Z',c));
      local(sin(t)*24,flat*14,0,()=>{
        repeat(16,i=>box(547+rand()*90,462+i*8,rand()*108,3,'#ffd78e'));
        path('M546 516H657L639 533H565Z M603 434L548 507H603Z M611 445L646 507H611Z',paper);
      });
      function trees(x,n,c,d,size) {
        // Cast one shadow per contiguous paper silhouette, not one per needle.
        g.beginPath();
        repeat(n,i=>{
          const scale=(109+rand()*103)*size/208;
          const cx=x+i*d, base=626+rand()*48;
          g.moveTo(cx,base-208*scale);
          for(const [u,v] of [[-39,-119],[-20,-123],[-56,-68],[-28,-74],[-70,-7],[-7,-7],[-7,69],
            [7,69],[7,-7],[70,-7],[28,-74],[56,-68],[20,-123],[39,-119]]) g.lineTo(cx+u*scale,base+v*scale);
          g.closePath();
        });
        paint(c);
      }
      layer(5,'#1f5956',c=>{
        trees(-80,11,c,43,1.38); trees(798,7,c,41,1.24);
        path('M-150 478Q200 454 476 608Q755 537 1150 480V900H-150Z',c);
      });
      layer(6,'#133638',c=>{
        trees(-40,4,c,71,2.4); trees(949,3,c,64,2.1);
        path('M-150 585 Q238 733 525 640Q895 523 1150 621V900H-150Z',c);
      });
      repeat(3,i=>local(556+i*66,111+sin(i*9)*54,0,()=>{
        path('M-26 0Q-4 1 0 13Q8 -3 29 -6',null,ink,4);
      }));
      break;
    }
    case 'J05': {
      bg(grad(0,750,'#675f95','#d2bfd5','#e9d3cc','#b5a2b1'));
      local(499,658,0,()=>{
        g.scale(1,.15);
        dot(0,0,356,glow(0,0,356,'#371636c0','#53394855','#44375200'));
      });
      // Project the swept tube in depth order. Each strip spans the full diameter
      // so the reflections flow around the bends, including at the crossings.
      function ring(a) {
        const z=-sin(3*a), x=500+101*(sin(a)+2*sin(2*a)), y=405+95*(cos(a)-2*cos(2*a));
        const dx=101*(cos(a)+4*cos(2*a)),dy=95*(-sin(a)+4*sin(2*a));
        const s=Math.hypot(dx,dy), nx=-dy/s, ny=dx/s, r=67+z*5;
        return {z,nx,ny,ax:x-r*nx,ay:y-r*ny,bx:x+r*nx,by:y+r*ny};
      }
      const strips=[];
      repeat(276,i=>strips.push({p:ring(tau*i/276),q:ring(tau*(i+1)/276)}));
      strips.sort((a,b)=>a.p.z-b.p.z);
      const lx=cos(t-.89), ly=sin(t-.89);
      for(const {p,q} of strips){
        const f=g.createLinearGradient(p.ax,p.ay,p.bx,p.by);
        const h=.5+.25*(p.nx*lx+p.ny*ly), shade=round(39+p.z*11);
        const metal=[
          [0,'#291824'],[.05,'#d4784b'],[.09,'#ffd3a4'],[.14,'#77312b'],
          [h-.09,`hsl(13,65%,${shade}%)`],[h-.04,'#ec9b5a'],[h,'#fff3c9'],
          [h+.055,'#f6bd8d'],[h+.16,'#834342'],[.935,'#311935'],[.985,'#fcbd94'],[1,'#3a1c30'],
        ];
        const plaster=[[0,'#93839e'],[.12,'#b1a3ac'],[h,'#fffeee'],[.88,`hsl(254,16%,${shade+30}%)`],[1,'#8b859b']];
        for(const [k,c] of (alt ? plaster : metal)) f.addColorStop(k,c);
        g.beginPath(); g.moveTo(p.ax,p.ay); g.lineTo(q.ax,q.ay);
        g.lineTo(q.bx,q.by); g.lineTo(p.bx,p.by); g.closePath();
        paint(f,f,1.55);
      }
      break;
    }
    case 'J06': {
      bg('#191820');
      // Delay rows and glyphs independently. The outline follows the live type.
      const letters='ECHO', red='#ff4b2c';
      for(let row=0;row<6;row++) {
        const shift=alt?0:row*1.15;
        const y=84+116*row+9*sin(t-shift);
        let x=68;
        for(let i=0;i<4;i++){
          const q=t-shift-(alt?0:i*PI/2);
          const width=216+(alt?0:71*sin(q));
          const fill=alt ? Number(row===2) : Math.max(0,Math.min(1,(cos(t-shift)-.14)*3));
          local(x+width/2,y,0,()=>{
            g.font='900 162px '+sans;
            const scale=(width-13)/g.measureText(letters[i]).width;
            g.scale(scale,.83+.065*cos(q));
            word(letters[i],0,3,162,null,900,sans,paper,1.8);
            g.globalAlpha=fill;
            word(letters[i],0,3,162,red,900,sans,red,3);
          });
          x+=width;
        }
      }
      break;
    }
    case 'J07': {
      bg('#200d4e');
      function shape(a,size,c,s,d){
        const u=.5+.5*cos(a*2), power=1-u*.81;
        const x=500+201*sin(a),y=375+117*cos(a);
        const signed=v=>Math.sign(v)*abs(v)**power;
        g.beginPath();
        repeat(120,i=>{
          const b=i*tau/120, r=size*(1+.036*sin(b*3+a));
          g.lineTo(x+r*signed(cos(b)),y+r*signed(sin(b)));
        });
        g.closePath();paint(c,s,d);
      }
      for(let i=24;i>=0;i--){
        const a=t-i*.095;
        const c=`hsl(${170+i*9}, 93%, ${63-i*.94}%)`;
        const edge=alt&&i>0;
        if(!edge || i%2===0) shape(a,202-i*4.5,edge?null:c,edge?c:null,4);
      }
      const x=500+201*sin(t),y=375+117*cos(t);
      shape(t,195,grad(y-200,400,'#b6fff1','#56ecf5','#0b80ff','#4731ff'));
      repeat(9,i=>{
        const a=t+tau*i/9;
        dot(493+408*cos(a),369+290*sin(a),13+9*sin(i*44),i%3?'#3aecfb':'#ef43c3');
      });
      break;
    }
    case 'J08': {
      bg('#061d26');
      const cyan='#63eacf', dim='#337574', orange='#ff9145';
      if(!alt) {
        repeat(21,i=>box(i*50,0,1,750,'#35616255'));
        repeat(16,i=>box(0,25+i*50,1000,1,'#35616255'));
        stars(110,750,'#85d9d7');
        local(442,375,0,()=>{
          for(const r of [94,117,187,248,285,296]) dot(0,0,r,null,dim,1.5);
          repeat(120,i=>local(0,0,tau*i/120,()=>{
            box(-1,-285,2,i%10===0?24:i%5===0?15:7,cyan);
          }));
          repeat(4,i=>local(0,0,PI*i/2,()=>{
            g.beginPath(); g.arc(0,0,311,.11,1.17); paint(null,i%2?dim:cyan,4);
            box(-5,-315,10,10,cyan);
          }));
          for(let i=0;i<5;i++) oval(0,0,42+i*19,117,null,cyan,1,0);
          for(let i=-4;i<=4;i++) {
            const w=Math.sqrt(117**2-(i*25)**2);
            oval(0,i*25,w,w*.12,null,cyan,1);
          }
          local(0,0,t,()=>{
            repeat(30,i=>{
              g.beginPath(); g.arc(0,0,247,-(i+1)*.032,-i*.032); g.lineTo(0,0);
              paint(`rgba(77,242,219,${(30-i)/110})`);
            });
            box(0,-1,258,2,cyan);
            dot(186,0,7,orange); dot(186,0,15,null,orange,2);
          });
        });
        path('M546 248L647 148H880 M531 496L681 615H895',null,dim,2);
        repeat(17,i=>box(768+i*10,570-(i*23%67),5,(i*23%67),i===11?orange:cyan));
        for(const x of [66,93]) {
          box(x,141,5,484,dim);
          repeat(36,i=>box(x-7,144+i*13,15,2,dim));
        }
      }
      const angle=round(phase*360)%360;
      word('AZIMUTH',839,243,25,cyan,500,mono);
      word(String(angle).padStart(3,'0')+'°',839,313,71,white,500,mono);
      word('ALT / KM',839,409,23,cyan,500,mono);
      word('0352',839,453,45,orange,500,mono);
      if(alt){
        dot(416,380,178,null,dim,2);
        path(`M416 380L${416+178*cos(t)} ${380+178*sin(t)}`,null,cyan,3);
        dot(416,380,6,orange);
      }
      break;
    }
    default: g.restore(); throw new Error('Unknown study '+code);
  }
  g.restore();
}

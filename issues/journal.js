import { icon } from './controls.js';
import { works } from './collection.js?v=5';
import { composition } from './prints.js?v=5';

const stops = ['初识', '校史', '器物', '回响', '日常', '工坊'];
const story = [
  '看照片里左边那盏灯。上半截把灯泡藏起来，下半截却连里面的金属管都让人看见。半个球，一根圆柱，一个圆盘，几笔就能画完。同样是玻璃，为什么一白一透？',
  '一战刚结束，工厂已能成批生产日用品。要让普通人也用得上讲究的东西，画家、工匠和工厂该怎么合作？1919 年，建筑师格罗皮乌斯在魏玛办了一所学校，叫包豪斯。学生先摸木头，折纸，试金属，再进工坊做灯、织布、排书。',
  '乳白玻璃能把刺眼的光散开，透明灯柱则让人看清灯是怎么装起来的。1923 年，学校开始强调艺术与技术的结合。可那盏看起来像从流水线上下来的玻璃灯，做起来依然费手工，卖得也贵。后来搬到德绍，学校跟工厂合作，反倒是墙上一层不起眼的细纹壁纸，成卷地进了寻常人家。',
  '十四年里，学校搬了两次。1933 年，在纳粹的压力下，教师们决定解散柏林的学校。有人带着课堂上的问题去了芝加哥。下次开灯时，顺着灯柱往上看。设计师藏起了什么，又把什么留在眼前？',
];
export const photos = {
  manifesto: ['feininger-kathedrale-1919', '费宁格为包豪斯宣言创作的木刻《大教堂》', 'Lyonel_feininger,_manifesto_bauhaus,_xilografia,_1919.jpg', 'Francesco Bini', 'by-sa/4.0'],
  berlin: ['berlin-bauhaus-kostuemfest-1933', '1933 年柏林包豪斯化装舞会请柬背面', 'Bauhaus_Berlin_Kostümfest_1933.jpg', 'Bauhaus Berlin · 公有领域'],
  chicago: ['crown-hall-iit-chicago', '芝加哥，伊利诺伊理工学院克朗楼', 'Crown_Hall_1.jpg', 'Joe Ravi', 'by-sa/3.0'],
  ulm: ['hfg-ulm-building', '1955 年，乌尔姆造型学院校舍', '1955_Foto-HansGConrad_HfGUlm_Architekt-MaxBill.jpg', 'Hans G. Conrad / René Spitz (Rechteinhaber)', 'by-sa/3.0'],
  paper: ['bauhaus-tapete-rasch', '包豪斯壁纸的三种纹样', 'Bauhaus_Ausstellung_Niedersächsischer_Landtag_drei_Bauhausmuster.jpg', 'Bauhäusler 100', 'by-sa/4.0'],
  metro: ['nyc-subway-helvetica-sign', '纽约地铁内文斯街站的站名牌', 'Nevins_Street_IRT_Eastern_Pkwy;_Helvetica_Overhead_Sign.JPG', 'DanTD', 'by-sa/4.0'],
};
// The roofline follows the original 1272 × 942 photograph.
function frontispiece() {
  return `<div class="bj-print">
    <svg viewBox="0 0 700 610" role="img" aria-label="德绍包豪斯校舍的黑白剪影，背后是红色圆形，前方是蓝色方块和黄色三角">
      <defs>
        <clipPath id="bj-roof"><path d="M178 426L666 132L725 142L792 110L1048 173V219L1148 242V260L1127 260V607H1045V718H202V651H181Z"/></clipPath>
        <pattern id="bj-lines" width="11" height="11" patternUnits="userSpaceOnUse"><path d="M0 0V11" stroke="#151515" stroke-width="6"/></pattern>
      </defs>
      <circle class="bj-sun" cx="281" cy="226" r="207" fill="var(--red)"/>
      <path d="M28 349L573 21M28 362L573 34M28 375L573 47" fill="none" stroke="#161616" stroke-width="4"/>
      <path d="M0 426H686M615 577V73" fill="none" stroke="#161616" stroke-width="1.5"/>
      <path d="M62 237V220M53.5 228.5H70.5M649 94V77M640.5 85.5H657.5" stroke="#161616" stroke-width="2"/>
      <g transform="translate(-41 82) scale(.56)" clip-path="url(#bj-roof)">
        <image href="${works[10].image}" width="1272" height="942" style="filter:grayscale(1) contrast(1.35)"/>
      </g>
      <path fill="var(--yellow)" d="M18 516L183 351V516Z"/>
      <path fill="var(--blue)" d="M416 440H578V602H416Z"/>
      <path fill="url(#bj-lines)" d="M529 324H656V550H529Z"/>
      <path fill="#161616" d="M181 484H416V516H181Z"/>
      <text x="58" y="552" font-size="14" font-weight="600" letter-spacing="3">DESSAU　 /　 1926</text>
    </svg>
    <button data-mono aria-pressed="false"><i></i><span>隐去色彩</span></button>
  </div>`;
}
function photo(key, caption) {
  const [src, alt] = typeof key === 'number' ? [works[key].image, caption] : ['assets/' + photos[key][0] + '.jpg', photos[key][1]];
  return `<figure><button data-enlarge aria-label="放大查看${alt}"><img src="${src}" alt="${alt}" loading="lazy" decoding="async">${icon("expand")}</button><figcaption>${caption}</figcaption></figure>`;
}
const label = (n, name) => `<small>0${n}　/　${stops[n-1]}　　 ${name}</small>`;
const years = [
  ['1919', '魏玛', '把工匠和艺术家请进同一间教室', '宣言封面上，一束束刻刀留下的白线指向教堂尖顶。盖起一座教堂需要石匠、木匠和画家一起出力。格罗皮乌斯想把这种合作带回学校。', 'manifesto', '费宁格《大教堂》　1919'],
  ['1925', '德绍', '把整间工坊翻给街上的人看', '魏玛的经费被削减，学校迁往德绍。次年新校舍落成。看玻璃转角，支撑楼板的柱子退到了里面，窗便能绕过墙角，连成一整片。1928 年接任校长的汉内斯·迈耶，把普通家庭的需要放在了设计课的中心。', 10, '格罗皮乌斯设计的德绍校舍　1926'],
  ['1932', '柏林', '关门前，还有一场舞会的请柬', '德绍停办后，第三任校长密斯·凡·德罗在柏林一座旧电话工厂里继续办学。看请柬左下角，那里印着新校址。1933 年 4 月，校舍遭到搜查、查封。7 月，教师们决定解散学校。', 'berlin', '柏林包豪斯化装舞会请柬　1933'],
];

const shades = [
  ['透明玻璃', '灯泡的轮廓清清楚楚。眼睛正对灯丝时，亮点格外抢眼。'],
  ['乳白玻璃', '灯泡的轮廓消失了。整片灯罩都亮起来，光也向四周散开。'],
  ['不透光金属', '从侧面看，光源藏了起来。光从下方的开口落在桌面上。'],
];
function lamplight() {
  return `<div class="bj-light" data-shade="1">
    <svg viewBox="0 0 520 400" role="img" aria-label="同一盏台灯更换灯罩后的光照示意">
      <defs>
        <radialGradient id="bj-glow"><stop stop-color="#fff5c7"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>
        <linearGradient id="bj-stem"><stop stop-color="#353332"/><stop offset=".4" stop-color="#fffaee"/><stop offset="1" stop-color="#535350"/></linearGradient>
      </defs>
      <circle class="bj-glow" cx="260" cy="135" r="218" fill="url(#bj-glow)"/>
      <path d="M0 308H520V400H0Z" fill="#363534"/>
      <ellipse cx="260" cy="329" rx="242" ry="44" fill="url(#bj-glow)"/>
      <path class="bj-beam" d="M156 165H364L485 330Q260 372 35 330Z" fill="#fff3bf"/>
      <ellipse cx="260" cy="332" rx="105" ry="16" fill="#171716"/>
      <ellipse cx="260" cy="328" rx="105" ry="15" fill="url(#bj-stem)"/>
      <path d="M246 150H274V325Q260 332 246 325Z" fill="url(#bj-stem)"/>
      <path d="M270 175L297 189V249" stroke="#222" fill="none" stroke-width="2"/>
      <circle cx="297" cy="251" r="5" fill="#181818"/>
      <path d="M239 150H281V181H239Z" fill="#343331"/>
      <circle cx="260" cy="118" r="35" fill="white"/>
      <path class="bj-shade" d="M156 165a104 104 0 0 1 208 0Z" stroke="#f6efd9" stroke-width="2"/>
    </svg>
    <div><small>材料实验　 /　 光照示意</small><h3>给同一盏灯换个罩子</h3>
    <div class="bj-switch">${shades.map(([name], i) => `<button data-material="${i}" aria-pressed="${i === 1}">${name}</button>`).join('')}</div>
    <p aria-live="polite">${shades[1][1]}</p></div>
  </div>`;
}

export function journal() {
  return `<main class="bj" tabindex="-1" aria-label="包豪斯导读">
    <section>
      <div class="bj-cover">
        <div class="bj-heading">
          <small>ISSUE　01 <i></i> 1919 — 1933</small>
          <h1>bauhaus</h1>
          <h2>包豪斯<span>当几何开始工作</span></h2>
          <p>一所只办了十四年的学校，<br>为什么它的灯和椅子，今天看起来还这么新？</p>
          <div class="bj-actions"><button class="bj-start" data-go="intro">开始阅读 ${icon('down')}</button>
            <button data-wall>自由逛展 ${icon('wall')}</button></div>
        </div>
        ${frontispiece()}
      </div>
      <div class="bj-block bj-story">
        <div>${photo(9,'卡尔·尤克与威廉·瓦根费尔德的台灯　1923–24')}</div>
        <div>${label(1,'BAUHAUS')}<h2>从一盏灯说起</h2>${story.map(p=>`<p>${p}</p>`).join('')}</div>
      </div>
      <div class="bj-block bj-type">
        <div><small>看一页书　 /　 1923</small><h2>拿掉红色，<br>你先读到什么？</h2>
        <p>试着不去认德文。左边的大写 B 把上下两行字勾在一起。再往下，竖排的魏玛顶住两行年份，右边却空出了一大片。颜色退去，字的大小和方向还在引路。</p>
        <button data-mono aria-pressed="false"><i></i><span>隐去色彩</span></button></div>
        ${photo(13,'莫霍利-纳吉《魏玛国立包豪斯 1919–1923》扉页')}
      </div>
    </section>
    <section class="bj-block bj-history">
      ${label(2,'WEIMAR — DESSAU — BERLIN')}<h2>十四年，三座城</h2>
      <div class="bj-dates">${years.map(([year,city],i)=>`<button data-year="${i}" aria-pressed="${!i}">${year}<span>${city}</span></button>`).join('')}</div>
      <div aria-live="polite">${years.map(([, , title, text, key, cap], i)=>`<div class="bj-event" ${i ? 'hidden':''}>
        ${photo(key,cap)}<div><h3>${title}</h3><p>${text}</p>
        ${i<2 ? `<button class="bj-next" data-year="${i+1}">下一站 · ${years[i+1][1]} ${icon('next')}</button>` : `<button class="bj-next" data-go="2">去看工坊里的器物 ${icon('down')}</button>`}</div>
      </div>`).join('')}</div>
    </section>
    <section class="bj-block bj-objects">
      ${label(3,'MATERIAL')}<h2>每种材料，都有脾气</h2>
      <div class="bj-pair">
        <div>${photo(6,'玛丽安娜·布兰特　银与乌木茶具　1924')}<h3>手指碰到的地方</h3><p>顺着银器上的高光走，到那半圈乌木就停了。金属传热快，木头慢。一只手还没伸过去，已经知道该握哪儿。</p></div>
        <div>${photo(11,'马塞尔·布劳耶　B3 俱乐部椅　1925')}<h3>扶手底下，空了</h3><p>把一把厚重的皮沙发放在旁边想一想。钢管绕出扶手和靠背，宽带只接住手臂、背和腿。隔着一把椅子，地面仍然看得清。</p></div>
      </div>
      ${lamplight()}
      <div class="bj-paper">${photo('paper','包豪斯与 Rasch 合作的壁纸样本')}<div><h3>铺满一面墙，会不会太吵？</h3>
        <p>放大看看，那些看似平涂的色块里藏着细格和短线。比起一件件手工制作的银器，这样的图案更容易反复印在成卷的纸上。</p></div></div>
    </section>
    <section class="bj-block bj-echo">
      ${label(4,'CHICAGO　/　ULM')}<h2>学校关了，课还在上</h2>
      <div class="bj-pair">
        <div>${photo('chicago','密斯·凡·德罗　芝加哥克朗楼　1956')}<h3>芝加哥的两间教室</h3><p>1937 年，莫霍利-纳吉在芝加哥创办「新包豪斯」，学生继续用光和材料做实验。同城还有另一条线索。密斯在伊利诺伊理工学院教建筑，后来设计了图中的克朗楼，把屋顶吊在钢梁下，让学生共享一整层没有柱子挡路的空间。</p></div>
        <div>${photo('ulm','马克斯·比尔　乌尔姆造型学院　1955')}<h3>从一件东西到一套系统</h3><p>曾在德绍上学的马克斯·比尔，1953 年参与创办了乌尔姆造型学院。这里也有基础课。后来，乌尔姆的设计团队为汉莎航空做了一整套视觉识别。小到一张机票，大到一架飞机，旅客远远看见相同的颜色和标志，就知道该往哪儿走。</p></div>
      </div>
    </section>
    <section class="bj-block bj-street">
      ${photo('metro','纽约地铁　内文斯街站')}
      <div>${label(5,'NEW YORK')}<h2>车门只开几秒</h2>
        <p>想象你坐在车里，刚从手机上抬头。站台上有灯管、柱子、反光的车窗。黑底把这些干扰隔开，白字把站名送到眼前。</p>
        <p>光凭一行无衬线字，没法认定这块牌子出自包豪斯。倒是可以借用工坊里的办法，改掉一个条件，看看它还管不管用。</p>
        <button class="bj-next" data-sign aria-pressed="false">试试降低字与底色的反差</button>
        <div class="bj-sign">Nevins Street</div><figcaption>站名字样模拟</figcaption>
      </div>
    </section>
    <section class="bj-block bj-finish">
      <div>${label(6,'KOMPOSITION')}<h2>轮到你排一张了</h2>
        <p>把音乐节的名字换成自己的，推一推图文分界线。让唱片转起来，再暂停。你的目光先落在标题上，还是那张唱片上？</p>
        <div class="bj-actions"><button class="bj-start" data-tool="work">进入工坊 ${icon('work')}</button><button data-tool="lab">看五步拆解 ${icon('layers')}</button></div>
      </div><button class="bj-preview" data-tool="work" aria-label="编辑音乐节海报">${composition(0,'Frequenz',0,55,5,false,true)}</button>
      <div class="bj-end"><button data-go="0">${icon('up')} 回到封面</button><button data-tool="notes">${icon('book')} 展签与出处</button><button data-go="hall">继续逛展 ${icon('down')}</button></div>
    </section>
    <div class="bj-hall">
      <div class="bj-mosaic" aria-hidden="true">${[12,11,16,19,13,8,9,21].map(n=>`<img src="${works[n].image}" alt="" loading="lazy">`).join('')}</div>
      <div class="bj-invite">
        <small>FREIER RUNDGANG　/　24 件展品</small>
        <h2>自由逛展</h2><p>拖动展墙，放大细节，点开你感兴趣的作品。</p>
        <button data-wall>${icon('wall')} 打开展墙</button>
        <div>继续向下滑动进入 ${icon('down')}</div>
      </div>
    </div>
  </main>
  <div class="bj-route" role="navigation" aria-label="六站导读">${stops.map((title,i) =>
    `<button data-go="${i}"><b>0${i+1}</b>${title}</button>`).join('')}</div>`;
}

export function bindJournal(root, enterWall) {
  const book = root.querySelector('.bj');
  const sections = [...book.querySelectorAll(':scope > section')];
  const anchors = { intro: '.bj-story', type: '.bj-type', paper: '.bj-paper', hall: '.bj-hall' };
  const markers = root.querySelectorAll('.bj-route button');
  const mark = () => {
    const edge = book.getBoundingClientRect().top + book.clientHeight * .34;
    const end = book.scrollTop + book.clientHeight >= book.scrollHeight - 1;
    const active = end ? sections.length - 1 : sections.findLastIndex(s => s.getBoundingClientRect().top <= edge);
    markers.forEach((b,i) => {
      if (i === active) b.setAttribute('aria-current','step');
      else b.removeAttribute('aria-current');
    });
  };
  // Only a deliberate downward gesture at the end can hand control to the zoomable atlas.
  let downUntil = 0;
  let touchY;
  const enterAtEnd = () => {
    if (performance.now() >= downUntil || book.scrollHeight - book.scrollTop - book.clientHeight > 2) return;
    downUntil = 0;
    enterWall(true);
  };
  const gesture = dy => {
    downUntil = dy > 0 ? performance.now() + 650 : 0;
    enterAtEnd();
  };
  book.addEventListener('wheel', e => { if (!e.ctrlKey) gesture(e.deltaY); }, {passive:true});
  book.addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, {passive:true});
  book.addEventListener('touchmove', e => {
    if (e.touches.length === 1) gesture(touchY - e.touches[0].clientY);
    touchY = e.touches[0].clientY;
  }, {passive:true});
  book.addEventListener('scroll', () => { mark(); enterAtEnd(); }, {passive:true});
  new ResizeObserver(mark).observe(book);
  book.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('mono' in d) {
      const mono = b.closest('.bj-type, .bj-print').classList.toggle('monochrome');
      b.setAttribute('aria-pressed',mono);
      b.querySelector('span').textContent = mono ? '恢复色彩' : '隐去色彩';
    } else if ('year' in d) {
      book.querySelectorAll('.bj-event').forEach((el,i) => el.hidden = i !== +d.year);
      const years = book.querySelectorAll('.bj-dates button');
      years.forEach((el,i) => el.setAttribute('aria-pressed',i === +d.year));
      if (b.classList.contains('bj-next')) {
        years[+d.year].focus({preventScroll:true});
        book.querySelector('.bj-dates').scrollIntoView({block:'start'});
      }
    } else if ('material' in d) {
      const light = b.closest('.bj-light');
      light.dataset.shade = d.material;
      light.querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', el === b));
      light.querySelector('p').textContent = shades[d.material][1];
    } else if ('sign' in d) {
      const low = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed',low);
      b.textContent = low ? '恢复黑底白字' : '试试降低字与底色的反差';
    }
  });
  return {
    focus() {
      downUntil = 0;
      book.focus({preventScroll:true});
    },
    go(id, instant=false) {
      downUntil = 0;
      const target = anchors[id] ? book.querySelector(anchors[id]) : sections[+id];
      const near = Math.abs(target.offsetTop - book.scrollTop) < book.clientHeight * 2;
      const smooth = !instant && near && !matchMedia('(prefers-reduced-motion:reduce)').matches;
      book.scrollTo({top:target.offsetTop, behavior:smooth ? 'smooth':'instant'});
      target.tabIndex = -1;
      target.focus({preventScroll:true});
      mark();
    }
  };
}

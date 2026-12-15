import { icon, link } from './controls.js';
import { works } from './collection.js?v=5';

const references = [
  [9, 'intro', '01 初识', '同样是玻璃，为什么一白一透？', '看馆藏台灯的尺寸和用料，再读工坊怎样把一盏手工灯做成工业品的样子。', [
    ['纽约现代艺术博物馆', 'https://www.moma.org/collection/works/4056'],
    ['蓬皮杜中心', 'https://www.centrepompidou.fr/en/ressources/oeuvre/cXbr87k'],
  ]],
  ['manifesto', '1', '02 校史', '一所学校，为什么搬了两次家？', '顺着三座城市查建校、迁址与解散的年份。预备课档案还讲了新生怎样从纸、木材和金属学起。', [
    ['包豪斯档案馆 · 十四年', 'https://www.bauhaus.de/en/discover/article/14-years-of-bauhaus/'],
    ['预备课与工坊', 'https://www.bauhaus.de/en/discover/article/preliminary-course-workshops-and-bauhaus-diploma/'],
  ]],
  [10, '1', '02 校史', '从魏玛到德绍，工坊有什么变化？', '对照德绍基金会的年表，分清迁校和新校舍落成的时间，再看学校与工业生产的关系。', [
    ['德绍包豪斯基金会', 'https://bauhaus-dessau.de/en/institution/chronology/'],
  ]],
  [11, '2', '03 器物', '钢管椅的受力点在哪里？', '对照 B3 椅的实物照片和设计故事，沿扶手追踪弯折的钢管，看看哪些地方只用了一条宽带。', [
    ['Knoll · 瓦西里椅', 'https://www.knoll.com/story/shop/how-the-wassily-chair-changed-it-all'],
  ]],
  ['chicago', '3', '04 回响', '新包豪斯和克朗楼是什么关系？', '同在芝加哥，前者是莫霍利-纳吉开办的学校，后者是密斯设计的建筑。两所学院分别记录了这两段历史。', [
    ['芝加哥设计学院', 'https://id.iit.edu/new-bauhaus/'],
    ['伊利诺伊理工学院建筑学院', 'https://arch.iit.edu/history'],
  ]],
  ['ulm', '3', '04 回响', '从基础课到航空公司的视觉识别', '读乌尔姆造型学院自己的校史，看看马克斯·比尔带来的教学方法，后来怎样受到新一代教师的挑战。', [
    ['乌尔姆造型学院档案馆', 'https://hfg-archiv.museumulm.de/en/the-hfg-archive/history/'],
  ]],
  ['metro', '4', '05 日常', '站台上，是什么让你一眼认出站名？', '对照内文斯街站的完整现场照片。正文里的明暗实验是本站模拟，展示的是图文反差。', [
    ['维基共享资源 · 现场照片', 'https://commons.wikimedia.org/wiki/File:Nevins_Street_IRT_Eastern_Pkwy;_Helvetica_Overhead_Sign.JPG'],
  ]],
];

const plates = [
  [10, '0', '封面 · 德绍校舍', '封面沿屋顶轮廓剪裁为黑白拼贴，校史里可以看彩色原图。'],
  [9, 'intro', '01 初识 · 两盏台灯', '开篇并排比较透明玻璃柱和金属柱。'],
  [13, 'type', '01 初识 · 画册扉页', '隐藏红色的排版实验用了这页原稿。'],
  ['manifesto', '1', '02 校史 · 魏玛', '从尖塔周围的木刻线条读建校宣言。', 0],
  ['berlin', '1', '02 校史 · 柏林', '化装舞会请柬左下角印着学校迁址后的地址。', 2],
  [6, '2', '03 器物 · 银与乌木茶具', '乌木把手是观察材料和用途的起点。'],
  [11, '2', '03 器物 · B3 俱乐部椅', '展墙第 12 件也用了这张实物照。'],
  ['paper', 'paper', '03 器物 · 壁纸', '三块纸样展示了重复纹理之间的微小差别。'],
  ['chicago', '3', '04 回响 · 克朗楼', '用这张外景照片看屋顶上方的钢梁。'],
  ['ulm', '3', '04 回响 · 乌尔姆校舍', '马克斯·比尔设计的校园，摄于 1955 年。'],
  ['metro', '4', '05 日常 · 纽约地铁', '站名字样模拟的现场参照。'],
];

export function referencesPanel(photos) {
  const picture = key => typeof key === 'number' ? works[key].image : 'assets/' + photos[key][0] + '.jpg';
  const entry = (key, id, place, title, why, links, year) => `
    <div class="ref-entry">
      <button data-go="${id}" ${year != null ? `data-city="${year}"` : ''} aria-label="回看${place}正文">
        <img loading="lazy" src="${picture(key)}" alt=""><span>${icon('book')}回看正文</span>
      </button>
      <div><small>${place}</small><h3>${title}</h3><p>${why}</p><div class="ref-links">${links}</div></div>
    </div>`;
  const guide = references.map(([key, id, place, title, why, sources]) =>
    entry(key, id, place, title, why, sources.map(([name,url]) => link(url,name)).join(''))).join('');
  const pictures = plates.map(([key,id,title,why,year]) => {
    const w = works[key];
    const [, , file, by, license] = photos[key] || [];
    const credit = w ? w.credit : by;
    const cc = license || (credit.includes('BY-SA') ? 'by-sa/3.0' : credit.includes('BY') ? 'by/3.0' : null);
    return entry(key, id, title, w ? w.by : photos[key][1], why,
      link(w ? w.link : 'https://commons.wikimedia.org/wiki/File:' + file, '查看原图档案') +
      `<span>${credit.split(' · CC')[0]}</span>` +
      (cc ? link('https://creativecommons.org/licenses/' + cc + '/', 'CC ' + cc.replace('/', ' ').toUpperCase()) : ''), year);
  }).join('');
  return `<h2>展签与出处</h2>
    <p>点缩略图回到本期对应段落。带 ${icon('outside')} 的链接会在新标签页打开。</p>
    <div class="ref-menu">${['阅读线索','图片来源','延伸与许可'].map((name,i)=>
      `<button data-source="${i}" aria-pressed="${!i}">${name}</button>`).join('')}</div>
    <div data-list>${guide}</div>
    <div data-list hidden><p>照片按版面缩放或裁切，改动沿用原许可。图中实物的作者和拍摄者分别标注。</p>${pictures}</div>
    <div data-list hidden>
      <h3>还想看看别的设计？</h3>
      <p>这些链接供进一步探索。展墙中标为「形式对读」的作品，用来比较构图，尚无直接师承的依据。</p>
      <div class="ref-links">
        ${link('https://www.canadiantypography.ca/', '加拿大印刷档案 · 看版式')}
        ${link('https://xhu96.github.io/bauhaus-ui-library/storybook/', 'Bauhaus UI · 看交互组件')}
        ${link('https://www.esned.art/bauhaus-stories', 'Bauhaus Stories · 读线上杂志')}
        ${link('https://moonvy.com/blog/resources/', 'Moonvy · 找设计资源')}
      </div>
      <h3>展墙与工坊的素材许可</h3>
      <p>展墙里的网页和动态海报有各自的项目许可。工坊用 Jost 排印拉丁字母，以下为本地许可文本。</p>
      <div class="ref-links">${[['mg','KONSTRUKTION · MIT'],['volks','Volks-Typo · MIT'],['boguz','Luis Pato · MIT'],['pattern','Robson · GPL 3.0'],['OFL','Jost · SIL OFL']].map(([file,name])=>link('assets/folio/'+file+'.txt',name)).join('')}</div>
    </div>`;
}

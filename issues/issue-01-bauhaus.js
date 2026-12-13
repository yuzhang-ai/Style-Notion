import { works, chapters, historyStops } from './collection.js';
import { art, cover, composition, templates, palettes } from './prints.js';

const num = (n) => String(n).padStart(2, '0');
const arrow = (back = false) =>
  `<svg aria-hidden="true" width="32" height="22" viewBox="0 0 32 22" style="transform:rotate(${back ? 180 : 0}deg)"><path fill="none" stroke="currentColor" stroke-width="2" d="M1 11H30M20 1L30 11L20 21"/></svg>`;
const link = (url, label) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
const labels = ['封面', '作品', '溯源', '拆解', '工坊'];
const steps = ['原始内容', '划分网格', '拉开字级', '拼合形状', '分配颜色', '加入运动'];
const instructions = [
  '只留下演出信息和一个圆。标题和时间差不多大，眼睛得逐行读。',
  '让标题和按钮共用一条左边线。从左到右量一量，竖线把画面分成 55% 的文字区和 45% 的图像区。',
  '把演出名放大加粗，日期退到一旁。把屏幕拿远，最先读到的是什么？',
  '用一张圆唱片跨过两个矩形。直线在圆的两端露出来，唱片显得更完整。',
  '让红和蓝占据两块大面积，黄色只标在唱片上。有限的亮色也能指路。',
  '页面只转动唱片。购票入口留在原地，鼠标不需要追着按钮跑。',
];
const timeline = 'https://www.bauhaus.de/en/discover/article/14-years-of-bauhaus/';
const notes = `<h2>展签与出处</h2><p>本期沿着几何构成这条线看包豪斯。部分作品由作者明确致敬，另一些只在形式上相遇。展签里的「形式对读」不代表师承关系。每件展品都能单独查看原作或项目。</p>
<h3>学校与课程</h3>${link(timeline, '包豪斯档案馆 · 校史')}${link('https://www.bauhaus.de/en/discover/article/preliminary-course-workshops-and-bauhaus-diploma/', '材料与预备课')}${link('https://bauhaus-dessau.de/en/institution/chronology/', '德绍包豪斯基金会')}${link('https://id.iit.edu/new-bauhaus/', '芝加哥设计学院')}
<h3>继续逛</h3>${link('https://moonvy.com/blog/resources/', 'Moonvy 周刊资源库')}${link('https://www.canadiantypography.ca/', '加拿大印刷档案馆')}${link('https://xhu96.github.io/bauhaus-ui-library/storybook/', 'Bauhaus UI · 组件库')}${link('https://www.esned.art/bauhaus-stories', 'Bauhaus Stories · 线上杂志')}
<h3>图像与许可</h3><p>展墙按版面裁切，点开可看完整构图。器物照片由 Sailko 拍摄，茶具采用 ${link('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0')}，台灯采用 ${link('https://creativecommons.org/licenses/by-sa/3.0/', 'CC BY-SA 3.0')}，对应裁切沿用原许可。其余历史图像的馆藏与署名见各件展签。本站构图示意与工坊习作均为本期创作，示意图不作原片使用。</p>${[
  ['mg', 'KONSTRUKTION · MIT'],
  ['volks', 'Volks-Typo · MIT'],
  ['boguz', 'Luis Pato · MIT'],
  ['pattern', 'Robson · GPL 3.0'],
  ['OFL', 'Jost · SIL OFL'],
]
  .map(([f, t]) => link('assets/folio/' + f + '.txt', t))
  .join('')}`;
const poster = (i) =>
  `<button data-art="${i}" aria-label="${works[i].title}">${art(works[i])}<span>${num(i + 1)}　${works[i].title}</span></button>`;
const options = (list, key) => list.map((t, i) => `<button data-${key}="${i}">${t}</button>`).join('');
function markup() {
  return `<div class="bh" tabindex="-1">
 <header><button data-back>${arrow(true)} 展廊</button><button class="fn-logo" data-go="0" aria-label="第一期封面"><i></i><i></i><i></i><b>Style Notion</b></button>
 <small>NO. 01　 /　 GEOMETRIE</small><button data-notes>展签与出处 <b>＋</b></button></header>
 <main class="fn-stage">
 <section class="fn-cover">
 <div class="fn-copy"><div class="fn-kicker"><em></em>包豪斯 <span>1919 — 1933</span></div>
 <h1 aria-label="bauhaus"><span>bau</span><span>haus</span></h1>
 <div class="fn-enter"><button data-go="1"><b>${arrow()}</b>进入作品展</button><strong>当几何开始工作</strong></div></div>
 ${cover()}
 </section>
 <section class="fn-gallery" inert>
 <div class="fn-sub"><h2></h2><div class="fn-tabs">${options(chapters, 'page')}</div><button data-pure>纯看作品</button></div>
 <div class="fn-pages">${chapters.map((_, g) => `<div class="fn-wall">${Array.from({ length: 6 }, (_, i) => poster(i + g * 6)).join('')}</div>`).join('')}</div>
 <div class="fn-hint"><span>点开看全图与展签</span><span>拖动换组　/　按住空格纯看</span></div>
 </section>
 <section class="fn-time" inert><div class="fn-chron"></div><div class="fn-axis">${options(
   historyStops.map(([year]) => year),
   'year',
 )}</div></section>
 <section class="fn-lab" inert>
 <div class="fn-paper"><div class="fn-compare"><div class="fn-base"></div><div class="fn-after"></div><i></i><input type="range" aria-label="左右拖动对比原稿与改稿" min="0" max="100" value="73"></div>
 <div class="fn-hint"><span>← 改稿</span>拖动分界线<span>原稿 →</span></div></div>
 <div class="fn-controls"><small>01 — 05　 /　 COMPOSITION</small><h2>把一场演出<br>排进屏幕</h2><div class="fn-tabs">${options(steps.slice(1), 'step')}</div><p></p><button data-go="4">带到工坊 ${arrow()}</button></div>
 </section>
 <section class="fn-work" inert>
 <div class="fn-paper"><div class="fn-output"></div><div class="fn-hint"><span>16 : 9　 /　 1200 × 675</span><button data-grid>显示网格</button></div></div>
 <div class="fn-controls"><h2>构成工坊</h2><div class="fn-tabs">${options(
   templates.map((t) => t[0]),
   'template',
 )}</div>
 <label>标题<input type="text" maxlength="16" value="Frequenz" autocomplete="off"></label>
 <label>图文分界 <output>55%</output><input type="range" min="38" max="65" value="55"></label>
 <div class="fn-colors">${options(
   palettes.map(
     (p, i) =>
       `<span class="fn-sr">${['原色', '陶土', '荧光', '黑白'][i]}</span>` +
       p
         .slice(0, 3)
         .map((c) => `<i style="background:${c}"></i>`)
         .join(''),
   ),
   'palette',
 )}</div>
 <div class="fn-save"><button data-png>导出 PNG ↓</button><button data-svg>SVG ↓</button><button data-code>复制代码</button></div><span role="status"></span></div>
 </section>
 </main>
 <footer><small class="fn-counter"></small><nav>${options(labels, 'go')}</nav><div class="fn-turn"><button data-delta="-1" aria-label="上一幅">${arrow(true)}</button><button data-delta="1" aria-label="下一幅">${arrow()}</button></div></footer>
 <dialog aria-label="作品与资料"><button data-close aria-label="关闭">×</button><div class="fn-content"></div></dialog>
 </div>`;
}

export function mountIssue01(container, { standalone = false, onBackToGallery = null } = {}) {
  container.innerHTML = markup();
  const root = container.firstElementChild;
  const $ = (s) => root.querySelector(s);
  const all = (s) => Array.from(root.querySelectorAll(s));
  const modal = $('dialog'),
    content = $('.fn-content'),
    range = $('.fn-compare input'),
    title = $('[type=text]'),
    weight = $('.fn-work [type=range]');
  const less = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const press = (name, index) =>
    all((name === 'go' ? 'nav ' : '') + '[data-' + name + ']').forEach((b) =>
      b.setAttribute('aria-pressed', Number(b.dataset[name]) === index),
    );
  const animate = (el) => {
    if (!less())
      el.animate(
        [
          { opacity: 0, transform: 'translateY(14px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 480, easing: 'cubic-bezier(.2,.7,.2,1)' },
      );
  };
  let scene = 0,
    page = 0,
    year = 0,
    current = -1,
    step = 4,
    template = 0,
    palette = 0,
    grid = false,
    down = null,
    blocked = 0;
  function togglePure(active) {
    root.classList.toggle('pure', active);
    $('[data-pure]').textContent = active ? '退出纯看' : '纯看作品';
  }
  function show(index) {
    scene = index;
    all('section').forEach((el, i) => {
      el.inert = i !== scene;
      el.dataset.pos = i === scene ? 'here' : i < scene ? 'left' : 'right';
    });
    press('go', scene);
    $('.fn-counter').textContent = num(scene + 1) + '  /  05';
    $('.fn-turn button').disabled = scene === 0;
    $('.fn-turn button:last-child').setAttribute('aria-label', scene === 4 ? '回到封面' : '下一幅');
    togglePure(false);
    if (root.contains(document.activeElement) && document.activeElement.closest('[inert]'))
      root.focus({ preventScroll: true });
  }
  function spread(index) {
    page = index;
    $('.fn-gallery h2').textContent = num(6 * page + 1) + ' — ' + num(6 * page + 6);
    press('page', page);
    all('.fn-wall').forEach((el, i) => {
      el.inert = i !== page;
      el.style.transform = 'translate3d(' + (i - page) * 105 + '%,0,0)';
    });
  }
  function era(i) {
    year = i;
    press('year', i);
    const [date, city, heading, n, body] = historyStops[i];
    $('.fn-chron').innerHTML =
      `<button data-art="${n}" aria-label="查看${works[n].title}">${art(works[n])}<span>${['工坊作例 · Jucker / Wagenfeld 灯具，1923–24', '同期海报 · Joost Schmidt，1923', '钢管椅 · Breuer，1925（示意图）', '停刊前的校刊 · 1931 年 7 月', '早期实验 · 莫霍利-纳吉感光作品，1926'][i]} ↗</span></button>
    <div><strong>${date}</strong><small>${city}</small><h2>${heading}</h2><p>${body}</p>
    ${link(i === 4 ? 'https://id.iit.edu/new-bauhaus/' : i === 0 ? 'https://www.bauhaus.de/en/discover/article/preliminary-course-workshops-and-bauhaus-diploma/' : timeline, '读校史')}</div>`;
    animate($('.fn-chron'));
  }
  function move(d) {
    if (modal.open) {
      if (current >= 0) view((current + d + works.length) % works.length);
      return;
    }
    if (scene === 1 && chapters[page + d]) return spread(page + d);
    if (scene === 2 && historyStops[year + d]) return era(year + d);
    if (scene === 3 && steps[step + 1 + d] && step + d >= 0) return compare(step + d);
    const next = scene + d;
    if (next < 0) return;
    if (next === 1) spread(d > 0 ? 0 : 3);
    if (next === 2) era(d > 0 ? 0 : 4);
    if (next === 3) compare(d > 0 ? 0 : 4);
    show(next % 5);
  }
  // 在展签下方沿半圆拖动指针，预览编号后松开换画。
  function dial(i) {
    const ticks = works
      .map(
        (_, n) =>
          `<path transform="rotate(${(n * 180) / 23 - 90} 77 74)" d="M77 6V${n % 6 ? 12 : 19}" stroke="currentColor" stroke-width="2"/>`,
      )
      .join('');
    return `<div class="fn-dial" role="slider" aria-label="沿弧线换展品" tabindex="0" aria-valuemin="1" aria-valuemax="24" aria-valuenow="${i + 1}">
    <svg viewBox="0 0 154 82" aria-hidden="true">${ticks}<path class="fn-needle" style="transform:rotate(${(i * 180) / 23 - 90}deg)" fill="var(--red)" d="M73 74L77 11L81 74Z"/><circle cx="77" cy="74" r="6" fill="currentColor"/></svg>
    <b>${num(i + 1)}</b></div>`;
  }
  function bindDial(i) {
    const el = $('.fn-dial');
    let target = i;
    const point = (e) => {
      const rect = el.getBoundingClientRect();
      const a = Math.atan2(e.clientX - rect.left - rect.width / 2, Math.max(0, rect.bottom - 8 - e.clientY));
      target = Math.min(23, Math.max(0, Math.round((a / Math.PI + 0.5) * 23)));
      el.setAttribute('aria-valuenow', target + 1);
      el.querySelector('b').textContent = num(target + 1);
      el.querySelector('path.fn-needle').style.transform = 'rotate(' + ((target * 180) / 23 - 90) + 'deg)';
    };
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId);
      point(e);
    };
    el.onpointermove = (e) => {
      if (el.hasPointerCapture(e.pointerId)) point(e);
    };
    el.onpointerup = (e) => {
      point(e);
      if (target !== i) view(target);
    };
    el.onpointercancel = () => view(i);
  }
  function scalePreview() {
    const frame = $('.fn-frame iframe');
    if (!frame) return;
    const parent = frame.parentNode;
    const scale = Math.min(1, parent.clientWidth / 1280);
    frame.style.width = parent.clientWidth / scale + 'px';
    frame.style.height = parent.clientHeight / scale + 'px';
    frame.style.transform = 'scale(' + scale + ')';
  }
  new ResizeObserver(scalePreview).observe(content);
  function view(i) {
    current = i;
    const w = works[i];
    const onDial = document.activeElement.classList.contains('fn-dial');
    content.innerHTML = w
      ? `<div class="fn-frame">${art(w)}${w.diagram && w.diagram !== 'radio' ? '<small>构图示意　/　STUDY</small>' : ''}</div><article>
   <small>${num(i + 1)} / 24　 ·　 ${w.tag}</small><h2>${w.title}</h2><b>${w.by}</b><p>${w.text}</p><p>${w.tryIt}</p>
   <div class="fn-links">${w.frame ? '<button data-live>现场浏览 ↗</button>' : ''}${w.link ? link(w.frame || w.link, '查看原作') : '<button data-go="4">进入工坊 →</button>'}
   ${w.frame ? link(w.link, '项目资料') : ''}</div><small>${w.credit}</small>
   <div class="fn-turn"><button data-delta="-1" aria-label="上一件">${arrow(true)}</button>${dial(i)}<button data-delta="1" aria-label="下一件">${arrow()}</button></div></article>`
      : `<article class="fn-notes">${notes}</article>`;
    if (!modal.open) {
      const trigger =
        document.activeElement.closest('[data-art]') ||
        root.querySelector('section:not([inert]) [data-art="' + i + '"]');
      const pos = trigger?.getBoundingClientRect();
      modal.style.transformOrigin = pos
        ? pos.x + pos.width / 2 + 'px ' + (pos.y + pos.height / 2) + 'px'
        : '85% 10%';
      modal.showModal();
    } else animate(content);
    if (w) bindDial(i);
    modal.scrollTop = 0;
    content.scrollTop = 0;
    $('.fn-content article').scrollTop = 0;
    $(onDial && w ? '.fn-dial' : '[data-close]').focus({ preventScroll: true });
  }
  function close() {
    if (!modal.open) return;
    modal.close();
    current = -1;
    window.setTimeout(
      () => {
        if (!modal.open) content.replaceChildren();
      },
      less() ? 0 : 500,
    );
  }
  function compare(n) {
    step = n;
    press('step', step);
    $('.fn-base').innerHTML = composition(0, 'Frequenz', 0, 55, 0);
    $('.fn-after').innerHTML = composition(0, 'Frequenz', 0, 55, step + 1, false, true);
    $('.fn-lab p').textContent = instructions[n + 1];
    animate($('.fn-after'));
  }
  function make(playing) {
    const clean = (title.value.trim() || templates[template][1])
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
    const svg = composition(template, clean, palette, +weight.value, 5, playing && grid, playing);
    const probe = document.createElement('template');
    probe.innerHTML = svg;
    const t = probe.content.querySelector('text[y="415"]');
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = '740 100px Jost, sans-serif';
    const units = ctx.measureText(t.textContent).width / 100;
    t.style.fontSize = Math.min(172, (+weight.value * 12 - 74) / Math.max(1, units)) + 'px';
    return probe.innerHTML;
  }
  function draw() {
    press('template', template);
    press('palette', palette);
    $('output').value = weight.value + '%';
    $('.fn-output').innerHTML = make(true);
    $('[data-grid]').textContent = grid ? '隐藏网格' : '显示网格';
    $('[role=status]').textContent = '';
  }
  const save = (blob, ext) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bauhaus-01.' + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  async function publish(format) {
    const status = $('[role=status]');
    try {
      let data = make(false).replace('<svg ', '<svg width="1200" height="675" ');
      if (format === 'code') {
        await navigator.clipboard.writeText(data);
        status.textContent = '已复制 SVG 代码';
        return;
      }
      const font = await fetch('assets/folio/jost.ttf');
      if (!font.ok) throw Error('font');
      const uri = await new Promise((resolve, reject) => {
        const file = new FileReader();
        file.onload = () => resolve(file.result);
        file.onerror = reject;
        font
          .arrayBuffer()
          .then((buffer) => file.readAsDataURL(new Blob([buffer], { type: 'font/ttf' })), reject);
      });
      const license = await (await fetch('assets/folio/OFL.txt')).text();
      data = data.replace(
        'svg">',
        'svg"><metadata>' +
          license.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
          '</metadata><style>@font-face{font-family:Jost;src:url(' +
          uri +
          ');font-weight:100 900}</style>',
      );
      const blob = new Blob([data], { type: 'image/svg+xml;charset=utf-8' });
      if (format === 'svg') return save(blob, 'svg');
      const img = new Image();
      img.src = URL.createObjectURL(blob);
      try {
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 675;
        canvas.getContext('2d').drawImage(img, 0, 0);
        const png = await new Promise((resolve) => canvas.toBlob(resolve));
        if (!png) throw Error();
        save(png, 'png');
      } finally {
        URL.revokeObjectURL(img.src);
      }
    } catch {
      status.textContent = '浏览器未能完成操作，请试试下载 SVG';
    }
  }

  range.oninput = () => $('.fn-compare').style.setProperty('--split', range.value + '%');
  weight.oninput = title.oninput = draw;
  modal.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  root.onclick = (e) => {
    if (Date.now() < blocked && e.detail > 0) return;
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('back' in d) {
      if (standalone) location.href = './';
      else onBackToGallery?.();
    } else if ('go' in d) {
      const carry = b.closest('.fn-lab') || current === 23;
      close();
      if (carry) {
        template = 0;
        title.value = templates[0][1];
        palette = 0;
        weight.value = 55;
        grid = false;
        draw();
      }
      show(+d.go);
      if (+d.go === 1) root.focus({ preventScroll: true });
    } else if ('delta' in d) move(+d.delta);
    else if ('page' in d) spread(+d.page);
    else if ('year' in d) era(+d.year);
    else if ('art' in d) view(+d.art);
    else if ('step' in d) compare(+d.step);
    else if ('pure' in d) togglePure(!root.classList.contains('pure'));
    else if ('notes' in d) view(-1);
    else if ('close' in d) close();
    else if ('live' in d) {
      if ($('iframe')) {
        view(current);
        return;
      }
      const w = works[current];
      $('.fn-frame').innerHTML =
        `<iframe title="${w.title}" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" src="${w.frame}"></iframe>`;
      b.textContent = '返回展图';
      scalePreview();
      $('.fn-links + small').textContent = '外部网站 · 如果未显示，请点「查看原作」';
      content.scrollTop = 0;
    } else if ('template' in d) {
      template = +d.template;
      title.value = templates[template][1];
      draw();
      animate($('.fn-output'));
    } else if ('palette' in d) {
      palette = +d.palette;
      draw();
    } else if ('grid' in d) {
      grid = !grid;
      draw();
    } else if ('png' in d || 'svg' in d || 'code' in d) publish(Object.keys(d)[0]);
  };
  const visible = () => !container.hidden && container.style.pointerEvents !== 'none';
  window.addEventListener(
    'keydown',
    (e) => {
      if (!visible()) return;
      if (e.key === 'Escape') {
        if (modal.open || root.classList.contains('pure')) {
          e.preventDefault();
          e.stopImmediatePropagation();
          close();
          togglePure(false);
        }
        return;
      }
      if (e.target.matches('input,textarea,select') || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === 'Space' && scene === 1 && !modal.open && !e.target.closest('button,a')) {
        e.preventDefault();
        togglePure(true);
      }
      if (e.target.closest('.fn-dial') && ['Home', 'End', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'Home' || e.key === 'End') view(e.key === 'Home' ? 0 : 23);
        else move(e.key === 'ArrowDown' ? -1 : 1);
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        move(e.key === 'ArrowRight' ? 1 : -1);
      }
    },
    true,
  );
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') togglePure(false);
  });
  window.addEventListener('blur', () => togglePure(false));
  let total = 0,
    last = 0,
    locked = 0;
  root.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || modal.open || e.target.closest('input') || !visible()) return;
      const now = performance.now();
      const delta =
        (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 18 : 1);
      if (now - last > 140 || Math.sign(delta) !== Math.sign(total)) total = 0;
      if (now < locked) {
        last = now;
        return;
      }
      if (now - last < 80 && Math.abs(delta) < 8 && total === 0) {
        last = now;
        return;
      }
      last = now;
      total += delta;
      if (Math.abs(total) >= 52) {
        if (scene === 4 && total > 0) return;
        move(Math.sign(total));
        locked = now + 660;
        total = 0;
      }
    },
    { passive: true },
  );
  root.addEventListener('pointerdown', (e) => {
    if (
      e.button ||
      modal.open ||
      !e.isPrimary ||
      e.target.closest('input,a,header,footer,.fn-controls,.fn-tabs')
    )
      return;
    down = { x: e.clientX, y: e.clientY };
  });
  function releaseDrag() {
    if (!down) return;
    const el = down.el;
    if (el) {
      el.style.removeProperty('transition');
      el.style.removeProperty('translate');
    }
    down = null;
  }
  root.addEventListener('pointermove', (e) => {
    if (!down || modal.open || !e.isPrimary || !e.buttons) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - down.y)) return;
    if (!down.el) {
      down.el = scene === 1 ? $('.fn-pages') : $('section:not([inert])');
      down.el.style.transition = 'none';
      root.setPointerCapture(e.pointerId);
    }
    down.el.style.translate = Math.tanh(dx / innerWidth) * innerWidth * 0.32 + 'px 0';
  });
  root.addEventListener('pointercancel', releaseDrag);
  root.addEventListener('lostpointercapture', releaseDrag);
  root.addEventListener('pointerup', (e) => {
    if (!down || !e.isPrimary) return;
    const dx = e.clientX - down.x,
      dy = e.clientY - down.y;
    releaseDrag();
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      blocked = Date.now() + 210;
      move(-Math.sign(dx));
    }
  });
  const reset = () => {
    close();
    spread(0);
    era(0);
    compare(4);
    show(0);
    root.focus({ preventScroll: true });
  };
  draw();
  reset();
  document.fonts.ready.then(draw);
  return {
    reset,
    async prepareExit() {
      close();
      const cover = $('.fn-cover');
      if (scene !== 0) show(0);
      root.classList.remove('docking', 'entering');
      if (!less()) await Promise.allSettled(cover.getAnimations().map((a) => a.finished));
    },
    getHeroPosterRect: () => $('.fn-poster img').getBoundingClientRect(),
    setDockingState: (flag) => root.classList.toggle('docking', flag),
    setEnteringState: (flag) => root.classList.toggle('entering', flag),
  };
}

function buildBauhausTileBackSvg(col, row) {
  const idx = (row * 3 + col * 5 + (row % 2) * 2) % 8;
  const shapes = [
    `<path d="M0,0 A100,100 0 0,1 100,100 L0,100 Z" fill="#DD2E33"/>`,
    `<polygon points="50,6 94,94 6,94" fill="#F0C000"/>`,
    `<rect x="14" y="14" width="72" height="72" fill="#184890"/>`,
    `<rect x="34" y="0" width="32" height="100" fill="#111111"/>`,
    `<circle cx="50" cy="50" r="38" fill="#DD2E33"/>`,
    `<polygon points="0,0 100,0 100,100" fill="#111111"/>`,
    `<path d="M100,0 A100,100 0 0,0 0,100 L100,100 Z" fill="#184890"/>`,
    `<rect x="0" y="34" width="100" height="32" fill="#F0C000"/><circle cx="50" cy="50" r="16" fill="#111111"/>`,
  ];
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><rect width="100" height="100" fill="#F2EDDA"/>${shapes[idx]}</svg>`;
}

/**
 * 运行 32 格包豪斯几何百叶窗翻转停靠转场
 * direction: 'enter'（3D 墙面 → 左上 Hero）| 'exit'（左上 Hero → 3D 墙面）
 */
export function runBauhausTileFlip({
  layerEl,
  fromRect,
  toRect,
  posterUrl,
  direction = 'enter',
  reducedMotion = false,
  onMidReveal = null,
  onComplete = null,
}) {
  if (!layerEl || !fromRect || !toRect || reducedMotion) {
    onMidReveal?.();
    onComplete?.();
    return { cancel: () => {} };
  }

  const COLS = 8;
  const ROWS = 4;
  const SLATS = 12;
  const isEnter = direction === 'enter';

  layerEl.innerHTML = '';
  layerEl.hidden = false;

  // 1. 12 条垂直建筑百叶窗帘
  const curtain = document.createElement('div');
  curtain.className = 'bh-louver-curtain';
  for (let i = 0; i < SLATS; i++) {
    const slat = document.createElement('div');
    slat.className = 'bh-louver-slat';
    const orderIdx = isEnter ? i : SLATS - 1 - i;
    const delayMs = orderIdx * 24;
    slat.style.transform = isEnter ? 'rotateY(0deg)' : 'rotateY(180deg)';
    slat.style.animation = `${isEnter ? 'bhLouverOpen' : 'bhLouverClose'} 460ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms forwards`;
    slat.innerHTML = `<div class="bh-louver-face dark"></div><div class="bh-louver-face paper"></div>`;
    curtain.appendChild(slat);
  }
  layerEl.appendChild(curtain);

  // 2. 8×4（32 格）包豪斯几何翻转海报体
  const stage = document.createElement('div');
  stage.className = 'bh-flip-stage';
  stage.style.width = `${fromRect.width}px`;
  stage.style.height = `${fromRect.height}px`;
  stage.style.transform = `translate3d(${fromRect.left}px, ${fromRect.top}px, 0) scale(1, 1)`;

  const grid = document.createElement('div');
  grid.className = 'bh-flip-grid';

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = document.createElement('div');
      tile.className = 'bh-flip-tile';
      const diagIdx = isEnter ? c + r * 1.15 : COLS - 1 - c + (ROWS - 1 - r) * 1.15;
      const delayMs = Math.round(diagIdx * 28);
      tile.style.animation = `${isEnter ? 'bhTileFlipForward' : 'bhTileFlipReverse'} 620ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms both`;

      const front = document.createElement('div');
      front.className = 'bh-tile-face front';
      front.style.backgroundImage = `url("${posterUrl}")`;
      front.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
      front.style.backgroundPosition = `${(c / (COLS - 1)) * 100}% ${(r / (ROWS - 1)) * 100}%`;

      const back = document.createElement('div');
      back.className = 'bh-tile-face back';
      back.innerHTML = buildBauhausTileBackSvg(c, r);

      tile.append(front, back);
      grid.appendChild(tile);
    }
  }
  stage.appendChild(grid);
  layerEl.appendChild(stage);

  // 强制提交初始 fromRect 布局后再触发 GPU 平滑位移与缩放
  const sx = toRect.width / Math.max(1, fromRect.width);
  const sy = toRect.height / Math.max(1, fromRect.height);
  void stage.offsetWidth;

  let cancelled = false;
  const timers = [];

  requestAnimationFrame(() => {
    if (cancelled) return;
    stage.style.transition = `transform 820ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 820ms cubic-bezier(0.22, 1, 0.36, 1)`;
    stage.style.transform = `translate3d(${toRect.left}px, ${toRect.top}px, 0) scale(${sx}, ${sy})`;
    stage.style.boxShadow = isEnter ? '0 6px 24px rgba(17, 17, 17, 0.14)' : '0 22px 60px rgba(0, 0, 0, 0.55)';
  });

  timers.push(
    window.setTimeout(
      () => {
        if (cancelled) return;
        onMidReveal?.();
        if (isEnter) {
          curtain.style.transition = 'opacity 140ms ease-out';
          curtain.style.opacity = '0';
        }
      },
      isEnter ? 700 : 120,
    ),
  );

  timers.push(
    window.setTimeout(() => {
      if (cancelled) return;
      layerEl.hidden = true;
      layerEl.innerHTML = '';
      onComplete?.();
    }, 980),
  );

  return {
    cancel: () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
      layerEl.hidden = true;
      layerEl.innerHTML = '';
    },
  };
}

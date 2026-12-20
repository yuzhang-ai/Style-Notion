import { icon, link } from './controls.js';
import { referencesPanel } from './references.js';
import { workshop, updateMotion } from './workshop.js';
import { journal, bindJournal, photos } from './journal.js?v=5';
import { camera, pieces, pos } from './atlas.js?v=5';
import { works, chapters } from './collection.js?v=5';
import { art, cover, composition, templates } from './prints.js?v=5';

const num = (n) => String(n).padStart(2, '0');
const arrow = back => icon(back ? 'back' : 'next');

const steps = ['原始内容', '划分网格', '拉开字级', '拼合形状', '分配颜色', '加入运动'];
const instructions = [
  '只留下演出信息和一个圆。标题和时间差不多大，眼睛得逐行读。',
  '让标题和演出信息共用一条左边线。从左到右量一量，竖线把画面分成 55% 的文字区和 45% 的图像区。',
  '把演出名放大加粗，日期退到一旁。把屏幕拿远，最先读到的是什么？',
  '用一张圆唱片跨过两个矩形。直线在圆的两端露出来，唱片显得更完整。',
  '让红和蓝占据两块大面积，黄色只标在唱片上。有限的亮色也能指路。',
  '唱片转了，标题与演出时间却留在原地。余光能捕捉到动静，眼睛也还能安稳地读字。',
];
const poster = (i) => {
  const w = works[i];
  return `<button class="print" data-art="${i}" style="${pos(pieces[i])}" aria-label="${w.title}">${art(w)}
 <span>${num(i + 1)}　${w.title}</span></button>`;
};
const options = (list, key) => list.map((t, i) => `<button data-${key}="${i}">${t}</button>`).join('');
function markup() {
  return `<div class="bh touring" tabindex="-1">
 <header><button data-back>${arrow(true)} 展廊</button>
 <button class="fn-logo" data-go="0" aria-label="审美笔记，回到本期封面"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="gallery/mark.svg#leaf"/></svg><b>审美笔记</b></button>
 <nav><button data-resume>${icon("back")}返回导读</button><button data-wall>自由展墙</button><button data-tool="index">作品索引</button><button data-tool="work">构成工坊</button><button data-tool="notes" aria-label="展签与出处" title="展签与出处">${icon("book")}</button></nav></header>
 ${journal()}
 <main class="atlas" aria-label="包豪斯展墙，拖动平移，滚轮缩放" tabindex="0">
 <div class="sheet">
 <div class="stamp"><div><b>包豪斯</b>　 1919 — 1933 <em>NO. 01　/　当几何开始工作</em></div>
 <h1>bauhaus</h1></div>
 ${cover()}
 <button class="ribbon" data-go="1"><span>1919</span> 魏玛　━━　德绍　━━　柏林　━━　芝加哥</button>
 <button class="zone zone-0" data-zone="0">Digital<span>从屏幕出发</span></button>
 <button class="zone zone-1" data-zone="1">Objekte<span>在手边</span></button>
 <button class="zone zone-2" data-zone="2">Grafik<span>图形与印刷</span></button>
 <button class="zone zone-3" data-zone="3">Film<span>让画面动起来</span></button>
 <button class="work-tag" data-tool="work">构成工坊 ${icon("work")}</button>
 <div class="yellowcorner"></div><div class="bars"></div>
 ${works.map((w, i) => poster(i)).join('')}
 </div>
 </main>
 <div class="maptools"><button class="locator" aria-label="展墙定位图，点击移动视野"><svg viewBox="0 0 3040 2160" aria-hidden="true">${pieces.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#aaa99e"/>`).join('')}<rect fill="none" stroke="#e53222" stroke-width="54"/></svg></button>
 <div><button data-home>回到中心</button><button data-zone="-1">看全貌</button></div></div>
 <div class="guide">拖动画布　·　滚轮缩放　·　点作品看展签</div>
 <div class="lens"><button data-zoom="out" aria-label="缩小">−</button><button data-scale data-home aria-label="重置视野"></button><button data-zoom="in" aria-label="放大">＋</button><button data-pure aria-label="纯看作品">⛶</button></div>
 <div class="fn-frame" hidden></div>
 <aside class="legend" aria-label="作品展签" inert><button data-close aria-label="关闭展签">×</button><div class="fn-content"></div></aside>
 <dialog><button data-close aria-label="关闭">×</button>
 <div class="roll">
 <article class="fn-notes" id="notes">${referencesPanel(photos)}</article>
 <section id="plate">
   <div class="plate-viewport" tabindex="0" aria-label="放大后可以滚动查看细节"><button data-detail aria-label="切换图片大小"><img alt=""></button></div>
   <div class="plate-info"><p></p><button data-detail>放大 ＋</button></div>
 </section>
 <article id="index"><h2>作品索引</h2>${chapters
   .map(
     (t, j) =>
       `<button data-zone="${j}">${t} ${icon("wall")}</button><div class="strip">${works
         .slice(j * 6, j * 6 + 6)
         .map((w, i) => `<button aria-label="${w.title}" data-art="${j * 6 + i}">${art(w)}<span>${w.title}</span></button>`)
         .join('')}</div>`,
   )
   .join('')}</article>
 <section class="fn-lab" id="lab">

 <div class="fn-paper"><div class="fn-compare"><div class="fn-base"></div><div class="fn-after"></div><i></i><input type="range" aria-label="左右拖动对比原稿与改稿" min="0" max="100" value="73"></div>
 <div class="fn-hint"><span>改稿</span>拖动分界线<span>原稿</span></div></div>
 <div class="fn-controls"><small>01 — 05　 /　 COMPOSITION</small><h2>把一场演出<br>排进屏幕</h2><div class="fn-tabs">${options(steps.slice(1), 'step')}</div><p></p><button data-tool="work">带到工坊 ${icon("work")}</button></div>
 </section>
 ${workshop()}
</div></dialog>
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
    all('[data-' + name + ']').forEach((b) =>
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
  let current = -1,
    step = 0,
    template = 0,
    palette = 0,
    grid = false,
    paused = less();
  const titles = templates.map(t => t[1]);
  const stage = $('.atlas'),
    legend = $('.legend'),
    frame = $('.fn-frame');
  const cam = camera(root, less, move, close);
  const reading = bindJournal(root, enterWall);
  let transition;
  function enterWall(fromScroll = false) {
    if (transition || !root.classList.contains('touring') || modal.open || container.hidden) return;
    if (fromScroll) cam.reset(true);
    if (less()) {
      showGuide(false);
      return;
    }
    transition = flipWall(root, () => showGuide(false), () => { transition = null; });
  }
  function showGuide(active) {
    if (modal.open || current >= 0) close();
    togglePure(false);
    root.classList.toggle('touring', active);
    stage.inert = active;
    $('.bj').inert = !active;
    if (active) {
      transition?.cancel();
      reading.focus();
    }
    else {
      root.classList.remove('exploring');
      stage.focus({ preventScroll: true });
    }
  }
  function togglePure(active) {
    root.classList.toggle('pure', active);
    $('[data-pure]').setAttribute('aria-label', active ? '退出纯看' : '纯看作品');
  }
  function move(d) {
    if (current >= 0) view((current + d + works.length) % works.length);
  }
  function selectSources(index) {
    press('source', index);
    all('[data-list]').forEach((el, i) => { el.hidden = i !== index; });
    $('.roll').scrollTop = 0;
  }
  function tool(name) {
    if (name === 'notes') selectSources(0);
    if (current >= 0) close();
    for (const el of all('.roll > *')) el.hidden = el.id !== name;
    modal.dataset.toolName = name;
    if (!modal.open) modal.showModal();
    $('.roll').scrollTop = 0;
    modal.querySelector('[data-close]').focus({ preventScroll: true });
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
  new ResizeObserver(scalePreview).observe(frame);
  function view(i) {
    if (root.classList.contains('touring')) showGuide(false);
    if (modal.open) modal.close();
    togglePure(false);
    const w = works[i];
    const onDial = document.activeElement.classList.contains('fn-dial');
    root.dataset.selected = i;
    current = i;
    frame.hidden = true;
    frame.replaceChildren();
    content.innerHTML = `<article>
      <small>${num(i + 1)} / 24　 ·　 ${w.tag}</small><h2>${w.title}</h2><b>${w.by}</b><p>${w.text}</p><p>${w.tryIt}</p>
      <div class="fn-links">${w.frame ? '<button data-live>现场浏览</button>' : ''}${w.link ? link(w.frame || w.link, '查看原作') : '<button data-tool="work">进入工坊</button>'}
      ${w.frame ? link(w.link, '项目资料') : ''}</div><small>${w.credit}</small>
      <div class="fn-turn"><button data-delta="-1" aria-label="上一件">${arrow(true)}</button>${dial(i)}<button data-delta="1" aria-label="下一件">${arrow()}</button></div></article>`;
    bindDial(i);
    legend.inert = false;
    root.classList.add('reading');
    all('.print').forEach((b) => b.classList.toggle('selected', Number(b.dataset.art) === i));
    cam.focus(i);
    animate(content);
    content.scrollTop = 0;
    $(onDial ? '.fn-dial' : '.legend [data-close]').focus({ preventScroll: true });
  }
  function close() {
    if (modal.open) modal.close();
    frame.replaceChildren();
    frame.hidden = true;
    if (current >= 0) {
      current = -1;
      legend.inert = true;
      root.classList.remove('reading');
      $('.selected')?.classList.remove('selected');
      cam.restore();
      stage.focus({ preventScroll: true });
    }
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
    const ratio = weight.value + ' : ' + (100 - weight.value);
    $('output').value = ratio;
    weight.setAttribute('aria-valuetext', '文字 ' + weight.value + '%，图形 ' + (100 - weight.value) + '%');
    weight.style.setProperty('--ratio', 100 * (+weight.value - +weight.min) / (weight.max - weight.min) + '%');
    $('.fn-output').setAttribute('aria-label', templates[template][0] + '海报，' + (title.value.trim() || templates[template][1]));
    $('.fn-output').innerHTML = make(true);
    $('[data-grid]').setAttribute('aria-pressed', grid);
    updateMotion($('#work'), paused);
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
  weight.oninput = draw;
  title.oninput = () => {
    titles[template] = title.value;
    draw();
  };
  modal.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (current >= 0 && e.target.closest('.atlas')) {
      close();
      return;
    }
    if (!b) return;
    const d = b.dataset;
    if ('back' in d) {
      if (standalone) location.href = './';
      else onBackToGallery?.();
    } else if ('close' in d) close();
    else if ('source' in d) selectSources(+d.source);
    else if ('go' in d || 'resume' in d) {
      showGuide(true);
      if ('city' in d) $('.bj-dates [data-year="' + d.city + '"]').click();
      if ('go' in d) reading.go(d.go);
    } else if ('wall' in d) enterWall();
    else if ('detail' in d) {
      const pane = $('.plate-viewport');
      const image = $('#plate img');
      const bounds = image.getBoundingClientRect();
      const point = e.target === image && e.detail;
      const x = point ? (e.clientX - bounds.left) / bounds.width : .5;
      const y = point ? (e.clientY - bounds.top) / bounds.height : .5;
      const zoom = pane.classList.toggle('magnified');
      $('.plate-info button').textContent = zoom ? '缩小 −' : '放大 ＋';
      pane.scrollLeft = image.clientWidth * x - pane.clientWidth / 2;
      pane.scrollTop = image.clientHeight * y - pane.clientHeight / 2;
      pane.focus({preventScroll:true});
    } else if ('enlarge' in d) {
      $('.plate-viewport').classList.remove('magnified');
      $('.plate-info button').textContent = '放大 ＋';
      const img = b.querySelector('img');
      $('#plate img').src = img.src;
      $('#plate img').alt = img.alt;
      $('#plate p').textContent = b.nextElementSibling.textContent;
      tool('plate');
    } else if ('tool' in d) tool(d.tool);
    else if ('art' in d) view(+d.art);
    else if ('delta' in d) move(+d.delta);
    else if ('step' in d) compare(+d.step);
    else if ('zone' in d) {
      close();
      showGuide(false);
      cam.fly(+d.zone);
    } else if ('home' in d) {
      close();
      cam.reset();
    } else if ('zoom' in d) cam.zoom(d.zoom === 'in' ? 1.35 : 1 / 1.35);
    else if ('pure' in d) togglePure(!root.classList.contains('pure'));
    else if ('live' in d) {
      if (!frame.hidden) {
        view(current);
        return;
      }
      const w = works[current];
      frame.hidden = false;
      frame.innerHTML = `<iframe title="${w.title}" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" src="${w.frame}"></iframe>`;
      b.textContent = '返回展图';
      scalePreview();
      $('.fn-links + small').textContent = '外部网站 · 如果未显示，请点「查看原作」';
    } else if ('template' in d) {
      template = +d.template;
      title.value = titles[template];
      draw();
      animate($('.fn-output'));
    } else if ('palette' in d) {
      palette = +d.palette;
      draw();
    } else if ('motion' in d) {
      paused = !paused;
      updateMotion($('#work'), paused);
    } else if ('grid' in d) {
      grid = !grid;
      draw();
    } else if ('png' in d || 'svg' in d || 'code' in d) publish(Object.keys(d)[0]);
  };
  const visible = () => !container.hidden && container.style.pointerEvents !== 'none';
  window.addEventListener(
    'keydown',
    (e) => {
      if (!visible() || transition) return;
      if (e.key === 'Escape') {
        if (modal.open || current >= 0 || root.classList.contains('pure')) {
          e.preventDefault();
          e.stopImmediatePropagation();
          close();
          togglePure(false);
        }
        return;
      }
      if (root.classList.contains('touring') || modal.open || e.ctrlKey || e.altKey || e.metaKey) return;
      if (current >= 0) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          move(e.key === 'ArrowRight' ? 1 : -1);
        }
        if (e.target.closest('.fn-dial') && ['Home', 'End', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault();
          if (e.key === 'Home' || e.key === 'End') view(e.key === 'Home' ? 0 : 23);
          else move(e.key === 'ArrowDown' ? -1 : 1);
        }
        return;
      }
      if (e.code === 'Space' && !e.target.closest('button,a')) {
        e.preventDefault();
        togglePure(true);
      }
      const motions = { ArrowRight: [160, 0], ArrowLeft: [-160, 0], ArrowUp: [0, -160], ArrowDown: [0, 160] };
      if (motions[e.key]) {
        e.preventDefault();
        cam.pan(...motions[e.key]);
      }
      if (e.key === '+' || e.key === '=') cam.zoom(1.3);
      if (e.key === '-') cam.zoom(0.77);
      if (e.key === 'Home') cam.reset();
    },
    true,
  );
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && !e.target.closest('button')) togglePure(false);
  });
  window.addEventListener('blur', () => togglePure(false));
  stage.addEventListener('focusin', (e) => {
    const target = e.target.closest('.print');
    if (!target || !target.matches(':focus-visible') || current >= 0) return;
    stage.scrollTop = stage.scrollLeft = 0;
    const r = target.getBoundingClientRect(),
      bounds = stage.getBoundingClientRect();
    cam.pan(
      r.x + r.width / 2 - (bounds.x + bounds.width / 2),
      r.y + r.height / 2 - (bounds.y + bounds.height / 2),
    );
  });
  const reset = () => {
    close();
    cam.resize();
    cam.reset(true);
    togglePure(false);
    showGuide(true);
    reading.go(0, true);
  };
  draw();
  compare(step);
  document.fonts.ready.then(draw);
  if (standalone) reset();
  return {
    reset,
    async prepareExit() {
      close();
      togglePure(false);
      root.classList.remove('docking', 'entering');
      showGuide(true);
      reading.go(0, true);
      cam.reset(true);
    },
    getHeroPosterRect: () => $('.bj-print svg').getBoundingClientRect(),
    setDockingState: (flag) => root.classList.toggle('docking', flag),
    setEnteringState: (flag) => root.classList.toggle('entering', flag),
  };
}

// Cover the page before changing scenes so no half-loaded atlas peeks through.
function flipWall(root, reveal, done) {
  const layer = document.createElement('div');
  layer.className = 'bh-wall-flip';
  layer.setAttribute('aria-hidden', 'true');
  const columns = root.clientWidth <= 760 ? 4 : 8;
  const rows = 32 / columns;
  layer.style.gridTemplateColumns = 'repeat(' + columns + ',1fr)';
  layer.style.gridTemplateRows = 'repeat(' + rows + ',1fr)';
  root.append(layer);
  const tiles = Array.from({length:32}, (_,i) => {
    const col = i % columns, row = Math.floor(i / columns);
    const tile = document.createElement('div');
    tile.innerHTML = buildBauhausTileBackSvg(col,row);
    layer.append(tile);
    return { tile, delay:(col + row) * 13 };
  });
  let stopped = false;
  let animations = [];
  const sweep = async (from, to) => {
    animations = tiles.map(({tile, delay}) => tile.animate(
      [from, to].map(angle => ({transform:`perspective(900px) rotateY(${angle}deg)`})),
      {duration:220, delay, easing:'ease-in-out', fill:'both'}
    ));
    await Promise.allSettled(animations.map(animation => animation.finished));
  };
  const cancel = () => {
    if (stopped) return;
    stopped = true;
    animations.forEach(animation => animation.cancel());
    layer.remove();
    done();
  };
  // The second sweep cannot start until the atlas is visible under the tiles.
  sweep(-90, 0).then(() => {
    if (stopped) return;
    reveal();
    return sweep(0, 90);
  }).finally(cancel);
  return {cancel};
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

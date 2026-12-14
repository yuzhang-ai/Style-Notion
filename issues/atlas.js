// All coordinates are in print units. A single camera moves across the entire sheet.
export const pieces = [
  [1190, 150, 470, 470],
  [740, 255, 395, 395],
  [80, 90, 460, 345],
  [1710, 320, 290, 290],
  [80, 474, 274, 274],
  [403, 480, 294, 184],
  [1050, 1395, 460, 339],
  [1755, 1790, 296, 296],
  [1555, 1370, 372, 372],
  [1116, 1798, 320, 288],
  [1980, 1380, 560, 415],
  [2600, 1400, 377, 377],
  [436, 762, 492, 637],
  [85, 850, 296, 296],
  [524, 1465, 380, 460],
  [130, 1530, 295, 417],
  [94, 1175, 245, 320],
  [1485, 1832, 204, 204],
  [2090, 505, 335, 335],
  [2510, 109, 428, 428],
  [2490, 625, 372, 372],
  [1492, 1030, 464, 261],
  [2110, 189, 290, 290],
  [2065, 894, 408, 408],
];
export const zones = [
  [1010, 380, 2060, 760],
  [2040, 1720, 2080, 860],
  [495, 1400, 1030, 1430],
  [2510, 700, 1060, 1400],
];
export const pos = ([x, y, w, h]) => 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px';
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
export function camera(root, less, move, close) {
  const stage = root.querySelector('.atlas'),
    sheet = stage.querySelector('.sheet');
  const readout = root.querySelector('[data-scale]'),
    map = root.querySelector('.locator'),
    box = map.querySelector('rect:last-child');
  const pointers = new Map();
  const started = () => root.classList.add('exploring');
  root.addEventListener('pointerdown', started);
  root.addEventListener('wheel', started, { passive: true });
  root.addEventListener('keydown', started);
  let width,
    height,
    min,
    home,
    scale,
    pose,
    goal,
    frame,
    prev,
    origin,
    dragged = false,
    suppress = false,
    returnTo = null,
    finish;
  const center = { x: 1490, y: 1016 };
  function draw() {
    const { x, y, k } = pose;
    sheet.style.transform =
      'translate3d(' + (width / 2 - x * k) + 'px,' + (height / 2 - y * k) + 'px,0) scale(' + k + ')';
    readout.textContent = Math.round((100 * k) / scale) + '%';
    const left = Math.max(27, x - width / (2 * k)),
      top = Math.max(27, y - height / (2 * k));
    box.setAttribute('x', left);
    box.setAttribute('y', top);
    box.setAttribute('width', Math.min(3013, x + width / (2 * k)) - left);
    box.setAttribute('height', Math.min(2133, y + height / (2 * k)) - top);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (finish) {
      finish();
      finish = null;
    }
  }
  function bounded(x, y, k) {
    const dx = Math.min(1520, (width * 0.32) / k),
      dy = Math.min(1080, (height * 0.32) / k);
    return { x: clamp(x, dx, 3040 - dx), y: clamp(y, dy, 2160 - dy), k };
  }
  function travel(to, ms = 660) {
    stop();
    goal = to;
    if (less() || !ms) {
      pose = to;
      draw();
      return Promise.resolve();
    }
    const start = performance.now(),
      a = pose;
    const dist = Math.hypot(a.x - to.x, a.y - to.y) * a.k;
    // Ease out slightly farther for distant moves so the intervening prints remain legible.
    const dip = ms > 500 ? Math.min(0.42, (dist / Math.max(width, height)) * 0.16) : 0;
    return new Promise((resolve) => {
      finish = resolve;
      const tick = (now) => {
        const t = clamp((now - start) / ms, 0, 1),
          r = ms <= 250 ? 1 - (1 - t) ** 3 : t * t * (3 - 2 * t);
        pose = {
          x: a.x + (to.x - a.x) * r,
          y: a.y + (to.y - a.y) * r,
          k: (a.k + (to.k - a.k) * r) * (1 - dip * Math.sin(Math.PI * r)),
        };
        draw();
        if (t < 1) frame = requestAnimationFrame(tick);
        else {
          frame = 0;
          finish = null;
          resolve();
        }
      };
      frame = requestAnimationFrame(tick);
    });
  }
  function reset(instant = false) {
    returnTo = null;
    return travel(home, instant ? 0 : 580);
  }
  function resize() {
    if (!stage.clientWidth || !stage.clientHeight) return;
    const old = scale;
    width = stage.clientWidth;
    height = stage.clientHeight;
    min = Math.min(width / 3130, height / 2250);
    scale =
      width < 720
        ? Math.min(width / 1180, Math.max(width / 1470, height / 2380))
        : Math.min(width / 1870, height / 810);
    home = { ...center, y: width < 720 ? 1125 : center.y, k: scale };
    if (!pose) reset(true);
    else if (returnTo) focus(+root.dataset.selected);
    else travel(bounded(pose.x, pose.y, clamp((pose.k / old) * scale, min, 3.6)), 0);
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  function zoom(factor, px = width / 2, py = height / 2, ref = goal, ms = 220) {
    const k = clamp(ref.k * factor, min, 3.6);
    travel(
      bounded(
        ref.x + (px - width / 2) * (1 / ref.k - 1 / k),
        ref.y + (py - height / 2) * (1 / ref.k - 1 / k),
        k,
      ),
      ms,
    );
  }
  function fly(i) {
    if (i < 0) return travel({ x: 1520, y: 1080, k: min });
    const [x, y, w, h] = zones[i];
    return travel({ x, y, k: Math.min(width / w, height / h) });
  }
  function focus(i) {
    if (!returnTo) returnTo = pose;
    const [x, y, w, h] = pieces[i],
      panel = root.querySelector('.legend'),
      mobile = innerWidth <= 760;
    const dw = mobile ? 0 : panel.offsetWidth,
      dh = mobile ? panel.offsetHeight : 0;
    const k = Math.min(((width - dw) * 0.86) / w, ((height - dh) * 0.88) / h, 3.6);
    return travel({ x: x + w / 2 + dw / (2 * k), y: y + h / 2 + dh / (2 * k), k });
  }
  function restore() {
    if (!returnTo) return;
    const to = returnTo;
    returnTo = null;
    return travel(to);
  }
  function pan(dx, dy) {
    travel(bounded(goal.x + dx / goal.k, goal.y + dy / goal.k, goal.k), 180);
  }
  stage.addEventListener(
    'wheel',
    (e) => {
      if (returnTo || e.target.closest('iframe')) return;
      e.preventDefault();
      const rect = stage.getBoundingClientRect();
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) pan(e.deltaX || e.deltaY, 0);
      else
        zoom(
          Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 18 : 1), -180, 180) * (e.ctrlKey ? 0.009 : 0.002)),
          e.clientX - rect.x,
          e.clientY - rect.y,
          goal,
          125,
        );
    },
    { passive: false },
  );
  function point() {
    const [a, b] = pointers.values(),
      r = stage.getBoundingClientRect();
    return b
      ? {
          x: (a.x + b.x) / 2 - r.x,
          y: (a.y + b.y) / 2 - r.y,
          d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        }
      : { x: a.x - r.x, y: a.y - r.y, d: 0 };
  }
  let swipe;
  stage.onpointerdown = (e) => {
    if (returnTo) {
      suppress = false;
      if (e.pointerType === 'touch')
        swipe = e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
      return;
    }
    if (e.button !== 0 || pointers.size >= 2) return;
    stop();
    goal = pose;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragged = false;
      suppress = false;
    } else dragged = true;
    origin = prev = point();
  };
  stage.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = point();
    if (!dragged && Math.hypot(p.x - origin.x, p.y - origin.y) < 5) return;
    dragged = true;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('moving');
    if (p.d && prev.d) zoom(p.d / prev.d, prev.x, prev.y, pose, 0);
    pose = goal = bounded(pose.x + (prev.x - p.x) / pose.k, pose.y + (prev.y - p.y) / pose.k, pose.k);
    prev = p;
    draw();
  };
  function up(e) {
    if (swipe?.id === e.pointerId) {
      const dx = e.clientX - swipe.x,
        dy = e.clientY - swipe.y;
      swipe = null;
      if (e.type === 'pointerup' && Math.abs(dx) > Math.max(38, Math.abs(dy) * 1.5)) {
        suppress = true;
        move(dx < 0 ? 1 : -1);
      } else if (e.type === 'pointerup' && Math.hypot(dx, dy) < 8) {
        // A swipe can suppress the following synthetic click on touch screens.
        suppress = true;
        close();
      }
      return;
    }
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) {
      prev = point();
      return;
    }
    suppress = dragged;
    stage.classList.remove('moving');
  }
  stage.onpointerup = stage.onpointercancel = up;
  stage.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        suppress = false;
      }
    },
    true,
  );
  map.onclick = (e) => {
    if (e.detail === 0) {
      fly(-1);
      return;
    }
    const r = map.getBoundingClientRect();
    travel(
      bounded(
        ((e.clientX - r.left) * 3040) / r.width,
        ((e.clientY - r.top) * 2160) / r.height,
        Math.max(scale, pose.k),
      ),
    );
  };
  return { focus, restore, reset, fly, zoom, pan, resize };
}

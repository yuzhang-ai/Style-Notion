import { stations, cameraFormat } from './collection.js';
import { createGuide } from './guide.js?v=3';

const SESSION_STATE_KEY = 'style-notion-wings-1';
const params = new URLSearchParams(location.search);
const destination = stations.find(s => s.code === params.get('station')?.toUpperCase());
const openingIssue = params.get('issue') === '01';

function startingPosition() {
  if (openingIssue) return stations.find(s => s.id === 'issue-01').index;
  if (destination) return destination.index;
  try {
    const t = JSON.parse(sessionStorage.getItem(SESSION_STATE_KEY))?.currentT;
    if (Number.isFinite(t)) return Math.max(0, Math.min(stations.length - 1, t));
  } catch {}
  return 0;
}

let initialT = startingPosition();
const still = document.querySelector('.gallery-still');
const image = still.querySelector('img');
const light = document.getElementById('lightMode');
let live, pending, frameT = initialT;

function preview(t) {
  if (!still.isConnected || still.classList.contains('ready')) return;
  frameT = t;
  const code = stations[Math.round(t)].code;
  const format = cameraFormat(still.clientWidth, still.clientHeight);
  const sky = light.getAttribute('aria-pressed') === 'true' ? 'day' : 'night';
  const url = 'assets/arrivals/' + format + '-' + sky + '-' + code + '.webp?v=2';
  if (image.getAttribute('src') !== url) image.src = url;
}

// Navigation and the light switch work before WebGL starts. Retain only the
// latest request if someone chooses a different station during initialization.
function select(t, action) {
  initialT = t;
  pending = action;
  delete document.getElementById('canvasWrap').pendingTap;
  guide.update(t, false);
}
const guide = createGuide({
  onPosition: preview,
  step: dir => live ? live.step(dir) : select(Math.max(0, Math.min(stations.length - 1, Math.round(initialT) + dir))),
  jump: index => live ? live.jump(index) : select(index),
  halt: () => {
    delete document.getElementById('canvasWrap').pendingTap;
    if (live) live.halt();
    else pending = null;
  },
  look: () => live ? live.look() : select(initialT, () => live.look()),
  cross: after => live ? live.cross(after) : select(after, () => live.cross(after))
});

function connectGuide(controls) {
  live = controls;
  pending?.();
  pending = null;
}

const refresh = () => preview(frameT);
function endPreview() {
  light.removeEventListener('click', refresh);
  window.removeEventListener('resize', refresh);
  image.onload = image.onerror = null;
  still.classList.add('ready');
  setTimeout(() => { still.remove(); image.removeAttribute('src'); }, 280);
}

function showFallback() {
  if (guide.isOpen()) document.getElementById('routeSheet').close();
  document.documentElement.classList.add('is-fallback');
  document.getElementById('galleryStage').hidden = true;
  document.getElementById('fallbackView').hidden = false;
}

const firstPaint = new Promise(resolve => {
  if (params.get('fallback') === '1') return resolve();
  image.onload = () => {
    image.hidden = false;
    still.querySelector('span').hidden = true;
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  };
  image.onerror = () => {
    image.hidden = true;
    still.querySelector('span').hidden = false;
    resolve();
  };
  light.addEventListener('click', refresh);
  window.addEventListener('resize', refresh);
  guide.update(initialT, false);
  // Never make the real scene depend on an optional preview.
  setTimeout(resolve, 260);
});

if (params.get('fallback') === '1') {
  showFallback();
} else {
  // Do not compete with the first image for bandwidth. The menu remains usable
  // during download, including on a slow link or a cold visit to a deep link.
  firstPaint.then(() => {
    document.head.append(document.getElementById('roomAssets').content);
    return import('../tunnel.js?v=16');
  }).then(({initGallery}) => initGallery({
    guide, connectGuide, destination, initialT, endPreview, showFallback, SESSION_STATE_KEY
  })).catch(error => {
    console.error('Cannot start the gallery', error);
    showFallback();
  });
}

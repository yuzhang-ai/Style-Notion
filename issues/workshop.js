import { icon } from './controls.js';
import { templates, palettes } from './prints.js?v=5';

const swatches = ['原色', '陶土', '荧光', '黑白'];
const marks = [
  '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3" fill="var(--paper)"/>',
  '<path d="M2 9h16v4a8 8 0 0 1-16 0zM5 2h2v5H5zm5 0h2v5h-2z"/><path d="M17 10q10 0 1 7" fill="none" stroke="currentColor" stroke-width="2"/>',
  '<path d="m2 14 6-2 7-8 3 3 4-1v11H2zm0 5h20v2H2z"/>',
  '<path d="M2 8h3v8H2zm6-5h3v18H8zm6 2h3v14h-3zm6 5h2v5h-2z"/>',
  '<path d="M12 1v22M1 12h22M4 4l16 16M4 20 20 4" fill="none" stroke="currentColor" stroke-width="3"/>',
];

export function workshop() {
  return `<section class="fn-work" id="work" aria-labelledby="work-title">
    <div class="work-mast"><h2 id="work-title">构成工坊</h2><small>GESTALTUNG　/　01</small></div>
    <div class="work-modes" role="group" aria-label="海报模板">
      ${templates.map(([name],i)=>`<button data-template="${i}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${marks[i]}</svg>${name}</button>`).join('')}
    </div>
    <div class="work-body">
      <div class="work-canvas">
        <div class="fn-output" role="img" aria-label="海报预览"></div>
        <div class="work-toolbar">
          <small>16∶9　1200 × 675</small>
          <button data-grid aria-pressed="false">${icon('grid')}网格</button>
          <button data-motion></button>
        </div>
      </div>
      <div class="work-edit">
        <label class="work-title">海报标题<input type="text" maxlength="16" value="Frequenz" autocomplete="off"></label>
        <label class="work-ratio"><span>图文比例<output>55 : 45</output></span>
          <input type="range" aria-label="文字区宽度" min="38" max="65" value="55">
        </label>
        <div class="work-color" role="group" aria-label="配色">
          <div>配色</div>
          <div class="work-swatches">${palettes.map((p,i) =>
            `<button data-palette="${i}"><span>${p.slice(0,3).map(c => `<i style="background:${c}"></i>`).join('')}</span>${swatches[i]}${icon('check')}</button>`).join('')}
          </div>
        </div>
        <div class="work-save">
          <button data-png>${icon('download')}导出 PNG</button>
          <button data-svg>${icon('download')}SVG</button>
          <button data-code>${icon('copy')}复制代码</button>
        </div>
        <span role="status"></span>
      </div>
    </div>
  </section>`;
}

export function updateMotion(work, paused) {
  work.classList.toggle('paused', paused);
  const button = work.querySelector('[data-motion]');
  button.innerHTML = paused ? icon('play') + '播放' : icon('pause') + '暂停';
  button.setAttribute('aria-label', paused ? '播放海报动效' : '暂停海报动效');
}

import { stations, sections, passages, hallIds } from './collection.js';
import { drawStudy } from './prints.js';
import { ISSUES } from '../gallery-data.js?v=4';

export function createGuide({jump, look, step, cross, halt, onPosition}) {
  const id = key => document.getElementById(key);
  const sheet = id('routeSheet'), nav = id('wayfinding'), opener = id('routeOpen');
  const prev = id('prevWork'), next = id('nextWork');
  const hallList = id('hallList'), works = id('routeList'), gate = id('passage');
  const thumbnails = new Map();
  let current = stations[0], last = '', running = false;

  // Visiting a distant tab must not allocate that hall's full-size wall prints.
  function thumbnail(station) {
    if (thumbnails.has(station)) return thumbnails.get(station);
    const source = ISSUES.find(s => s.id === station.id)?.posterPreview;
    let image;
    if (typeof source === 'string') {
      image = new Image();
      image.alt = '';
      image.src = source;
    } else {
      image = document.createElement('canvas');
      image.width = 144;
      image.height = 108;
      drawStudy(image, station.code);
    }
    image.className = 'route-print';
    image.setAttribute('aria-hidden', 'true');
    thumbnails.set(station, image);
    return image;
  }

  function button(code, name, action) {
    const el = document.createElement('button');
    const number = document.createElement('span');
    el.type = 'button';
    el.setAttribute('aria-label', code + ' ' + name);
    number.className = 'route-code';
    number.textContent = code;
    el.append(number, name);
    el.onclick = action;
    return el;
  }

  function leave(action) {
    sheet.close();
    action();
  }

  function select(hall) {
    const tab = hallList.children[hall];
    for (const el of hallList.children) {
      el.setAttribute('aria-selected', String(el === tab));
      el.tabIndex = el === tab ? 0 : -1;
    }
    id('hallWorks').setAttribute('aria-labelledby', tab.id);

    const rows = [];
    for (const s of stations) {
      if (s.hall !== hall) continue;
      const here = s === current;
      const entry = button(s.code, s.theme, () => leave(here ? look : () => jump(s.index)));
      entry.prepend(thumbnail(s));
      if (here) {
        entry.setAttribute('aria-current', 'location');
        entry.setAttribute('aria-label', '近看 ' + s.code + ' ' + s.theme);
        const near = document.createElement('span');
        near.className = 'route-action';
        near.textContent = '近看';
        entry.append(near);
      } else {
        entry.insertAdjacentHTML('beforeend', '<svg class="glyph route-arrow" aria-hidden="true"><use href="gallery/icons.svg#ArrowRight"/></svg>');
      }
      rows.push(entry);
    }
    works.replaceChildren(...rows);
    works.scrollTop = 0;
    const selected = works.querySelector('[aria-current]');
    if (selected && selected.offsetTop + selected.offsetHeight > works.clientHeight) {
      const visible = Math.floor(works.clientHeight / selected.offsetHeight);
      works.scrollTop = selected.offsetTop - Math.floor(visible / 2) * selected.offsetHeight;
    }

    // The final hall shares the passage from I to J. Always name both ends.
    const passage = passages[hall] || passages.at(-1);
    const from = sections[stations[passage.after].hall][0];
    id('passageFrom').textContent = from;
    id('passageTo').textContent = passage.title;
    gate.setAttribute('aria-label', '从' + from + '穿行至' + passage.title);
    gate.onclick = () => leave(() => cross(passage.after));
  }

  sections.forEach(([title], i) => {
    const tab = button(hallIds[i], title, () => select(i));
    tab.id = 'hall-' + hallIds[i];
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'hallWorks');
    tab.insertAdjacentHTML('beforeend', '<svg class="glyph" aria-hidden="true"><use href="gallery/icons.svg#ChevronRight"/></svg>');
    hallList.append(tab);
  });

  hallList.onkeydown = e => {
    const count = sections.length;
    const index = [...hallList.children].indexOf(e.target);
    const shortcuts = {ArrowUp:(index+count-1)%count, ArrowDown:(index+1)%count, Home:0, End:count-1};
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      (works.querySelector('[aria-current]') || works.firstElementChild).focus();
    } else if (Object.hasOwn(shortcuts, e.key)) {
      e.preventDefault();
      const hall = shortcuts[e.key];
      select(hall);
      hallList.children[hall].focus();
    }
  };

  id('hallWorks').onkeydown = e => {
    const rows = [...works.children, gate];
    const index = rows.indexOf(e.target);
    const targets = {
      ArrowLeft:hallList.querySelector('[aria-selected=true]'),
      ArrowUp:rows[Math.max(0, index-1)], ArrowDown:rows[Math.min(rows.length-1, index+1)],
      Home:rows[0], End:rows.at(-1)
    };
    if (!Object.hasOwn(targets, e.key)) return;
    e.preventDefault();
    targets[e.key].focus();
  };

  opener.onclick = () => {
    halt();
    if (running) return;
    sheet.showModal();
    opener.setAttribute('aria-expanded', 'true');
    select(current.hall);
    const entry = hallList.children[current.hall];
    hallList.scrollTop = entry.offsetTop - (hallList.clientHeight - entry.offsetHeight) / 2;
  };
  id('routeClose').onclick = () => sheet.close();
  sheet.onclose = () => opener.setAttribute('aria-expanded', 'false');
  sheet.addEventListener('click', e => {
    if (e.target !== sheet) return;
    const b = sheet.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) sheet.close();
  });
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  nav.hidden = false;

  return {
    isOpen:()=>sheet.open,
    update(t,demo) {
      const s=stations[Math.round(t)];
      const passage=passages.find(p=>t>p.after+.09 && t<p.after+.93);
      const state=[s.code,passage?.title,demo,t===0,t===stations.length-1].join('/');
      if(state===last)return;
      last=state;
      current=s;
      onPosition(t);
      running=demo;
      prev.disabled=t===0;
      next.disabled=t===stations.length-1;
      nav.classList.toggle('playing',demo);
      opener.setAttribute('aria-label',demo?'暂停穿行':'展廊导览');
      id('routeHall').textContent=demo?'暂停':passage?'前往':s.code;
      id('routeWork').textContent=passage?passage.title:s.theme;
      id('issueA11yBtn').setAttribute('aria-label','查看展台 '+s.code+' '+s.theme);
    }
  };
}

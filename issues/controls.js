const paths = {
  down: 'M12 3v18m-7-7 7 7 7-7',
  up: 'M12 21V3M5 10l7-7 7 7',
  next: 'M3 12h18m-7-7 7 7-7 7',
  back: 'M21 12H3m7-7-7 7 7 7',
  outside: 'M14 3h7v7m0-7L10 14m0-10H4v16h16v-6',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  wall: 'M3 3h7v10H3zM14 3h7v5h-7zM3 17h7v4H3zM14 12h7v9h-7z',
  layers: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  work: 'm4 15 12-12 5 5L9 20l-6 1zM13 6l5 5m-14 4 5 5',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  grid: 'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18m-18 6h18',
  download: 'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',
  play: 'M6 3v18l14-9z',
  pause: 'M8 4v16M16 4v16',
  book: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  check: 'm3 12 6 6L21 5',
  contrast: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20v20',
};
export const icon = name =>
  `<svg class="bh-icon i-${name}" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
export const link = (url, title) =>
  `<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${title}，在新标签页打开">${title}${icon('outside')}</a>`;

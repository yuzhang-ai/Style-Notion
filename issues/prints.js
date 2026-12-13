const R = '#e53222',
  B = '#154cb4',
  Y = '#ffbf0b',
  K = '#161616',
  P = '#f5f1e6';
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const circle = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const rect = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const type = (x, y, s, t, c = K) =>
  `<text x="${x}" y="${y}" style="font:700 ${s}px Jost, sans-serif;letter-spacing:-.055em" fill="${c}">${t}</text>`;
const turn = (body, angle = 0, center = '300 300') => `<g transform="rotate(${angle} ${center})">${body}</g>`;
const spin = (body) => `<g class="fn-spin">${body}</g>`;
export const disc = (c = K) =>
  circle(300, 300, 280, c) +
  repeat(
    20,
    (i) =>
      `<circle cx="300" cy="300" r="${122 + i * 7.7}" fill="none" stroke="${P}" opacity=".35" stroke-width="1"/>`,
  ) +
  circle(300, 300, 111, R) +
  turn(rect(294, 192, 12, 108, Y), 50) +
  circle(300, 300, 14, P);
const path = (d, c) => `<path fill="${c}" d="${d}"/>`;
const shoe = () =>
  turn(
    `<path d="M50 333Q62 306 140 300L331 198Q358 185 370 225Q439 281 493 201Q519 183 532 229L561 362Q562 404 507 410H142Q32 408 50 333Z" fill="#faf8ee" stroke="#111" stroke-width="5"/>` +
      path('M50 340Q220 389 315 325T553 279L565 363Q411 310 269 377Q91 405 50 340', K) +
      path('M380 314Q444 201 529 212L551 305Z', R) +
      path('M125 310L308 212L342 264L219 354Z', Y) +
      rect(399, 357, 140, 44, B) +
      circle(466, 380, 15, P) +
      repeat(6, (i) =>
        turn(rect(193 + i * 27, 266 - i * 13, 9, 46, K), -33, 193 + i * 27 + ' ' + (266 - i * 13)),
      ),
    -21,
  );
function diagram(name) {
  switch (name) {
    case 'shoe':
      return (
        rect(0, 0, 600, 600, '#fcfaf6') +
        repeat(7, (i) => rect(0, 73 + 74 * i, 600, 2, Y)) +
        repeat(7, (i) => rect(100 * i, 74, 2, 444, Y)) +
        circle(38, 35, 16, R) +
        rect(60, 19, 32, 32, B) +
        type(122, 45, 24, 'NIKE × BAUHAUS') +
        rect(0, 150, 300, 292, '#fcfaf6') +
        [278, 252, 216, 144, 178].map((w, i) => rect(287 - w, 182 + i * 47, w, 30, Y)).join('') +
        '<g transform="translate(282 138) scale(.53)">' +
        shoe() +
        '</g>' +
        rect(0, 444, 300, 156, Y) +
        path('M300 444H460L300 600Z', B) +
        type(28, 542, 49, '270 REACT') +
        type(468, 568, 32, '01 →')
      );
    case 'watch':
      return (
        rect(0, 0, 600, 600, '#d3d0c5') +
        rect(198, 0, 204, 600, K) +
        rect(538, 277, 25, 46, K) +
        circle(300, 300, 248, P) +
        circle(300, 300, 237, K) +
        repeat(60, (i) => turn(rect(298, 80, 4, i % 5 ? 7 : 25, P), i * 6)) +
        turn(rect(289, 163, 22, 145, Y), -57) +
        turn(rect(292, 111, 16, 198, B), 69) +
        spin(rect(297, 82, 6, 277, R)) +
        circle(300, 300, 11, P)
      );
    case 'music':
      return (
        rect(0, 0, 600, 600, '#fff') +
        repeat(81, (i) =>
          rect(
            (i % 9) * 67,
            Math.floor(i / 9) * 67,
            65,
            65,
            i % 9 === [7, 8, 6, 4, 5, 3, 2, 1, 0][Math.floor(i / 9)] ? [R, Y, B, '#0b9'][i % 4] : '#eeeee9',
          ),
        ) +
        '<g class="fn-scan">' +
        rect(0, 0, 6, 600, K) +
        '</g>'
      );
    case 'chair':
      return (
        rect(0, 0, 600, 600, R) +
        `<g stroke="${P}" fill="none" stroke-width="10" stroke-linejoin="round"><path d="M72 235L262 165L529 201V437L341 517L72 468V235L341 274L529 201M341 274V517M196 371L190 89L450 122L466 414L196 371L72 427M457 301L341 363L74 318L190 268Z"/></g>` +
        path('M186 92L455 125L460 231L189 195ZM80 314L191 267L457 303L340 361Z', K)
      );
    case 'hair':
      return (
        rect(0, 0, 600, 600, '#e6b583') +
        circle(129, 228, 196, K) +
        circle(489, 416, 192, K) +
        repeat(6, (i) => turn(rect(99 + 48 * i, 0, 19, 600, [Y, P, R][i % 3]), 30))
      );
    case 'dots':
      return (
        rect(0, 0, 600, 600, '#fff') +
        repeat(
          29,
          (i) =>
            `<g class="fn-bounce" style="animation-delay:-${i * 0.39}s">${circle((i * 139) % 589, 100 + ((i * 73) % 390), i === 4 ? 90 : 10 + ((i * 31) % 32), [K, R, B, Y][i % 4])}</g>`,
        )
      );
    case 'beat':
      return (
        rect(0, 0, 600, 600, K) +
        repeat(
          7,
          (i) =>
            `<g class="fn-beat" style="animation-delay:-${i * 0.18}s">${rect(i * 88, 0, 78, 600, [B, Y, R][i % 3])}${circle(i * 88 + 39, 150 + (i % 4) * 92, 31, K)}</g>`,
        )
      );
    case 'type':
      return (
        rect(0, 0, 600, 600, '#d6dd6e') +
        type(26, 200, 165, 'bau') +
        type(24, 348, 165, 'haus') +
        type(26, 496, 165, 'archiv')
      );
    case 'radio':
      return rect(0, 0, 600, 600, B) + spin(disc()) + type(16, 566, 118, 'freq.', P);
  }
}
export const svg = (content, box = '0 0 600 600') =>
  `<svg viewBox="${box}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${content}</svg>`;
export const art = (w) =>
  w.image
    ? `<img src="${w.image}" alt="${w.title}" decoding="async" draggable="false">`
    : svg(diagram(w.diagram));
// 封面是一组连续的可点击版块，照片在左下方沿圆弧展开。
export function cover() {
  const rays = repeat(36, (i) => turn(rect(296, 56, 8, 130, P), 10 * i));
  return `<div class="fn-mural">
  <button data-art="18" aria-label="看动态构成" class="fn-disc">${svg(circle(300, 300, 300, R) + spin(rays + circle(300, 300, 77, K) + circle(300, 300, 19, Y)))}</button>
  <button data-art="1" aria-label="看圆弧的排列" class="fn-blue">${svg(rect(0, 0, 600, 300, B) + repeat(3, (i) => `<path d="M${i * 200} 0a186 150 0 0 1 0 300Z" fill="${P}"/>`), '0 0 600 300')}</button>
  <button data-art="10" class="fn-house" aria-label="看德绍校舍"><img src="assets/bauhaus-dessau-building.jpg" alt="德绍包豪斯校舍" draggable="false"></button>
  <button data-art="12" class="fn-slope" aria-label="看魏玛展览海报">${svg(rect(0, 0, 600, 600, Y) + path('M0 0H600L0 600Z', K) + circle(431, 431, 106, R))}</button>
  <button data-art="21" class="fn-poster" aria-label="看展廊原画"><img src="assets/poster-09-bauhaus-1280.jpg" alt="KONSTRUKTION" draggable="false"></button>
 </div>`;
}

export const templates = [
  ['音乐节', 'Frequenz', 'MUSIC FESTIVAL', '20:00  /  HALL 02', 'GET TICKETS'],
  ['咖啡店', 'Morgen', 'COFFEE ROASTERS', '08:00  /  OPEN DAILY', 'SEE MENU'],
  ['运动鞋', 'Tempo', 'RUNNING CLUB', 'S / S   COLLECTION', 'SHOP NOW'],
  ['播放器', 'Orbit', 'NOW PLAYING', '02:16    /    04:32', 'PLAY MIX'],
  ['片头', 'Offset', 'A FILM BY STUDIO 01', 'MOTION STUDIES', 'PLAY FILM'],
];
export const palettes = [
  [R, B, Y, P],
  ['#cc512f', '#265346', '#edae67', '#f3e7cf'],
  ['#c7f34d', '#3043a5', '#f5b4cc', '#f7f5eb'],
  ['#eee', '#333', '#999', '#fff'],
];
export function composition(index, title, pal, weight, steps = 5, grid = false, animated = false) {
  const [, , label, time, action] = templates[index];
  const [red, blue, y, paper] = steps >= 4 ? palettes[pal] : ['#d0d0ce', '#777', '#ababab', '#fafafa'];
  const split = steps >= 1 ? Math.round((1200 * weight) / 100) : 600;
  const size = Math.min(
    172,
    (split - 70) /
      Math.max(
        2,
        [...title].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1.06 : 0.62), 0),
      ),
  );
  const bold = steps >= 2;
  const shape = [
    disc(),
    circle(295, 295, 264, y) +
      path('M75 221H485V310a205 205 0 0 1-410 0Z', K) +
      '<circle cx="480" cy="299" r="77" fill="none" stroke="#161616" stroke-width="33"/>' +
      repeat(3, (i) => rect(204 + i * 75, 76, 22, 102, red)),
    shoe(),
    repeat(20, (i) => {
      const h = 80 + Math.abs(Math.cos(i * 0.7)) * 310;
      return rect(17 + i * 29, 300 - h / 2, 18, h, i < 11 ? y : paper);
    }),
    repeat(7, (i) => turn(rect(280, 25, 40, 550, i % 2 ? y : K), i * 24)),
  ][index]
    .replaceAll(R, red)
    .replaceAll(B, blue)
    .replaceAll(Y, y)
    .replaceAll(P, paper);
  const s = Math.min((1200 - split) / 640, 0.84);
  const deco =
    steps >= 3
      ? rect(split, 100, 1200 - split, 575, blue) + rect(split, 100, (1200 - split) / 2, 575, red)
      : '';
  const graphic = steps >= 3 ? shape : circle(300, 300, 219, blue);
  const motion = animated && steps >= 5;
  const buffer =
    rect(0, 0, 1200, 675, paper) +
    deco +
    `<g transform="translate(${(1200 + split) / 2 - 300 * s} ${388 - 300 * s}) scale(${s})"><g class="${motion ? (index === 0 || index === 4 ? 'fn-spin' : 'fn-bounce') : ''}">${graphic}</g></g>` +
    rect(0, 98, 1200, 2, K) +
    circle(65, 51, 19, red) +
    rect(91, 32, 38, 38, K) +
    type(153, 62, 30, label) +
    type(887, 60, 23, 'ABOUT      INFO      MENU') +
    type(steps ? 44 : 127, 218, 27, time) +
    type(steps ? 37 : 103, 415, bold ? size : Math.min(66, size), title).replace(
      '700',
      bold ? '740' : '400',
    ) +
    rect(steps ? 44 : 142, 509, 246, 78, K) +
    type(steps ? 64 : 162, 559, 24, action, paper) +
    type(steps ? 237 : 335, 561, 32, '→', paper) +
    (grid || steps === 1
      ? repeat(11, (i) => rect(41 + i * 112, 0, 2, 675, '#0a8a7877')) +
        repeat(6, (i) => rect(0, 97 + i * 104, 1200, 2, '#0a8a7877')) +
        rect(41, 0, 4, 675, R) +
        rect(split, 0, 3, 675, R)
      : '');
  return svg(buffer, '0 0 1200 675');
}

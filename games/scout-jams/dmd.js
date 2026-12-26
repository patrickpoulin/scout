// The scoreboard: a slim 160 x 16 dot-matrix display, like the ones on old pinball machines.

const COLS = 160;
const ROWS = 16;

// 5 x 7 letters. Each pair of hex digits is a column, lowest bit at the top.
const FONT = Object.fromEntries(
  `0 3e5149453e 1 00427f4000 2 4261514946 3 2141454b31 4 1814127f10 5 2745454539 6 3c4a494930 7 0171090503
  8 3649494936 9 064949291e A 7e1111117e B 7f49494936 C 3e41414122 D 7f4141221c E 7f49494941 F 7f09090901
  G 3e4149497a H 7f0808087f I 00417f4100 J 2040413f01 K 7f08142241 L 7f40404040 M 7f020c027f N 7f0408107f
  O 3e4141413e P 7f09090906 Q 3e4151215e R 7f09192946 S 4649494931 T 01017f0101 U 3f4040403f V 1f2040201f
  W 7f2018207f X 6314081463 Y 0304780403 Z 6151494543 ! 00005f0000 + 08083e0808 - 0808080808 : 0036360000 / 2010080402 ? 0201510906 = 1414141414`
    .trim().split(/\s+/).reduce((all, v, i, a) => (i % 2 ? [...all, [a[i - 1], v.match(/../g).map((h) => parseInt(h, 16))]] : all), []),
);

const COLORS = {
  court: ['#2b1206', '#7a3408', '#ff9d1e', '#ffe2a0'],
  mamba: ['#231038', '#6a3fa0', '#ffc928', '#fff3c4'],
};

export function createDmd(canvas) {
  const dots = new Uint8Array(COLS * ROWS); // brightness 0 to 3
  const ctx = canvas.getContext('2d');
  let shown = '';
  let message = null;

  const set = (x, y, v) => {
    if (x >= 0 && x < COLS && y >= 0 && y < ROWS) dots[y * COLS + x] = v;
  };
  const block = (x, y, w, h, v) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, v);
  };
  const wide = (text, k) => text.length * 6 * k - k;
  function print(text, x, y, k = 1, v = 2) {
    for (const c of text) {
      (FONT[c] || []).forEach((col, i) => {
        for (let j = 0; j < 7; j++) if ((col >> j) & 1) block(x + i * k, y + j * k, k, k, v);
      });
      x += 6 * k;
    }
  }
  const centre = (text, y, k, v) => print(text, Math.round((COLS - wide(text, k)) / 2), y, k, v);

  function paint(theme) {
    const key = `${theme}${canvas.width}${dots.join('')}`;
    if (key === shown) return;
    shown = key;
    const p = canvas.width / COLS;
    ctx.fillStyle = '#120804';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    COLORS[theme].forEach((color, level) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      dots.forEach((v, i) => {
        if (v === level) ctx.rect((i % COLS) * p + p * 0.1, Math.floor(i / COLS) * p + p * 0.1, p * 0.8, p * 0.8);
      });
      ctx.fill();
    });
  }

  return {
    // Two centred lines for a moment. A more important message is never cut short by a lesser one.
    say(top, bottom, now, seconds = 1.3, rank = 1) {
      if (message && now < message.until && rank < message.rank) return;
      message = { top, bottom, from: now, until: now + seconds, rank };
    },
    clear() {
      message = null;
    },
    // Score on the left, two short lines on the right.
    draw(score, [top, bottom], now, { theme = 'court', flash = false, calm }) {
      dots.fill(0);
      const pulse = calm || now % 0.8 < 0.55;
      if (message && now < message.until) {
        const lit = calm || (now - message.from) % 0.3 < 0.2 ? 3 : 2;
        if (message.bottom) {
          centre(message.top, 0, 1, lit);
          centre(message.bottom, 9, 1, 2);
        } else centre(message.top, 1, wide(message.top, 2) <= COLS ? 2 : 1, lit);
      } else {
        print(String(score), 1, 1, 2, 3);
        print(top, COLS - 1 - wide(top, 1), 0, 1, 2);
        print(bottom, COLS - 1 - wide(bottom, 1), 9, 1, flash && !pulse ? 1 : 3);
      }
      paint(theme);
    },
  };
}

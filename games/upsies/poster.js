// Scout mid-leap over a hoop. Used on the title screen and the landing page cover.
import { TUNE } from './sim.js';
import { drawCurl } from '../../shared/scout.js';
import { VENOM, hoopBack, hoopFront } from './render.js';

export function drawPoster(c, w, h, t) {
  const s = Math.min(w / 230, h / 190);
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(s, s);
  const hoop = { x: 42, y: 34, tilt: 0 };
  const x = -36 + Math.sin(t * 1.6) * 3;
  const y = -36 + Math.cos(t * 1.6) * 3;
  // Flight path, curving up out of the corner.
  for (let i = 0; i < 6; i++) {
    c.globalAlpha = 0.25 + i * 0.11;
    c.beginPath();
    c.arc(-98 + i * 6, 84 - i * 18 + i * i * 0.6, 3 + i * 0.6, 0, Math.PI * 2);
    c.fillStyle = VENOM;
    c.fill();
  }
  c.globalAlpha = 1;
  hoopBack(c, hoop, 1.5, '#ff7a5c');
  hoopFront(c, hoop, 1.5, '#ff7a5c', [0, TUNE.half - 4]);
  c.translate(x, y);
  c.rotate(-0.15 + Math.sin(t * 1.6) * 0.08);
  drawCurl(c, 42, 'joy');
  c.restore();
}

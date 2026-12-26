// Scout tearing toward Naomi's lap. Used on the title screen and the landing page cover.
import { drawRider } from '../../shared/scout.js';
import { drawNaomi } from './naomi.js';

export function drawPoster(c, w, h, t) {
  // Side by side when there's width for it, otherwise Scout runs up from below.
  const wide = w > h * 1.15;
  const s = wide ? Math.min(w / 270, h / 138) : Math.min(w / 142, h / 215);
  const hop = Math.abs(Math.sin(t * 4));
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(s, s);
  c.save();
  c.translate(wide ? 62 : 6, wide ? 64 : 18);
  drawNaomi(c, { t });
  c.restore();
  c.translate(wide ? -72 : -14, (wide ? 62 : 104) - hop * 7);
  c.rotate(-0.12 + hop * 0.08);
  c.scale(0.92, 0.92);
  drawRider(c, { air: 0.5 + hop * 0.5, board: false, t, mood: 'joy' });
  c.restore();
}

// Scout with the ball held high in front of a setting sun. Used on the title screen and the landing page cover.
import { drawBall, drawPlayer } from './player.js';

export function drawPoster(c, w, h, t) {
  const s = Math.min(w / 190, h / 205);
  c.save();
  c.translate(w / 2, h);
  c.scale(s, s);
  c.beginPath();
  c.arc(0, -88, 78, 0, Math.PI * 2);
  c.fillStyle = '#ffd98a';
  c.fill();
  // The court, running off both sides.
  c.fillStyle = '#8f2f2b';
  c.fillRect(-w / s, -30, (2 * w) / s, 31);
  c.fillStyle = '#ffe9c9';
  c.fillRect(-w / s, -30, (2 * w) / s, 3);
  const hop = Math.abs(Math.sin(t * 2.6)) * 7;
  c.fillStyle = 'rgb(46 20 30 / .35)';
  c.beginPath();
  c.ellipse(0, -10, 34 - hop, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.translate(0, -10 - hop);
  c.save();
  c.translate(0, -154);
  drawBall(c, 20, t * 0.8);
  c.restore();
  drawPlayer(c, { front: true, mood: 'joy', reach: 1, t });
  c.restore();
}

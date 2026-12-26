// Naomi in the armchair, with a blanket over the best lap in the house.
// Origin at the bottom middle of the chair. About 124 units wide and 126 tall.
import { COAT } from '../../shared/scout.js';

const TAU = Math.PI * 2;
export const LAP = { x: 0, y: -42, r: 21 }; // where Scout curls up

const HAIR = '#f6cd5b';
const HAIR_DARK = '#dba637';
const SKIN = '#fbd8bb';
const CHAIR = '#7d5fc4';
const CHAIR_LIGHT = '#9578da';
const JUMPER = '#2fa79b';

function shape(c, fill, path, width = 3) {
  c.beginPath();
  path();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = width;
  c.strokeStyle = COAT.ink;
  c.stroke();
}

function stroke(c, width, color, path) {
  c.beginPath();
  path();
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function blanket(c) {
  const edge = () => {
    c.moveTo(-38, -46);
    c.quadraticCurveTo(0, -56, 38, -46);
    c.quadraticCurveTo(46, -24, 43, 0);
    c.lineTo(-43, 0);
    c.quadraticCurveTo(-46, -24, -38, -46);
    c.closePath();
  };
  c.save();
  c.beginPath();
  edge();
  c.fillStyle = '#f7f3ee';
  c.fill();
  c.clip();
  // Big grey checks.
  c.fillStyle = 'rgb(84 84 96 / .5)';
  for (let x = -44; x < 44; x += 22) c.fillRect(x, -60, 11, 60);
  for (let y = -55; y < 0; y += 22) c.fillRect(-50, y, 100, 11);
  c.restore();
  stroke(c, 3, COAT.ink, edge);
}

// Sewn along the bottom of the blanket, below where Scout curls up, so it is never covered.
function nameTag(c) {
  shape(c, '#ff3f7f', () => c.roundRect(-42, -21, 84, 22, 7), 2.6);
  c.font = "400 17px 'Bowlby One', 'Arial Black', Impact, sans-serif";
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff';
  c.fillText('Naomi', 0, -4, 76);
}

// mood: wait, joy or oh. pat makes a hand tap the blanket.
export function drawNaomi(c, { t = 0, mood = 'wait', pat = true } = {}) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const sway = Math.sin(t * 1.3) * 0.03;

  shape(c, CHAIR, () => c.roundRect(-50, -108, 100, 106, [30, 30, 8, 8]));
  shape(c, CHAIR_LIGHT, () => c.roundRect(-38, -97, 76, 80, 22), 2);

  // Long hair behind the shoulders.
  shape(c, HAIR_DARK, () => {
    c.moveTo(-23, -98);
    c.bezierCurveTo(-34, -78, -33, -60, -27, -50);
    c.quadraticCurveTo(0, -42, 27, -50);
    c.bezierCurveTo(33, -60, 34, -78, 23, -98);
    c.closePath();
  });

  // Jumper.
  shape(c, JUMPER, () => {
    c.moveTo(-9, -72);
    c.quadraticCurveTo(-25, -70, -29, -44);
    c.lineTo(29, -44);
    c.quadraticCurveTo(25, -70, 9, -72);
    c.closePath();
  });
  c.fillStyle = SKIN;
  c.fillRect(-5, -78, 10, 9);
  stroke(c, 3, '#fff', () => {
    c.moveTo(-8, -70);
    c.quadraticCurveTo(0, -64, 8, -70);
  });

  c.save();
  c.translate(0, -78);
  c.rotate(sway);
  c.translate(0, 78);
  shape(c, SKIN, () => c.ellipse(0, -92, 20, 19.5, 0, 0, TAU));
  // Fringe swept to one side, and a lock down each cheek.
  shape(c, HAIR, () => {
    c.moveTo(-20, -78);
    c.bezierCurveTo(-30, -98, -20, -120, 1, -119);
    c.bezierCurveTo(22, -120, 30, -98, 20, -78);
    c.quadraticCurveTo(19, -92, 13, -101);
    c.quadraticCurveTo(-4, -96, -9, -106);
    c.quadraticCurveTo(-18, -96, -20, -78);
    c.closePath();
  }, 2.8);
  stroke(c, 2, HAIR_DARK, () => {
    c.moveTo(-8, -107);
    c.quadraticCurveTo(-2, -114, 8, -114);
  });
  c.fillStyle = 'rgb(255 110 120 / .4)';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(s * 12.5, -84, 4.4, 2.8, 0, 0, TAU);
    c.fill();
  }
  for (const s of [-1, 1]) {
    if (mood === 'joy' || t % 3.7 < 0.13) {
      stroke(c, 2.4, COAT.ink, () => {
        c.moveTo(s * 7.5 - 3.6, -90);
        c.quadraticCurveTo(s * 7.5, mood === 'joy' ? -95 : -88, s * 7.5 + 3.6, -90);
      });
    } else {
      c.fillStyle = COAT.ink;
      c.beginPath();
      c.ellipse(s * 7.5, -91, 2.7, 3.5, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(s * 7.5 + 0.9, -92.3, 1, 0, TAU);
      c.fill();
    }
  }
  if (mood === 'oh') {
    c.beginPath();
    c.ellipse(0, -80.5, 2.8, 3.2, 0, 0, TAU);
    c.fillStyle = COAT.mouth;
    c.fill();
  } else {
    stroke(c, 2.2, COAT.ink, () => {
      c.moveTo(-5, -82.5);
      c.quadraticCurveTo(0, mood === 'joy' ? -75 : -77.5, 5, -82.5);
    });
  }
  c.restore();

  blanket(c);

  // Sleeves come down to the blanket, and one hand pats it.
  const tap = pat ? Math.max(0, Math.sin(t * 5)) * (Math.sin(t * 0.9) > 0 ? 5 : 0) : 0;
  for (const s of [-1, 1]) {
    const y = -36 - (s > 0 ? tap : 0);
    const arm = () => {
      c.moveTo(s * 25, -60);
      c.quadraticCurveTo(s * 38, -48, s * 29, y - 3);
    };
    stroke(c, 14, COAT.ink, arm);
    stroke(c, 9, JUMPER, arm);
    shape(c, SKIN, () => c.ellipse(s * 26, y, 6, 5, 0, 0, TAU), 2.4);
  }
  for (const s of [-1, 1]) shape(c, CHAIR, () => c.roundRect(s < 0 ? -61 : 43, -50, 18, 50, [9, 9, 4, 4]));
  nameTag(c);
  c.restore();
}

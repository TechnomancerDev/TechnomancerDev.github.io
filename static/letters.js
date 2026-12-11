// Sets a poster's title so that it fills the space it has, whatever the shape of the
// window. Lines run the full width. The words are divided into lines, and the lines
// stretched upwards, in whichever way needs the least stretching.
const FACE = '"Anton", "Haettenschweiler", "Impact", sans-serif';
const TRACK = -0.008;
const TALLEST = 1.9;
const pen = document.createElement('canvas').getContext('2d');

function measure(text) {
  pen.font = '400 100px ' + FACE;
  if ('letterSpacing' in pen) pen.letterSpacing = TRACK * 100 + 'px';
  const m = pen.measureText(text);
  return {
    left: m.actualBoundingBoxLeft / 100,
    width: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 100,
    base: (1 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 100) / 2
  };
}

// Every way to divide the words into lines, in order
function divisions(words) {
  const all = [];
  for (let cuts = 0; cuts < 1 << (words.length - 1); cuts++) {
    const lines = [[words[0]]];
    for (let i = 1; i < words.length; i++) {
      if (cuts & 1 << (i - 1)) lines.push([words[i]]);
      else lines[lines.length - 1].push(words[i]);
    }
    all.push(lines.map((line) => line.join(' ')));
  }
  return all;
}

export function arrange(title) {
  const poster = title.closest('.poster');
  const words = title.words || (title.words = title.textContent.trim().toUpperCase().split(/\s+/));
  const style = getComputedStyle(title);
  const padX = parseFloat(style.paddingLeft), padY = parseFloat(style.paddingTop);
  const W = title.clientWidth - padX * 2, H = title.clientHeight - padY * 2;
  if (W < 60 || H < 60) return null;

  // Round models take the middle of the page, between the upper and lower lines,
  // or across the one line, which then sits in the middle
  const round = poster.dataset.shape === 'round';
  const gap = Math.max(8, Math.min(W, H) * 0.022);
  const middle = !round ? 0 : Math.min(H * (W > H * 1.25 && !('front' in poster.dataset) ? 0.15 : 0.28), poster.dataset.pair ? 0.6 * Math.min(H * 0.5, W * 0.46) : Infinity);
  pen.font = '400 100px ' + FACE;
  const cap = pen.measureText('H').actualBoundingBoxAscent / 100;
  let best = null;
  for (const texts of divisions(words)) {
    const lines = texts.map((text) => ({ text, ...measure(text) }));
    for (const line of lines) {
      line.size = W / line.width;
      line.height = line.size * cap;
    }
    const natural = lines.reduce((sum, line) => sum + line.height, 0);
    let stretch = (H - gap * (lines.length - 1) - middle) / natural;
    // the middle gives way before the letters are squeezed
    if (round && stretch < 1) stretch = Math.max(stretch, Math.min(1, (H - gap * (lines.length - 1) - H * 0.1) / natural));
    const sizes = lines.map((line) => line.size);
    let cost = stretch >= 1 ? Math.log(stretch) : -2.4 * Math.log(stretch);
    cost += 0.4 * Math.log(Math.max(...sizes) / Math.min(...sizes));
    let above = lines.length;
    if (round) {
      let off = Infinity, top = 0;
      for (let i = 1; i < lines.length; i++) {
        top += lines[i - 1].height;
        const apart = Math.abs(natural - 2 * top) / natural;
        if (apart < off) {
          off = apart;
          above = i;
        }
      }
      cost += lines.length > 1 ? off * 0.6 : 1.4;
    }
    if (!best || cost < best.cost) best = { cost, lines, natural, stretch, above };
  }

  const least = round ? 0.58 : 0.86;
  const shrink = Math.min(1, best.stretch / least);
  const stretch = Math.min(TALLEST, Math.max(least, best.stretch));
  const count = best.lines.length;
  const rest = H - best.natural * shrink * stretch - gap * (count - 1);
  const box = poster.getBoundingClientRect(), own = title.getBoundingClientRect();
  const x0 = own.left - box.left + padX, y0 = own.top - box.top + padY;
  let y = count === 1 ? rest / 2 : 0;
  const set = best.lines.map((line, i) => {
    const size = line.size * shrink, height = line.height * shrink * stretch;
    const x = shrink < 1 && i % 2 ? W * (1 - shrink) : 0;
    const spot = { text: line.text, size, stretch, x: x0 + x + line.left * size, y: y0 + y + height, top: y0 + y, left: padX + x + line.left * size, from: padY + y + height - stretch * line.base * size };
    y += height + gap + (round ? (i + 1 === best.above ? rest : 0) : count > 1 ? rest / (count - 1) : 0);
    return spot;
  });
  title.replaceChildren(...set.flatMap((spot, i) => {
    const span = document.createElement('span');
    span.textContent = spot.text;
    span.style.cssText = 'left:' + spot.left + 'px;top:' + spot.from + 'px;font-size:' + spot.size + 'px;transform:scaleY(' + spot.stretch + ')';
    return i ? [' ', span] : [span];
  }));
  title.classList.add('is-set');
  const below = round && set[best.above];
  title.layout = { face: FACE, track: TRACK, lines: set, middle: below ? (set[best.above - 1].y + below.top) / 2 : y0 + H / 2 };
  return title.layout;
}

for (const title of document.querySelectorAll('[data-letters]')) {
  new ResizeObserver(() => arrange(title)).observe(title);
  document.fonts.load('400 100px "Anton"').finally(() => arrange(title));
}

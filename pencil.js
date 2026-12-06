function createBirthdayHandwriting(letter) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const glyphCache = new Map();
  let glyphs = [];
  let pendingFrame = 0;

  function getStrokes(character) {
    if (glyphCache.has(character)) return glyphCache.get(character);
    const data = birthdayPencilStrokes[character];
    if (!data) return null;
    const strokes = data.strokes.map((outline, index) => {
      const points = data.medians[index];
      const lengths = [0];
      for (let point = 1; point < points.length; point += 1) {
        lengths.push(lengths.at(-1) + Math.hypot(
          points[point][0] - points[point - 1][0],
          points[point][1] - points[point - 1][1]
        ));
      }
      return { outline: new Path2D(outline), points, lengths };
    });
    glyphCache.set(character, strokes);
    return strokes;
  }

  function prepare() {
    const items = [];
    let nextStart = 280;
    letter.querySelectorAll('[data-pencil]').forEach(paragraph => {
      const text = paragraph.textContent.trim();
      const copy = document.createElement('span');
      copy.className = 'pencil-readable';
      copy.textContent = text;
      const line = document.createElement('span');
      line.className = 'pencil-line';
      line.setAttribute('aria-hidden', 'true');
      const slow = paragraph.hasAttribute('data-pencil-slow');
      for (const unit of text.match(/[“]?\p{Script=Han}[，。！：”]*|\d+|\S/gu) ?? []) {
        const group = document.createElement('span');
        group.className = 'pencil-cluster';
        for (const character of unit) {
          const element = document.createElement('span');
          element.className = 'pencil-glyph';
          const strokes = getStrokes(character);
          let drawing;
          let context;
          if (strokes) {
            drawing = document.createElement('canvas');
            drawing.width = drawing.height = 64;
            context = drawing.getContext('2d');
            element.classList.add('pencil-hanzi');
          } else {
            drawing = document.createElement('span');
            drawing.textContent = character;
            drawing.className = 'pencil-symbol';
          }
          element.append(drawing);
          group.append(element);
          const duration = strokes
            ? (slow ? 125 : 72) + strokes.length * (slow ? 11 : 7)
            : (slow ? 75 : 45);
          items.push({ element, drawing, context, strokes, start: nextStart, duration });
          nextStart += duration + 12;
        }
        line.append(group);
      }
      paragraph.replaceChildren(copy, line);
      nextStart += slow ? 270 : 200;
    });
    return items;
  }

  function paint(glyph, progress) {
    const { element, drawing, context, strokes } = glyph;
    const active = progress > 0 && progress < 1;
    element.classList.toggle('pencil-active', active);
    if (!context) {
      drawing.style.clipPath = 'inset(0 ' + (1 - progress) * 100 + '% 0 0)';
      element.style.setProperty('--pencil-x', progress * 100 + '%');
      return;
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, 64, 64);
    context.setTransform(1 / 16, 0, 0, -1 / 16, 0, 900 / 16);
    context.fillStyle = '#4c433d';
    context.strokeStyle = '#4c433d';
    context.lineWidth = 195;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    const wholeStrokes = Math.floor(progress * strokes.length);
    for (let index = 0; index < wholeStrokes; index += 1) context.fill(strokes[index].outline);
    if (!active) return;

    const stroke = strokes[wholeStrokes];
    const distance = (progress * strokes.length - wholeStrokes) * stroke.lengths.at(-1);
    let tip = stroke.points[0];
    context.save();
    context.clip(stroke.outline);
    context.beginPath();
    context.moveTo(...tip);
    for (let index = 1; index < stroke.points.length; index += 1) {
      if (stroke.lengths[index] <= distance) {
        tip = stroke.points[index];
        context.lineTo(...tip);
        continue;
      }
      const from = stroke.points[index - 1];
      const to = stroke.points[index];
      const portion = (distance - stroke.lengths[index - 1]) / (stroke.lengths[index] - stroke.lengths[index - 1]);
      tip = [from[0] + (to[0] - from[0]) * portion, from[1] + (to[1] - from[1]) * portion];
      context.lineTo(...tip);
      break;
    }
    context.stroke();
    context.restore();
    element.style.setProperty('--pencil-x', tip[0] / 10.24 + '%');
    element.style.setProperty('--pencil-y', (900 - tip[1]) / 10.24 + '%');
  }

  function stop() {
    cancelAnimationFrame(pendingFrame);
    pendingFrame = 0;
  }

  function play(onComplete) {
    stop();
    if (reducedMotion.matches && !glyphs.length) {
      onComplete();
      return;
    }
    if (!glyphs.length) glyphs = prepare();
    glyphs.forEach(glyph => paint(glyph, reducedMotion.matches ? 1 : 0));
    if (reducedMotion.matches) {
      onComplete();
      return;
    }

    const origin = performance.now();
    let index = 0;
    function write(now) {
      const elapsed = now - origin;
      while (index < glyphs.length && elapsed >= glyphs[index].start + glyphs[index].duration) {
        paint(glyphs[index], 1);
        index += 1;
      }
      if (index >= glyphs.length) {
        stop();
        onComplete();
        return;
      }
      const glyph = glyphs[index];
      paint(glyph, Math.max(0, (elapsed - glyph.start) / glyph.duration));
      pendingFrame = requestAnimationFrame(write);
    }
    pendingFrame = requestAnimationFrame(write);
  }

  return { play, stop };
}

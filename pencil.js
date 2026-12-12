function createBirthdayHandwriting(letter) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const glyphCache = new Map();
  let glyphs = [];
  let pendingFrame = 0;

  // 轻柔逼真的纸面铅笔「沙沙」摩擦音效引擎（Web Audio API 物理滤波合成）
  let audioCtx = null;
  let pencilSound = null;

  function ensureAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function startPencilSound() {
    stopPencilSound();
    const ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * 2.5);
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      // 生成温润粉红噪底并叠加细微纸纤维颗粒起伏，避免刺耳白噪
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
        // 微弱颗粒调制模拟纸面纹理
        const grain = 0.85 + 0.15 * Math.sin(i * 0.019) * Math.sin(i * 0.0073);
        data[i] = pink * grain;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 820;

      // 纸面摩擦主体频段
      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'bandpass';
      bodyFilter.frequency.value = 2350;
      bodyFilter.Q.value = 1.05;

      // 石墨笔尖细腻沙沙泛音
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.value = 4600;
      airFilter.Q.value = 1.5;

      const airGain = ctx.createGain();
      airGain.gain.value = 0.38;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      source.connect(hp);
      hp.connect(bodyFilter);
      hp.connect(airFilter);
      bodyFilter.connect(master);
      airFilter.connect(airGain);
      airGain.connect(master);
      master.connect(ctx.destination);
      source.start();

      pencilSound = { source, master, bodyFilter };
    } catch {
      pencilSound = null;
    }
  }

  function updatePencilSound(isDrawing, now) {
    if (!pencilSound || !audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const t = audioCtx.currentTime;
    if (isDrawing) {
      const wave = 0.11 + 0.032 * Math.sin(now * 0.018) + 0.018 * Math.sin(now * 0.047);
      pencilSound.master.gain.setTargetAtTime(wave, t, 0.028);
      pencilSound.bodyFilter.frequency.setTargetAtTime(2250 + 320 * Math.sin(now * 0.023), t, 0.04);
    } else {
      pencilSound.master.gain.setTargetAtTime(0.003, t, 0.035);
    }
  }

  function stopPencilSound() {
    if (!pencilSound || !audioCtx) return;
    const { source, master } = pencilSound;
    pencilSound = null;
    try {
      const t = audioCtx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(0.0001, t, 0.03);
      setTimeout(() => {
        try { source.stop(); source.disconnect(); master.disconnect(); } catch {}
      }, 160);
    } catch {}
  }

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
    stopPencilSound();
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

    startPencilSound();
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
      const progress = Math.max(0, (elapsed - glyph.start) / glyph.duration);
      paint(glyph, progress);
      updatePencilSound(progress > 0 && progress < 1, now);
      pendingFrame = requestAnimationFrame(write);
    }
    pendingFrame = requestAnimationFrame(write);
  }

  return { play, stop };
}

(() => {
  const root = document.getElementById('birthday-mobile');

  const scenes = Array.from(root.querySelectorAll('.scene'));
  const sceneLinks = Array.from(root.querySelectorAll('.site-header a'));
  const ticketTray = root.querySelector('.ticket-tray');
  const confetti = root.querySelector('.confetti');
  const restart = root.querySelector('.restart');
  const scratchNext = root.querySelector('.scratch-next');
  const scratchMessage = root.querySelector('.scratch-message');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionCurve = 'cubic-bezier(.22,1,.36,1)';
  let activeScene = scenes[0];
  let sceneChange = 0;
  const handwriting = createBirthdayHandwriting(root.querySelector('#greeting .letter'));
  const wishButton = root.querySelector('.open-wish');
  const greetingNext = root.querySelector('.greeting-next');
  const wishDialog = root.querySelector('.birthday-wish');
  const wishClose = wishDialog.querySelector('.close-wish');
  let wish3dCompleted = false;

  wishButton.addEventListener('click', () => {
    if (wishDialog.open) return;
    const wishFrame = document.createElement('iframe');
    wishFrame.title = '生日蛋糕手势互动';
    wishFrame.allow = 'camera *';
    wishFrame.src = '3d.html';
    wishDialog.append(wishFrame);
    wishDialog.showModal();
  });
  wishClose.addEventListener('click', () => wishDialog.close());
  wishDialog.addEventListener('close', () => {
    wishDialog.querySelector('iframe')?.remove();
    if (!wish3dCompleted) {
      wish3dCompleted = true;
      if (greetingNext) {
        greetingNext.hidden = false;
        animate(greetingNext, [
          { opacity: 0, transform: 'translateY(10px) scale(.96)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ], 460);
      }
    }
    if (greetingNext && !greetingNext.hidden) greetingNext.focus({ preventScroll: true });
    else if (!wishButton.hidden) wishButton.focus({ preventScroll: true });
  });

  function animate(element, frames, duration, options = {}) {
    if (reducedMotion.matches) return;
    element.getAnimations().filter(animation => !('animationName' in animation)).forEach(animation => animation.cancel());
    return element.animate(frames, { duration, easing: motionCurve, ...options });
  }

  const phoneButton = root.querySelector('.phone-prop');
  const phoneRadio = root.querySelector('.phone-radio');
  const phoneAudio = phoneRadio.querySelector('audio');
  const phonePlay = phoneRadio.querySelector('.phone-play');
  const phoneSeek = phoneRadio.querySelector('.phone-seek');
  const phoneElapsed = phoneRadio.querySelector('.phone-elapsed');
  const phoneDuration = phoneRadio.querySelector('.phone-duration');
  const phoneError = phoneRadio.querySelector('.phone-error');

  function formatCallTime(seconds) {
    const wholeSeconds = Math.floor(seconds);
    return Math.floor(wholeSeconds / 60) + ':' + String(wholeSeconds % 60).padStart(2, '0');
  }

  function syncCallProgress() {
    if (Number.isFinite(phoneAudio.duration)) {
      phoneSeek.max = phoneAudio.duration;
      phoneSeek.disabled = false;
      phoneDuration.textContent = formatCallTime(phoneAudio.duration);
    }
    phoneSeek.value = phoneAudio.currentTime;
    phoneElapsed.textContent = formatCallTime(phoneAudio.currentTime);
  }

  function syncCallPlayback() {
    const playing = !phoneAudio.paused && !phoneAudio.ended;
    phoneRadio.dataset.playing = String(playing);
    phonePlay.textContent = playing ? '暂停' : '播放';
    phonePlay.setAttribute('aria-label', playing ? '暂停录音' : '播放录音');
  }

  function playCall() {
    phoneError.hidden = true;
    phoneAudio.play().catch(() => {
      if (!phoneRadio.open || !phoneAudio.paused) return;
      phoneError.textContent = '点一下播放，继续听录音。';
      phoneError.hidden = false;
    });
  }

  function endCall(continueToMailbox) {
    phoneAudio.pause();
    phoneAudio.currentTime = 0;
    phoneRadio.close();
    syncCallPlayback();
    syncCallProgress();
    if (continueToMailbox) root.querySelector('.mailbox-prop').click();
  }

  phoneButton.addEventListener('click', () => {
    if (phoneRadio.open) return;
    phoneRadio.showModal();
    phonePlay.focus({ preventScroll: true });
    animate(phoneRadio, [
      { opacity: 0, transform: 'translateY(10px) scale(.97)' },
      { opacity: 1, transform: 'translateY(0) scale(1)' }
    ], 460);
    playCall();
  });
  phoneRadio.querySelector('.phone-hangup').addEventListener('click', () => endCall(false));
  phoneRadio.addEventListener('cancel', event => {
    event.preventDefault();
    endCall(false);
  });
  phonePlay.addEventListener('click', () => {
    if (phoneAudio.paused) playCall();
    else phoneAudio.pause();
  });
  phoneSeek.addEventListener('input', () => {
    phoneAudio.currentTime = Number(phoneSeek.value);
    syncCallProgress();
  });
  phoneAudio.addEventListener('loadedmetadata', syncCallProgress);
  phoneAudio.addEventListener('timeupdate', syncCallProgress);
  phoneAudio.addEventListener('play', syncCallPlayback);
  phoneAudio.addEventListener('pause', syncCallPlayback);
  phoneAudio.addEventListener('ended', () => {
    if (phoneRadio.open) endCall(true);
  });

  /* ---------- 第二页：拍立得装扮 + 闭眼许愿互动 ---------- */
  const wishStage = root.querySelector('.wish-stage');
  const wishPolaroid = root.querySelector('.wish-polaroid');
  const wishProps = Array.from(root.querySelectorAll('[data-wish-prop]'));
  const wishProgress = root.querySelector('.wish-progress');
  const wishGiftArea = root.querySelector('.wish-gift-area');
  const wishEyelids = root.querySelector('.wish-eyelids');
  const requiredWishProps = ['hat', 'glasses', 'cake'];
  const wishPresetAnchors = {
    hat: { x: 0.49, y: 0.11 },
    glasses: { x: 0.49, y: 0.35 },
    cake: { x: 0.51, y: 0.74 },
    star: { x: 0.19, y: 0.19 }
  };
  let wishCompleted = false;
  let wishAnimating = false;

  function placePropOnPolaroid(prop, anchor) {
    const stageRect = wishStage.getBoundingClientRect();
    const polRect = wishPolaroid.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;
    const xPx = polRect.left - stageRect.left + polRect.width * anchor.x;
    const yPx = polRect.top - stageRect.top + polRect.height * anchor.y;
    prop.style.left = (xPx / stageRect.width * 100).toFixed(2) + '%';
    prop.style.top = (yPx / stageRect.height * 100).toFixed(2) + '%';
    prop.dataset.placed = 'true';
  }

  async function playWishSequence() {
    if (wishCompleted || wishAnimating) return;
    wishCompleted = true;
    wishAnimating = true;
    const starProp = wishProps.find(p => p.dataset.wishProp === 'star');
    if (wishProgress) wishProgress.textContent = '闭上眼睛，许个愿吧…';

    if (reducedMotion.matches) {
      if (starProp) placePropOnPolaroid(starProp, wishPresetAnchors.star);
      if (wishProgress) wishProgress.hidden = true;
      wishGiftArea.hidden = false;
      wishAnimating = false;
      return;
    }

    await new Promise(resolve => setTimeout(resolve, 360));
    wishEyelids.hidden = false;
    const topLid = wishEyelids.querySelector('.eyelid-top');
    const bottomLid = wishEyelids.querySelector('.eyelid-bottom');
    const meteor = wishEyelids.querySelector('.wish-meteor');

    const closeTop = topLid.animate(
      [{ transform: 'translateY(-102%)' }, { transform: 'translateY(-4%)' }],
      { duration: 640, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }
    );
    const closeBottom = bottomLid.animate(
      [{ transform: 'translateY(102%)' }, { transform: 'translateY(4%)' }],
      { duration: 640, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }
    );
    await Promise.allSettled([closeTop.finished, closeBottom.finished]);

    const meteorFlight = meteor.animate(
      [
        { transform: 'translate(6vw, 76vh) scale(.9) rotate(-8deg)', opacity: 0 },
        { transform: 'translate(24vw, 52vh) scale(1.25) rotate(0deg)', opacity: 1, offset: 0.22 },
        { transform: 'translate(54vw, 20vh) scale(1.15) rotate(6deg)', opacity: 1, offset: 0.78 },
        { transform: 'translate(70vw, 8vh) scale(.85) rotate(12deg)', opacity: 0 }
      ],
      { duration: 1180, easing: 'cubic-bezier(.22,.8,.36,1)', fill: 'both' }
    );
    await meteorFlight.finished.catch(() => {});

    if (starProp) placePropOnPolaroid(starProp, wishPresetAnchors.star);
    if (wishProgress) wishProgress.hidden = true;
    wishGiftArea.hidden = false;

    const openTop = topLid.animate(
      [{ transform: 'translateY(-4%)' }, { transform: 'translateY(-102%)' }],
      { duration: 740, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }
    );
    const openBottom = bottomLid.animate(
      [{ transform: 'translateY(4%)' }, { transform: 'translateY(102%)' }],
      { duration: 740, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }
    );
    await Promise.allSettled([openTop.finished, openBottom.finished]);
    [closeTop, closeBottom, openTop, openBottom, meteorFlight].forEach(a => a.cancel());
    wishEyelids.hidden = true;
    wishAnimating = false;
    animate(wishGiftArea, [
      { opacity: 0, transform: 'translateY(16px) scale(.9)' },
      { opacity: 1, transform: 'translateY(0) scale(1)' }
    ], 520);
  }

  function updateWishProgress() {
    const placedCount = requiredWishProps.filter(
      key => wishProps.find(p => p.dataset.wishProp === key)?.dataset.placed === 'true'
    ).length;
    if (wishProgress && !wishCompleted) {
      if (placedCount === 0) wishProgress.textContent = '把右侧道具拖到照片上 · 0 / 3';
      else if (placedCount < 3) wishProgress.textContent = '已装扮 ' + placedCount + ' / 3，继续把道具拖到照片上';
      else wishProgress.textContent = '闭上眼睛，许个愿吧…';
    }
    if (placedCount === requiredWishProps.length && !wishCompleted) {
      playWishSequence();
    }
  }

  function resetWishDressup() {
    wishCompleted = false;
    wishAnimating = false;
    wishEyelids.hidden = true;
    wishGiftArea.hidden = true;
    if (wishProgress) {
      wishProgress.hidden = false;
      wishProgress.textContent = '把右侧道具拖到照片上 · 0 / 3';
    }
    wishProps.forEach(prop => {
      prop.style.left = '';
      prop.style.top = '';
      delete prop.dataset.placed;
    });
  }

  function isOverPolaroid(clientX, clientY) {
    const r = wishPolaroid.getBoundingClientRect();
    const pad = 28;
    return clientX >= r.left - pad && clientX <= r.right + pad && clientY >= r.top - pad && clientY <= r.bottom + pad;
  }

  wishProps.forEach(prop => {
    let dragState = null;

    prop.addEventListener('pointerdown', event => {
      if (event.button !== 0 || wishAnimating) return;
      const stageRect = wishStage.getBoundingClientRect();
      const propRect = prop.getBoundingClientRect();
      dragState = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        offsetX: event.clientX - (propRect.left + propRect.width / 2),
        offsetY: event.clientY - (propRect.top + propRect.height / 2),
        stageRect,
        moved: false
      };
      prop.setPointerCapture(event.pointerId);
    });

    prop.addEventListener('pointermove', event => {
      if (!dragState || dragState.id !== event.pointerId) return;
      const dx = event.clientX - dragState.startX;
      const dy = event.clientY - dragState.startY;
      if (!dragState.moved && Math.hypot(dx, dy) > 5) {
        dragState.moved = true;
        prop.classList.add('is-dragging');
      }
      if (!dragState.moved) return;
      const r = dragState.stageRect;
      const cx = event.clientX - dragState.offsetX;
      const cy = event.clientY - dragState.offsetY;
      const leftPct = Math.min(96, Math.max(4, (cx - r.left) / r.width * 100));
      const topPct = Math.min(95, Math.max(5, (cy - r.top) / r.height * 100));
      prop.style.left = leftPct.toFixed(2) + '%';
      prop.style.top = topPct.toFixed(2) + '%';
      wishPolaroid.classList.toggle('is-drop-active', isOverPolaroid(cx, cy));
    });

    function finishDrag(event) {
      if (!dragState || (event.pointerId !== undefined && dragState.id !== event.pointerId)) return;
      const state = dragState;
      dragState = null;
      prop.classList.remove('is-dragging');
      wishPolaroid.classList.remove('is-drop-active');
      if (state.moved) {
        const cx = event.clientX - state.offsetX;
        const cy = event.clientY - state.offsetY;
        if (isOverPolaroid(cx, cy)) {
          prop.dataset.placed = 'true';
        } else if (!wishCompleted) {
          delete prop.dataset.placed;
        }
        updateWishProgress();
      } else {
        // 轻点或键盘触发：平滑自动戴到拍立得预设位置
        const anchor = wishPresetAnchors[prop.dataset.wishProp];
        if (anchor) {
          placePropOnPolaroid(prop, anchor);
          updateWishProgress();
        }
      }
    }

    prop.addEventListener('pointerup', finishDrag);
    prop.addEventListener('pointercancel', finishDrag);
    prop.addEventListener('keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && !wishAnimating) {
        event.preventDefault();
        const anchor = wishPresetAnchors[prop.dataset.wishProp];
        if (anchor) {
          placePropOnPolaroid(prop, anchor);
          updateWishProgress();
        }
      }
    });
  });

  function celebrate(count = 40) {
    if (reducedMotion.matches) return;
    const colors = ['#e64b45', '#f3b233', '#3b82d6', '#46b36b', '#d95ba3', '#f27830'];
    for (let index = 0; index < count; index += 1) {
      const piece = document.createElement('span');
      const isRibbon = index % 3 === 0;
      if (isRibbon) piece.classList.add('ribbon');
      const startX = (Math.random() - 0.5) * 62;
      const spreadX = startX + (Math.random() - 0.5) * 34;
      const startY = -36 - Math.random() * 14;
      const endY = 48 + Math.random() * 18;
      const spin = (Math.random() > 0.5 ? 1 : -1) * (240 + Math.random() * 340);
      piece.style.backgroundColor = colors[index % colors.length];
      confetti.append(piece);
      animate(piece, [
        { transform: `translate(${startX}vw, ${startY}vh) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${spreadX}vw, ${endY}vh) rotate(${spin}deg)`, opacity: 0.15 }
      ], 1150 + Math.random() * 650, { delay: Math.random() * 220 }).finished.then(
        () => piece.remove(),
        () => piece.remove()
      );
    }
  }

  const scratchCards = Array.from(ticketTray.querySelectorAll('.scratch-card'), element => {
    const canvas = element.querySelector('canvas');
    return {
      canvas,
      context: canvas.getContext('2d', { willReadFrequently: true }),
      blessing: element.querySelector('.scratch-blessing'),
      keyboard: element.querySelector('.scratch-keyboard'),
      pointer: null
    };
  });

  function updateScratchProgress() {
    const revealed = scratchCards.filter(card => card.canvas.hidden).length;
    const complete = revealed === scratchCards.length;
    scratchNext.hidden = !complete;
    scratchMessage.textContent = complete
      ? '三份祝福都收到了。'
      : '按住并拖动，擦开三张卡片 · ' + revealed + ' / ' + scratchCards.length;
    sceneLinks.filter(link => link.hash === '#album' || link.hash === '#finale').forEach(link => {
      if (activeScene.id === 'surprise' && !complete) link.setAttribute('aria-disabled', 'true');
      else link.removeAttribute('aria-disabled');
    });
  }

  function resetScratchCards() {
    scratchCards.forEach(({ canvas, context, blessing, keyboard }, index) => {
      scratchCards[index].pointer = null;
      canvas.hidden = false;
      blessing.setAttribute('aria-hidden', 'true');
      keyboard.hidden = false;
      context.globalCompositeOperation = 'source-over';
      const tint = context.createLinearGradient(0, 0, canvas.width, canvas.height);
      tint.addColorStop(0, '#d5d6da');
      tint.addColorStop(.5, '#e2e3e7');
      tint.addColorStop(1, '#cfd1d6');
      context.fillStyle = tint;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#9aa0b238';
      for (let y = 10; y < canvas.height; y += 12) {
        for (let x = 10; x < canvas.width; x += 12) context.fillRect(x, y, 1.2, 1.2);
      }
    });
    confetti.replaceChildren();
    updateScratchProgress();
  }

  function revealScratchCard(card) {
    if (card.canvas.hidden) return;
    const fromKeyboard = document.activeElement === card.keyboard;
    card.pointer = null;
    card.canvas.hidden = true;
    card.keyboard.hidden = true;
    card.blessing.removeAttribute('aria-hidden');
    updateScratchProgress();
    celebrate(scratchNext.hidden ? 26 : 56);
    if (fromKeyboard) {
      const next = scratchCards.find(item => !item.keyboard.hidden)?.keyboard ?? scratchNext;
      next.focus({ preventScroll: true });
    }
  }

  function checkScratch(card) {
    if (card.canvas.hidden) return;
    const { width, height } = card.canvas;
    const pixels = card.context.getImageData(0, 0, width, height).data;
    let erased = 0;
    let sampled = 0;
    for (let y = 2; y < height; y += 5) {
      for (let x = 2; x < width; x += 5) {
        sampled += 1;
        if (pixels[(y * width + x) * 4 + 3] < 40) erased += 1;
      }
    }
    if (erased >= sampled * .48) revealScratchCard(card);
  }

  function scratchAt(card, event) {
    const bounds = card.canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * card.canvas.width / bounds.width;
    const y = (event.clientY - bounds.top) * card.canvas.height / bounds.height;
    const brush = card.context;
    brush.globalCompositeOperation = 'destination-out';
    brush.lineWidth = 42;
    brush.lineCap = 'round';
    brush.beginPath();
    brush.moveTo(card.pointer.x ?? x, card.pointer.y ?? y);
    brush.lineTo(x + .01, y);
    brush.stroke();
    card.pointer.x = x;
    card.pointer.y = y;
    if (event.timeStamp - card.pointer.checked > 80) {
      card.pointer.checked = event.timeStamp;
      checkScratch(card);
    }
  }

  scratchCards.forEach(card => {
    card.canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0 || card.pointer) return;
      card.pointer = { id: event.pointerId, checked: event.timeStamp };
      card.canvas.setPointerCapture(event.pointerId);
      scratchAt(card, event);
    });
    card.canvas.addEventListener('pointermove', event => {
      if (card.pointer?.id === event.pointerId) scratchAt(card, event);
    });
    card.canvas.addEventListener('lostpointercapture', () => {
      card.pointer = null;
      checkScratch(card);
    });
    card.keyboard.addEventListener('click', () => revealScratchCard(card));
  });
  resetScratchCards();

  const travelRoute = root.querySelector('.travel-route');
  const travelSvg = travelRoute.querySelector('svg');
  const memoryStops = Array.from(root.querySelectorAll('[data-memory]'));
  const travelLegs = Array.from(root.querySelectorAll('.travel-leg'));
  const travelCouple = root.querySelector('.travel-couple');
  const travelNext = root.querySelector('.travel-next');
  const travelOrderHint = root.querySelector('.travel-order-hint');
  const memoryNote = root.querySelector('.travel-note');
  const memoryImage = memoryNote.querySelector('img');
  const memoryTitle = root.querySelector('.memory-title');
  const memoryCopy = root.querySelector('.memory-copy');
  const memories = [
    {
      city: 'nanjing',
      title: '第一站 · 南京',
      copy: '在这里，我们第一次见面，小心翼翼地牵起你的手，不会再放开。',
      photo: '两个人牵着手'
    },
    {
      city: 'wuhan',
      title: '第二站 · 武汉',
      copy: '真正意义上第一次旅行，想念和你黏在一起的每一分每一秒。',
      photo: '两个人在武汉街头拿着气球和花束合影'
    },
    {
      city: 'hefei',
      title: '第三站 · 合肥',
      copy: '这个冬天，我来陪你。2027，我们一同奔赴',
      photo: '夜空中的彩色烟花与 2027 字样'
    }
  ];
  let walkedDistance = 0;
  let walkFrame = 0;
  let arrivedInWuhan = false;
  let activeMemoryIndex = 0;

  function showMemoryDetails(index, withMotion) {
    const memory = memories[index];
    memoryNote.dataset.city = memory.city;
    memoryImage.parentElement.hidden = !memory.photo;
    if (memory.photo) {
      memoryImage.src = 'assets/' + memory.city + '-memory.webp';
      memoryImage.alt = memory.photo;
    }
    memoryTitle.textContent = memory.title;
    memoryCopy.textContent = memory.copy;
    if (withMotion) {
      animate(memoryNote, [
        { opacity: .25, transform: 'perspective(540px) rotateY(16deg)' },
        { opacity: 1, transform: 'perspective(540px) rotateY(0)' }
      ], 440);
    }
  }

  function showMemory(index, withMotion = true) {
    cancelAnimationFrame(walkFrame);
    activeMemoryIndex = index;
    const legLengths = travelLegs.map(leg => leg.getTotalLength());
    const stops = [0, legLengths[0], legLengths[0] + legLengths[1]];
    const destination = stops[index];
    const startingDistance = walkedDistance;
    const journey = destination - startingDistance;
    const vb = travelSvg.viewBox.baseVal;
    const vbW = vb.width || 300;
    const vbH = vb.height || 200;
    travelRoute.dataset.activeStop = String(index);
    memoryStops.forEach((stop, position) => stop.setAttribute('aria-pressed', String(position === index)));

    function placeCouple(distance) {
      walkedDistance = distance;
      const onFirstLeg = distance <= legLengths[0];
      const point = onFirstLeg
        ? travelLegs[0].getPointAtLength(distance)
        : travelLegs[1].getPointAtLength(distance - legLengths[0]);
      travelCouple.style.left = (point.x / vbW * 100) + '%';
      travelCouple.style.top = (point.y / vbH * 100) + '%';
    }

    function arrive() {
      travelCouple.classList.remove('is-walking');
      placeCouple(destination);
      showMemoryDetails(index, withMotion);
      if (index === 1) arrivedInWuhan = true;
      if (index === 2 && arrivedInWuhan && travelNext.hidden) {
        travelNext.hidden = false;
        animate(travelNext, [
          { opacity: 0, transform: 'translateX(-8px)' },
          { opacity: 1, transform: 'translateX(0)' }
        ], 360);
      }
      travelOrderHint.hidden = index !== 2 || !travelNext.hidden;
    }

    if (!withMotion || reducedMotion.matches || Math.abs(journey) < 1) {
      arrive();
      return;
    }

    travelCouple.classList.add('is-walking');
    const startTime = performance.now();
    const duration = Math.min(1700, Math.max(880, Math.abs(journey) * 14));
    function walk(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      placeCouple(startingDistance + journey * progress);
      if (progress < 1) walkFrame = requestAnimationFrame(walk);
      else arrive();
    }
    walkFrame = requestAnimationFrame(walk);
  }

  memoryStops.forEach(stop => stop.addEventListener('click', () => showMemory(Number(stop.dataset.memory))));

  const filmFrames = Array.from(root.querySelectorAll('[data-film-index]'));
  const filmCaption = root.querySelector('.film-caption');
  const filmCount = root.querySelector('.film-count');
  const film = root.querySelector('.film');
  const filmStrip = film.querySelector('.film-print');
  const filmCurl = film.querySelector('.film-curl');
  const filmAssembly = root.querySelector('.film-assembly');
  const filmControls = root.querySelector('.film-controls');
  const filmSpool = root.querySelector('.film-spool');
  const filmNext = root.querySelector('.film-next');
  const [backFrame, nextFrame] = root.querySelectorAll('[data-frame-step]');
  let frameIndex = 0;
  let filmMotion = [];

  function showFrame(index, withMotion = true) {
    frameIndex = index;
    filmFrames.forEach((frame, position) => frame.setAttribute('aria-pressed', String(position === index)));
    filmCaption.textContent = filmFrames[index].getAttribute('aria-label');
    filmCount.textContent = (index + 1) + ' / ' + filmFrames.length;
    backFrame.disabled = index === 0;
    nextFrame.disabled = index === filmFrames.length - 1;
    if (withMotion) {
      animate(filmFrames[index], [
        { transform: 'scale(.94)', filter: 'brightness(.72)' },
        { transform: 'scale(1)', filter: 'brightness(1)' }
      ], 400);
      animate(filmCaption, [{ opacity: .2 }, { opacity: 1 }], 400);
    }
  }

  backFrame.addEventListener('click', () => showFrame(frameIndex - 1));
  nextFrame.addEventListener('click', () => showFrame(frameIndex + 1));
  filmFrames.forEach((frame, index) => frame.addEventListener('click', () => showFrame(index)));

  async function setFilmOpen(open, withMotion = true) {
    filmMotion.forEach(animation => animation.cancel());
    filmMotion = [];
    filmSpool.setAttribute('aria-expanded', String(open));
    filmSpool.querySelector('.prop-label').textContent = open ? '收起胶卷' : '拉开胶卷';
    if (withMotion && !reducedMotion.matches) {
      film.hidden = false;
      filmControls.hidden = false;
      filmNext.hidden = false;
      filmCurl.hidden = false;
      filmStrip.inert = true;
      filmSpool.setAttribute('aria-disabled', 'true');
      filmAssembly.classList.add('is-rolling');
      const timing = {
        duration: open ? 1800 : 1400,
        easing: 'cubic-bezier(.45,0,.25,1)',
        direction: open ? 'normal' : 'reverse',
        fill: 'both'
      };
      const animations = [
        filmStrip.animate([
          { clipPath: 'inset(0 100% 0 0)' },
          { clipPath: 'inset(0 0 0 0)' }
        ], timing),
        filmCurl.animate([
          { transform: 'translateX(0)', opacity: 0 },
          { transform: 'translateX(8%)', opacity: 1, offset: .08 },
          { transform: 'translateX(89%)', opacity: 1, offset: .89 },
          { transform: 'translateX(100%)', opacity: 0 }
        ], timing),
        filmSpool.querySelector('img').animate([
          { transform: 'rotate(0)' },
          { transform: 'rotate(-2deg)', offset: .3 },
          { transform: 'rotate(1.4deg)', offset: .72 },
          { transform: 'rotate(0)' }
        ], timing)
      ];
      filmMotion = animations;
      await Promise.allSettled(animations.map(animation => animation.finished));
      if (filmMotion !== animations) return;
      animations.forEach(animation => animation.cancel());
      filmMotion = [];
    }
    film.hidden = !open;
    filmCurl.hidden = true;
    filmControls.hidden = !open;
    filmNext.hidden = !open;
    filmStrip.inert = false;
    filmSpool.removeAttribute('aria-disabled');
    filmAssembly.classList.remove('is-rolling');
    if (open && document.activeElement === filmSpool) {
      filmFrames[frameIndex].focus({ preventScroll: true });
    }
  }

  filmSpool.addEventListener('click', () => {
    if (!filmMotion.length) setFilmOpen(film.hidden);
  });

  const wardrobe = root.querySelector('.wardrobe');
  const wardrobeInterior = wardrobe.querySelector('.wardrobe-interior');
  const wardrobeButton = root.querySelector('.open-wardrobe');
  const wardrobeNote = root.querySelector('.wardrobe-note');
  const wardrobeGift = root.querySelector('.wardrobe-gift');
  const giftFrame = wardrobeGift.querySelector('iframe');
  const giftClose = wardrobeGift.querySelector('.wardrobe-gift-close');

  function clearGiftFrame() {
    giftFrame.removeAttribute('src');
  }

  function setGiftEntering(entering) {
    wardrobeGift.classList.toggle('is-entering', entering);
    wardrobeGift.setAttribute('aria-busy', String(entering));
    giftFrame.inert = entering;
    giftClose.disabled = entering;
  }

  function setWardrobe(open) {
    wardrobe.dataset.open = String(open);
    wardrobeButton.setAttribute('aria-expanded', String(open));
    wardrobeButton.textContent = open ? '衣柜打开了' : '打开衣柜';
    wardrobeNote.textContent = open ? '衣柜里藏着一份礼物。' : '点一点衣柜，看看藏着什么。';
  }

  wardrobe.addEventListener('click', () => wardrobeButton.click());
  wardrobe.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      wardrobeButton.click();
    }
  });

  wardrobeButton.addEventListener('click', async () => {
    if (wardrobe.dataset.open === 'true') return;
    const request = sceneChange;
    setGiftEntering(true);
    const giftLoaded = new Promise(resolve => giftFrame.addEventListener('load', resolve, { once: true }));
    giftFrame.src = 'wardrobe-gift.html';
    setWardrobe(true);
    const doors = Array.from(wardrobe.querySelectorAll('.wardrobe-door'));
    const opening = doors.flatMap(door => door.getAnimations());
    await Promise.allSettled([giftLoaded, ...opening.map(animation => animation.finished)]);
    if (request !== sceneChange) {
      clearGiftFrame();
      setWardrobe(false);
      setGiftEntering(false);
      return;
    }

    const from = wardrobeInterior.getBoundingClientRect();
    wardrobeGift.showModal();
    if (!reducedMotion.matches) {
      const to = wardrobeGift.getBoundingClientRect();
      const inset = 'translate(' + (from.left - to.left) + 'px, ' + (from.top - to.top) + 'px) scale('
        + (from.width / to.width) + ', ' + (from.height / to.height) + ')';
      const expansion = wardrobeGift.animate([
        { transform: inset },
        { transform: 'translate(0, 0) scale(1)' }
      ], { delay: 240, duration: 1080, easing: motionCurve, fill: 'backwards' });
      await expansion.finished.catch(() => {});
    }
    setGiftEntering(false);
    giftClose.focus({ preventScroll: true });
    restart.hidden = false;
  });

  function closeWardrobeGift() {
    wardrobeGift.close();
    clearGiftFrame();
    setWardrobe(false);
    wardrobeButton.focus({ preventScroll: true });
  }

  giftClose.addEventListener('click', closeWardrobeGift);
  wardrobeGift.addEventListener('cancel', event => {
    event.preventDefault();
    if (!giftFrame.inert) closeWardrobeGift();
  });

  function showScene(scene, moveFocus = true, envelopeFrom = null) {
    if (activeScene.id === 'surprise' && scratchNext.hidden && ['album', 'finale'].includes(scene.id)) {
      scratchMessage.textContent = '擦开全部三张祝福卡，就能继续。';
      return;
    }
    sceneChange += 1;
    if (activeScene.id === 'greeting') handwriting.stop();
    activeScene.hidden = true;
    activeScene = scene;
    scene.hidden = false;
    if (scene.id === 'greeting') {
      wishButton.hidden = true;
      if (greetingNext) greetingNext.hidden = !wish3dCompleted;
      handwriting.play(() => {
        wishButton.hidden = false;
        animate(wishButton, [
          { opacity: 0, transform: 'translateY(10px) scale(.95)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ], 460);
      });
    }
    if (scene.id === 'travel') {
      showMemory(activeMemoryIndex, false);
    }
    updateScratchProgress();
    window.scrollTo(0, 0);
    sceneLinks.forEach(link => {
      const section = scene.id === 'greeting' ? 'letter' : scene.id;
      if (link.hash === '#' + section) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
    if (moveFocus) {
      Array.from(scene.querySelectorAll('[tabindex="-1"], button:not(:disabled)'))
        .find(button => button.getClientRects().length)?.focus({ preventScroll: true });
      if (!envelopeFrom) animate(scene, [{ opacity: .85 }, { opacity: 1 }], 310);
      if (scene.id === 'letter') {
        const env = scene.querySelector('.wish-envelope');
        const pol = scene.querySelector('.wish-polaroid');
        const note = scene.querySelector('.wish-note-card');
        const banner = scene.querySelector('.wish-banner');
        const orderedProps = [
          scene.querySelector('.prop-hat'),
          scene.querySelector('.prop-glasses'),
          scene.querySelector('.prop-star'),
          scene.querySelector('.prop-cake')
        ].filter(Boolean);

        if (env) {
          animate(env, [
            { opacity: 0, transform: 'translateX(-52px) scale(.92)' },
            { opacity: 1, transform: 'translateX(0) scale(1)' }
          ], 460, { delay: 0, fill: 'backwards' });
        }
        if (pol) {
          animate(pol, [
            { opacity: 0, transform: 'translateX(-120px) rotate(-10deg) scale(.86)' },
            { opacity: 1, transform: 'translateX(0) rotate(-3deg) scale(1)' }
          ], 540, { delay: 180, fill: 'backwards' });
        }
        if (note) {
          animate(note, [
            { opacity: 0, transform: 'translateX(-210px) rotate(-5deg) scale(.88)' },
            { opacity: 1, transform: 'translateX(0) rotate(1.6deg) scale(1)' }
          ], 560, { delay: 360, fill: 'backwards' });
        }
        if (banner) {
          animate(banner, [
            { opacity: 0, transform: 'translateX(-240px) rotate(-8deg) scale(.85)' },
            { opacity: 1, transform: 'translateX(0) rotate(2deg) scale(1)' }
          ], 520, { delay: 540, fill: 'backwards' });
        }
        if (!wishCompleted) {
          orderedProps.forEach((prop, idx) => {
            animate(prop, [
              { opacity: 0, transform: 'translate(calc(-50% - 240px), calc(-50% - 16px)) scale(.68) rotate(-14deg)' },
              { opacity: 1, transform: 'translate(-50%, -50%) scale(1) rotate(0deg)' }
            ], 560, { delay: 700 + idx * 145, fill: 'backwards' });
          });
        }
      }
      if (scene.id === 'greeting') {
        animate(scene.querySelector('.letter'), [
          { opacity: .8, transform: 'translateY(12px) rotate(-2deg)' },
          { opacity: 1, transform: 'translateY(0) rotate(0)' }
        ], 600);
        animate(scene.querySelector('.birthday-cake'), [
          { opacity: 0, transform: 'translateY(14px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], 710);
      }
      if (scene.id === 'travel') {
        animate(scene.querySelector('.travel-route'), [
          { opacity: 0, transform: 'perspective(700px) rotateY(-32deg) rotate(-1deg)' },
          { opacity: 1, transform: 'perspective(700px) rotateY(0) rotate(-1deg)' }
        ], 660);
      }
      if (scene.id === 'surprise') {
        ticketTray.querySelectorAll('.scratch-card').forEach((card, index) => {
          animate(card, [
            { opacity: 0, transform: 'translateY(' + (38 + 15 * index) + 'px) scale(.83)' },
            { opacity: 1, transform: 'translateY(0) scale(1)' }
          ], 480 + index * 125);
        });
      }
    }
  }

  root.querySelectorAll('[data-go]').forEach(button => {
    button.addEventListener('click', async () => {
      if (button.hasAttribute('aria-busy')) return;
      const request = ++sceneChange;
      if (button === restart) {
        resetWishDressup();
        wish3dCompleted = false;
        if (greetingNext) greetingNext.hidden = true;
        resetScratchCards();
        arrivedInWuhan = false;
        travelNext.hidden = true;
        showMemory(0, false);
        showFrame(0, false);
        setFilmOpen(false, false);
        setWardrobe(false);
        restart.hidden = true;
      }
      const transitions = [];
      const holdPose = { fill: 'forwards', easing: 'cubic-bezier(.32,.08,.26,1)' };
      const mailboxLetter = button.querySelector('.mailbox-letter');
      if (button.classList.contains('envelope')) {
        transitions.push(animate(button.querySelector('.envelope-art'), [
          { transform: 'translateY(0) rotateX(0)', opacity: 1 },
          { transform: 'translateY(44px) rotateX(34deg)', opacity: .12 }
        ], 620, holdPose));
        transitions.push(animate(button.querySelector('.envelope-insert'), [
          { opacity: 1, transform: 'translate(-50%, 0) rotate(0)' },
          { opacity: 1, transform: 'translate(-50%, -62%) rotate(2deg)' }
        ], 620, holdPose));
      } else if (mailboxLetter) {
        transitions.push(animate(mailboxLetter, [
          { transform: 'translate(0, 0) rotate(-5deg) scale(1)' },
          { transform: 'translate(-44px, -48px) rotate(-14deg) scale(1.42)' }
        ], 455, holdPose));
      }
      const running = transitions.filter(Boolean);
      if (running.length) {
        button.setAttribute('aria-busy', 'true');
        await Promise.allSettled(running.map(transition => transition.finished));
        button.removeAttribute('aria-busy');
      }
      if (request === sceneChange) {
        const envelopeFrom = running.length && mailboxLetter ? mailboxLetter.getBoundingClientRect() : null;
        showScene(scenes[Number(button.dataset.go)], true, envelopeFrom);
      }
      running.forEach(transition => transition.cancel());
    });
  });

  sceneLinks.forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    showScene(document.getElementById(link.hash.slice(1)));
  }));
  const linkedScene = scenes.find(scene => '#' + scene.id === window.location.hash);
  showScene(linkedScene || scenes[0], false);
})();


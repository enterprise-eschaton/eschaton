(() => {
  const carousel = document.querySelector('[data-card-carousel]');
  if (!carousel) return;

  const motifs = [
    {
      key: 'ethereal',
      word: 'ETHEREAL',
      name: 'Layered Clouds',
      alt: 'Layered ivory, gold, and blue clouds',
      meaning: 'Layers of cloud hint at possibilities just beyond the visible world.',
    },
    {
      key: 'sovereign',
      word: 'SOVEREIGN',
      name: 'Guiding Star',
      alt: 'Golden star radiating like a compass rose',
      meaning: 'The guiding star symbolizes the freedom to set your own course.',
    },
    {
      key: 'celestial',
      word: 'CELESTIAL',
      name: 'Crescent Moon',
      alt: 'Golden crescent framed by two orbit rings',
      meaning: 'The crescent marks the night sky’s rhythm of change and renewal.',
    },
    {
      key: 'serene',
      word: 'SERENE',
      name: 'Blue Cloud',
      alt: 'Drifting blue cloud edged in gold',
      meaning: 'The drifting blue cloud captures the quiet of a mind at rest.',
    },
  ];

  carousel.setAttribute('role', 'region');
  carousel.setAttribute('aria-roledescription', 'carousel');
  carousel.setAttribute('aria-label', 'Four symbols on the card back');
  carousel.innerHTML = `
    <h2 class="constellation-heading"></h2>
    <div class="constellation-orbit">
      <div class="constellation-geometry" aria-hidden="true">
        <span class="constellation-star"></span><span class="constellation-star"></span>
        <span class="constellation-star"></span><span class="constellation-star"></span>
      </div>
      <div class="constellation-track">
        ${motifs.map(({ key, alt }, index) => `
          <div class="constellation-item" data-motif="${index}">
            <div class="motif-art motif-${key}" role="img" aria-label="${alt}"></div>
          </div>`).join('')}
      </div>
    </div>
    <div class="constellation-meaning" aria-live="polite" aria-atomic="true">
      <h3></h3><p></p>
    </div>
    <div class="constellation-controls">
      <button class="constellation-step" type="button" data-shift="-1" aria-label="Previous symbol">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12 11 5v14zm10 0 9-7v14z"/></svg>
      </button>
      <div class="constellation-pagination" role="group" aria-label="Choose a symbol">
        ${motifs.map(({ word, name }, index) => `
          <button class="constellation-point" type="button" data-destination="${index}" aria-label="${word}, ${name}"></button>`).join('')}
      </div>
      <button class="constellation-step" type="button" data-shift="1" aria-label="Next symbol">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 5v14l9-7zm10 0v14l9-7z"/></svg>
      </button>
    </div>`;

  const world = carousel.closest('.card-world');
  const heading = carousel.querySelector('.constellation-heading');
  const stage = carousel.querySelector('.constellation-orbit');
  const motifName = carousel.querySelector('.constellation-meaning h3');
  const motifMeaning = carousel.querySelector('.constellation-meaning p');
  const items = [...carousel.querySelectorAll('.constellation-item')];
  const points = [...carousel.querySelectorAll('.constellation-point')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = (index) => (index % motifs.length + motifs.length) % motifs.length;

  let activeIndex = 0;
  let angle = 0;
  let destination = 0;
  let motionFrame = 0;
  let gesture = null;

  function showMeaning(animate = false) {
    const { word, name, meaning } = motifs[activeIndex];
    heading.classList.toggle('is-changing', animate);
    heading.setAttribute('aria-label', word);
    heading.innerHTML = [...word].map((letter, index) =>
      `<span style="--constellation-order:${index}" aria-hidden="true">${letter}</span>`).join('');
    motifName.textContent = name;
    motifMeaning.textContent = meaning;

    items.forEach((item, index) => {
      const selected = index === activeIndex;
      item.classList.toggle('is-current', selected);
      item.setAttribute('aria-hidden', String(!selected));
    });
    points.forEach((point, index) => {
      if (index === activeIndex) point.setAttribute('aria-current', 'true');
      else point.removeAttribute('aria-current');
    });
  }

  // Project the four evenly spaced motifs onto a circular track in 3D.
  function drawOrbit(degrees) {
    angle = degrees;
    items.forEach((item, index) => {
      const turn = (index * 90 - degrees) * Math.PI / 180;
      const depth = Math.cos(turn);
      const opacity = depth >= 0 ? .48 + depth * .52 : .48 + depth * .4;

      item.style.setProperty('--orbit-sin', Math.sin(turn).toFixed(5));
      item.style.setProperty('--orbit-cos', depth.toFixed(5));
      item.style.setProperty('--orbit-opacity', opacity.toFixed(3));
      item.classList.toggle('is-away', depth < -.55);
    });
  }

  function animateOrbit() {
    cancelAnimationFrame(motionFrame);
    const startAngle = angle;
    if (reducedMotion.matches || Math.abs(destination - startAngle) < .01) {
      drawOrbit(destination);
      return;
    }

    const began = performance.now();
    const duration = Math.min(1100, Math.max(540, Math.abs(destination - startAngle) / 90 * 875));

    function rotate(now) {
      const progress = Math.min(1, (now - began) / duration);
      const eased = progress * progress * (3 - 2 * progress);
      drawOrbit(startAngle + (destination - startAngle) * eased);
      if (progress < 1) motionFrame = requestAnimationFrame(rotate);
    }

    motionFrame = requestAnimationFrame(rotate);
  }

  function moveBy(steps) {
    if (steps) {
      activeIndex = wrap(activeIndex + steps);
      destination += steps * 90;
      showMeaning(true);
    }
    animateOrbit();
  }

  function select(index) {
    const difference = wrap(index - activeIndex);
    moveBy(difference > motifs.length / 2 ? difference - motifs.length : difference);
  }

  function visible() {
    return !world.hidden && !world.inert;
  }

  carousel.addEventListener('click', (event) => {
    if (!visible()) return;
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-shift')) moveBy(Number(button.dataset.shift));
    if (button.hasAttribute('data-destination')) select(Number(button.dataset.destination));
  });

  world.addEventListener('keydown', (event) => {
    if (!visible() || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    switch (event.key) {
      case 'ArrowLeft': moveBy(-1); break;
      case 'ArrowRight': moveBy(1); break;
      case 'Home': select(0); break;
      case 'End': select(motifs.length - 1); break;
      default: return;
    }
    event.preventDefault();
  });

  stage.addEventListener('pointerdown', (event) => {
    if (!visible() || !event.isPrimary || event.button !== 0 || gesture) return;
    cancelAnimationFrame(motionFrame);
    const hit = event.target.closest('[data-motif]');
    gesture = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      angle,
      index: hit ? Number(hit.dataset.motif) : activeIndex,
      dragging: false,
    };
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', (event) => {
    if (gesture?.pointer !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.dragging && (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy))) return;

    gesture.dragging = true;
    stage.classList.add('is-dragging');
    if (!reducedMotion.matches) {
      const turn = dx / Math.max(130, stage.clientWidth * .42) * 90;
      drawOrbit(gesture.angle - Math.max(-115, Math.min(115, turn)));
    }
  });

  stage.addEventListener('pointerup', (event) => {
    if (gesture?.pointer !== event.pointerId) return;
    const { x, dragging, index } = gesture;
    const dx = event.clientX - x;
    gesture = null;
    stage.classList.remove('is-dragging');

    if (!dragging) select(index);
    else moveBy(Math.abs(dx) >= Math.min(62, stage.clientWidth * .115) ? -Math.sign(dx) : 0);
  });

  function cancelGesture(event) {
    if (gesture?.pointer !== event.pointerId) return;
    gesture = null;
    stage.classList.remove('is-dragging');
    animateOrbit();
  }

  stage.addEventListener('pointercancel', cancelGesture);
  stage.addEventListener('lostpointercapture', cancelGesture);

  world.addEventListener('cardworld:opening', () => {
    // Start loading the full-resolution motifs as the visitor opens the gallery.
    for (const { key } of motifs) {
      const image = new Image();
      image.src = `assets/motif-${key}.svg`;
      void image.decode().catch(() => {});
    }
  }, { once: true });

  world.addEventListener('cardworld:open', () => {
    cancelAnimationFrame(motionFrame);
    activeIndex = 0;
    destination = 0;
    drawOrbit(destination);
    showMeaning();
  });

  world.addEventListener('cardworld:close', () => {
    cancelAnimationFrame(motionFrame);
    gesture = null;
    stage.classList.remove('is-dragging');
  });

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) animateOrbit();
  });

  drawOrbit(angle);
  showMeaning();
})();

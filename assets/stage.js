// O palco e a viagem entre personagens.
// Avançar: quem sai passa pela câmera e quem chega vem do horizonte. Voltar inverte o caminho.
(() => {
  const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const TRACK = { period: 180, distance: 1080 }; // iguais aos valores de .sleepers em stage.css
  const TIME = { exit: 220, copy: 300, sky: 400, enter: 620, arrival: 700, travel: 1100, reduced: 150 };
  const FAR = 'scale(0.9)', NEAR = 'scale(1.08)', REST = 'scale(1)';
  const DEPTH_PX = 14;
  const DEPTH_EASE_MS = 140;
  const ARRIVED_KEY = 'hsr-arrived';

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  const firstVisitInSession = () => {
    try {
      if (sessionStorage.getItem(ARRIVED_KEY)) return false;
      sessionStorage.setItem(ARRIVED_KEY, '1');
      return true;
    } catch {
      return false; // armazenamento bloqueado: a página funciona sem a chegada animada
    }
  };

  // Profundidade: a arte acompanha o cursor com atraso. Só com mouse e sem movimento reduzido.
  const followPointer = (root, art) => {
    const state = { x: 0, y: 0, tx: 0, ty: 0, last: 0, frame: 0 };
    const step = now => {
      const k = 1 - Math.exp(-Math.min(now - state.last, 50) / DEPTH_EASE_MS);
      state.last = now;
      state.x += (state.tx - state.x) * k;
      state.y += (state.ty - state.y) * k;
      art.style.transform = `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, 0)`;
      const moving = Math.abs(state.tx - state.x) + Math.abs(state.ty - state.y) > 0.1;
      state.frame = moving ? requestAnimationFrame(step) : 0;
    };
    const aim = (tx, ty) => {
      state.tx = tx;
      state.ty = ty;
      if (state.frame) return;
      state.last = performance.now();
      state.frame = requestAnimationFrame(step);
    };
    root.addEventListener('pointermove', e => {
      if (!finePointer.matches || reducedMotion.matches || e.pointerType !== 'mouse') return;
      aim((0.5 - e.clientX / innerWidth) * 2 * DEPTH_PX, (0.5 - e.clientY / innerHeight) * DEPTH_PX);
    }, { passive: true });
    root.addEventListener('pointerleave', () => aim(0, 0));
  };

  const createStage = ({ root, sky, sleepers, art, copy, imgBase }) => {
    let shownSlug = null;
    let request = 0;

    const artUrl = (slug, kind) => `${imgBase}characters/${slug}_${kind}.webp`;

    const makeArt = slug => {
      const img = new Image(2048, 2048);
      img.alt = '';
      img.decoding = 'async';
      img.fetchPriority = 'high';
      img.src = artUrl(slug, 'full');
      return img;
    };

    const useSmallArt = (img, slug) => {
      img.classList.add('small');
      img.onerror = () => img.remove();
      img.src = artUrl(slug, 'card');
    };

    const travel = direction => {
      const { transform } = getComputedStyle(sleepers);
      const current = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
      const { from, to } = globalThis.HSR_LOGIC.trackTravel({ current, ...TRACK, direction });
      sleepers.getAnimations().forEach(a => a.cancel());
      sleepers.animate(
        [{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }],
        { duration: TIME.travel, easing: EASE_OUT },
      );
    };

    const leave = (img, direction) => {
      if (img.dataset.leaving) return;
      img.dataset.leaving = 'true';
      // Parte do valor que está na tela, para uma troca rápida não dar salto.
      const { opacity, transform } = getComputedStyle(img);
      const start = transform === 'none' ? REST : transform;
      const still = reducedMotion.matches;
      const end = still ? start : direction > 0 ? NEAR : FAR;
      const remove = () => img.remove();
      img.getAnimations().forEach(a => a.cancel());
      img.animate(
        [{ opacity, transform: start }, { opacity: 0, transform: end }],
        { duration: still ? TIME.reduced : TIME.exit, easing: EASE_OUT, fill: 'forwards' },
      ).finished.then(remove, remove);
    };

    const enter = (img, direction) => {
      art.append(img);
      const still = reducedMotion.matches;
      const start = still ? REST : direction > 0 ? FAR : NEAR;
      img.animate(
        [{ opacity: 0, transform: start }, { opacity: 1, transform: REST }],
        { duration: still ? TIME.reduced : TIME.enter, easing: EASE_OUT },
      );
    };

    const paintSky = (element, animate) => {
      const layer = document.createElement('div');
      layer.className = 'sky-layer';
      layer.dataset.el = element;
      if (!animate) { sky.replaceChildren(layer); return; }
      sky.append(layer);
      const dropOlder = () => { while (layer.previousSibling) layer.previousSibling.remove(); };
      layer.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: reducedMotion.matches ? TIME.reduced : TIME.sky, easing: 'ease',
      }).finished.then(dropOlder, dropOlder);
    };

    const enterCopy = () => {
      const still = reducedMotion.matches;
      copy.getAnimations().forEach(a => a.cancel());
      copy.animate(
        [{ opacity: 0, transform: still ? 'none' : 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
        { duration: still ? TIME.reduced : TIME.copy, easing: EASE_OUT },
      );
    };

    const placeNow = slug => {
      request += 1; // descarta uma arte que ainda esteja carregando
      const img = makeArt(slug);
      img.decoding = 'sync'; // pinta a arte no mesmo quadro do palco, em vez de um quadro vazio antes
      img.onerror = () => useSmallArt(img, slug);
      art.replaceChildren(img);
      return img;
    };

    // A imagem já começa visível: só a escala muda, para não atrasar o LCP.
    const arrive = img => {
      if (reducedMotion.matches || !firstVisitInSession()) return;
      travel(1);
      img.animate([{ transform: 'scale(1.03)' }, { transform: REST }], { duration: TIME.arrival, easing: EASE_OUT });
    };

    const travelTo = async (slug, direction) => {
      request += 1;
      const current = request;
      [...art.children].forEach(img => leave(img, direction));
      if (!reducedMotion.matches) travel(direction);
      const img = makeArt(slug);
      try {
        await img.decode();
      } catch {
        useSmallArt(img, slug); // arte grande indisponível: espera o retrato menor
        try {
          await img.decode();
        } catch {
          return; // sem nenhuma imagem, o palco mostra só os trilhos e a estrela
        }
      }
      if (current === request) enter(img, direction);
    };

    const show = ({ slug, element, copyHtml, direction = 1, animate = false }) => {
      const first = shownSlug === null;
      const changed = slug !== shownSlug;
      shownSlug = slug;
      copy.innerHTML = copyHtml;
      if (!changed) return;

      const moves = animate && !first;
      paintSky(element, moves);
      if (moves) {
        enterCopy();
        travelTo(slug, direction);
        return;
      }
      const img = placeNow(slug);
      if (first) arrive(img);
    };

    const preload = slug => { if (slug !== shownSlug) makeArt(slug); };

    followPointer(root, art);
    return { show, preload };
  };

  globalThis.HSR_STAGE = { createStage };
})();

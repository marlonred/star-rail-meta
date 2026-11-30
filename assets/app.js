// Monta as telas a partir de data.js e news.js e cuida da navegação por hash:
// #tier, #builds, #fontes e #b-<slug>.
(() => {
  const L = globalThis.HSR_LOGIC;
  const { esc } = L;
  const D = window.HSR_DATA, N = window.HSR_NEWS || {};
  const $ = selector => document.querySelector(selector);
  if (!D) {
    $('#stamp').textContent = 'Não foi possível carregar data.js. Rode a atualização e recarregue a página.';
    return;
  }

  const BUILD_TIERS = ['T0', 'T0.5', 'T1', 'T1.5'];
  const POINTER_WINDOW_MS = 400;
  const PRYDWEN = 'https://www.prydwen.gg/star-rail/characters/';
  const SITE = 'Star Rail Meta';

  const tiers = D.tiers || [];
  const source = { name: 'Prydwen.gg', tierList: 'https://www.prydwen.gg/star-rail/tier-list', tierUpdated: '', ...D.source };
  const places = L.placements(tiers);
  const placesOf = slug => places.get(slug) || [];
  const chars = L.normalizeChars(D.chars);
  const names = new Map(Object.entries(D.names || {}));
  const charOf = slug => chars.get(slug) || null;
  const titleCase = slug => slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const nameOf = slug => names.get(slug) || titleCase(slug);
  const elementOf = slug => charOf(slug)?.element || '';
  const image = (folder, file) => esc(`${D.imgBase}${folder}/${file}.webp`);
  const external = url => `href="${esc(L.safeUrl(url))}" target="_blank" rel="noopener"`;
  const linkTo = slug => (charOf(slug) ? `href="#b-${esc(slug)}"` : `${external(PRYDWEN + slug)} title="Abre o guia no Prydwen"`);
  const pad = n => String(n).padStart(2, '0');
  const now = new Date();
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  // Imagem que falha some, mas mantém o espaço. O evento de erro não sobe, por isso a captura.
  document.addEventListener('error', e => {
    if (e.target instanceof HTMLImageElement && !e.target.closest('#art')) e.target.style.visibility = 'hidden';
  }, true);

  // ---------- Peças ----------
  const face = (slug, { tall = false, note = '' } = {}) => {
    const [kind, w, h] = tall ? ['card', 374, 512] : ['icon', 160, 160];
    return `<a class="face${tall ? ' tall' : ''}" data-el="${esc(elementOf(slug))}" ${linkTo(slug)}>
      <span class="pic"><img src="${image('characters', `${slug}_${kind}`)}" width="${w}" height="${h}" alt="" loading="lazy"></span>
      <span class="name">${esc(nameOf(slug))}</span>${note ? `<small>${esc(note)}</small>` : ''}</a>`;
  };
  const mini = slug => `<a class="mini" ${linkTo(slug)}>
    <img src="${image('characters', `${slug}_icon`)}" width="28" height="28" alt="" loading="lazy">${esc(nameOf(slug))}</a>`;

  // ---------- Palco ----------
  const stage = globalThis.HSR_STAGE.createStage({
    root: $('#stage'), sky: $('#sky'), sleepers: $('#sleepers'), art: $('#art'), copy: $('#copy'), imgBase: D.imgBase,
  });
  const nameLength = name => (name.length <= 8 ? 's' : name.length <= 14 ? 'm' : 'l');

  const stageCopy = (slug, mode) => {
    const c = charOf(slug), name = nameOf(slug);
    const facts = c ? [c.rarity.replace('-star', '★'), L.EL_PT[c.element] || c.element, c.path].filter(Boolean).join(', ') : '';
    const ranks = placesOf(slug).map(p => `<li><b>${esc(p.tier)}</b> ${esc(L.ROLE_PT[p.role] || p.role)}</li>`).join('');
    const guide = `<a class="quiet" ${external(PRYDWEN + slug)}>Guia completo no Prydwen</a>`;
    const homeAction = c ? `<a class="btn" href="#b-${esc(slug)}">Ver build</a>` : guide;
    const actions = mode === 'build' ? `<a class="btn" href="#builds">Todos os personagens</a>${guide}` : homeAction;
    return `<h1 id="stage-name" tabindex="-1" data-len="${nameLength(name)}">${esc(name)}</h1>
      ${facts ? `<p class="facts">${esc(facts)}</p>` : ''}
      ${ranks ? `<ul class="ranks">${ranks}</ul>` : ''}
      <div class="actions">${actions}</div>`;
  };

  // ---------- Estações (banners) ----------
  const banners = L.normalizeBanners(N.banners);
  const stops = banners.flatMap((b, phase) => b.featured.map(slug => ({ slug, phase })));
  const [fallbackSlug = ''] = chars.keys();
  let stopIndex = Math.max(0, stops.findIndex(s => s.phase === L.activePhase(banners, today)));
  const homeSlug = () => stops[stopIndex]?.slug || fallbackSlug;

  const showStage = (slug, mode, motion) => {
    $('#stage').dataset.mode = mode;
    $('#stations').hidden = mode !== 'home' || !stops.length;
    stage.show({ slug, element: elementOf(slug), copyHtml: stageCopy(slug, mode), ...motion });
  };

  const stopButton = (slug, i) => `<button class="stop" type="button" data-stop="${i}" data-el="${esc(elementOf(slug))}"
    aria-label="${esc(nameOf(slug))}" title="${esc(nameOf(slug))}">
    <img src="${image('characters', `${slug}_icon`)}" width="160" height="160" alt=""></button>`;
  $('#stations').innerHTML = banners.map((b, phase) => `<div class="phase">
    <p><b>${esc(b.phase)}</b>${esc(L.phaseStatus(b, today))}</p>
    <div class="stops">${stops.map((s, i) => (s.phase === phase ? stopButton(s.slug, i) : '')).join('')}</div>
  </div>`).join('');

  const stopButtons = [...document.querySelectorAll('[data-stop]')];
  const markStop = () => stopButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === stopIndex)));
  const goToStop = (i, animate) => {
    if (i === stopIndex) return;
    const direction = i > stopIndex ? 1 : -1;
    stopIndex = i;
    markStop();
    showStage(homeSlug(), 'home', { direction, animate });
    $('#announce').textContent = nameOf(homeSlug()); // o foco fica na estação; isto avisa leitores de tela
  };
  stopButtons.forEach((button, i) => {
    button.addEventListener('click', e => goToStop(i, e.detail > 0));
    button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') stage.preload(stops[i].slug); });
  });
  markStop();

  // ---------- Tier list ----------
  const isMinor = t => !BUILD_TIERS.includes(t.tier);
  const tierSection = (t, rank) => {
    const minor = isMinor(t);
    const item = slug => `<li>${minor ? mini(slug) : face(slug, { tall: rank === 0 })}</li>`;
    const lane = role => {
      const slugs = t.roles[role] || [];
      return `<div class="lane">${slugs.length ? `<h4>${L.ROLE_PT[role]}</h4><ul class="faces">${slugs.map(item).join('')}</ul>` : ''}</div>`;
    };
    return `<section class="tier${minor ? ' minor' : ''}" data-rank="${rank}" aria-label="${esc(t.tier)}">
      <h3>${esc(t.tier)}</h3><div class="lanes">${L.ROLES.map(lane).join('')}</div></section>`;
  };
  const firstMinor = tiers.findIndex(isMinor);
  const minorNote = '<p class="minor-note">Nos tiers abaixo, quem não tem build aqui abre direto no guia do Prydwen.</p>';
  $('#tiers').innerHTML = `<div class="role-head" aria-hidden="true"><div>${L.ROLES.map(r => `<span>${L.ROLE_PT[r]}</span>`).join('')}</div></div>`
    + tiers.map((t, i) => (i === firstMinor ? minorNote : '') + tierSection(t, i)).join('');

  // ---------- Notas do patch ----------
  if (N.patch) {
    const list = items => `<ul>${items.map(text => `<li>${esc(text)}</li>`).join('')}</ul>`;
    const title = `Versão ${N.patch}${N.patchName ? `: ${N.patchName}` : ''}`;
    $('#news').innerHTML = `<h2>${esc(title)}</h2>
      <p class="summary">${esc(N.summary)}</p>
      <div>${N.consensus?.length ? `<h3>O que as listas mostram</h3>${list(N.consensus)}` : ''}
      ${banners.length ? `<h3>Banners</h3>${list(banners.map(b => `${b.phase}: ${b.note}`))}` : ''}</div>`;
  }

  // ---------- Lista de builds ----------
  const tierOrder = tiers.map(t => t.tier);
  const bestTier = slug => placesOf(slug)[0]?.tier || '';
  const tierIndex = slug => {
    const i = tierOrder.indexOf(bestTier(slug));
    return i < 0 ? tierOrder.length : i;
  };
  const built = [...chars.keys()]
    .sort((a, b) => tierIndex(a) - tierIndex(b) || nameOf(a).localeCompare(nameOf(b)));
  const fillSelect = (select, key, label = v => v) => {
    const values = [...new Set(built.map(s => charOf(s)[key]).filter(Boolean))].sort();
    select.insertAdjacentHTML('beforeend', values.map(v => `<option value="${esc(v)}">${esc(label(v))}</option>`).join(''));
  };
  fillSelect($('#f-el'), 'element', v => L.EL_PT[v] || v);
  fillSelect($('#f-path'), 'path');

  const renderRoster = () => {
    const query = $('#q').value.trim().toLowerCase(), element = $('#f-el').value, path = $('#f-path').value;
    const found = built.filter(s => nameOf(s).toLowerCase().includes(query)
      && (!element || charOf(s).element === element) && (!path || charOf(s).path === path));
    $('#count').textContent = found.length === 1 ? '1 personagem' : `${found.length} personagens`;
    $('#roster').innerHTML = found.map(s => `<li>${face(s, { tall: true, note: bestTier(s) })}</li>`).join('')
      || '<li class="none">Nenhum personagem com esses filtros. Tente outro nome, elemento ou caminho.</li>';
  };
  ['#q', '#f-el', '#f-path'].forEach(id => $(id).addEventListener('input', renderRoster));
  renderRoster();

  // ---------- Build ----------
  const NO_DATA = 'Sem recomendação no momento.';
  const gearRow = (row, folder) => {
    const label = L.gearLabel(row), [main] = row.items;
    return `<li><img src="${image(folder, main.img || L.slugify(main.n))}" width="96" height="96" alt="" loading="lazy">
      <span>${esc(label.name)}${label.rank ? ` <span class="rank">${esc(label.rank)}</span>` : ''}${label.note ? `<small>${esc(label.note)}</small>` : ''}</span>
      <span class="pct">${esc(row.pct)}</span></li>`;
  };
  const gearList = (rows, folder) => (rows.length
    ? `<ol class="gear">${rows.map(row => gearRow(row, folder)).join('')}</ol>`
    : `<p>${NO_DATA}</p>`);
  const slotRow = ([slot, value]) => `<div><dt>${esc(L.SLOT_PT[slot] || slot)}</dt><dd>${L.priority(value, L.STAT_PT)}</dd></div>`;
  const teamItem = team => `<li><ul class="train">${team.map(s => `<li>${face(s, { tall: true })}</li>`).join('')}</ul></li>`;

  const buildHtml = c => `<div class="build">
    <div class="stack">
      <section><h2>Cones de luz</h2>${gearList(c.lc, 'light-cones')}</section>
      <section><h2>Relíquias</h2>${gearList(c.relics, 'relics')}</section>
      <section><h2>Ornamentos planares</h2>${gearList(c.planars, 'relics')}</section>
    </div>
    <div class="stack">
      <section><h2>Status principais</h2><dl class="slots">${Object.entries(c.main).map(slotRow).join('')}</dl></section>
      <section><h2>Substatus</h2><p class="chain">${L.priority(c.subs, L.STAT_PT) || NO_DATA}</p></section>
      <section><h2>Prioridade de traços</h2><p class="chain">${L.priority(c.skills, L.SKILL_PT) || NO_DATA}</p></section>
    </div>
    ${c.teams.length ? `<section class="teams"><h2>Melhores times</h2><ol>${c.teams.map(teamItem).join('')}</ol></section>` : ''}
    ${c.updated ? `<p class="updated">Guia atualizado no Prydwen em ${esc(c.updated)}</p>` : ''}
  </div>`;

  const renderDetail = slug => {
    const c = charOf(slug);
    $('#detail').innerHTML = c ? buildHtml(c)
      : '<p class="empty">Ainda não há build deste personagem aqui. As builds cobrem de T0 a T1.5. O link acima abre a página dele no Prydwen.</p>';
  };

  // ---------- Fontes e rodapé ----------
  $('#refs').innerHTML = (N.refs || []).map(r => `<li><a ${external(r.url)}><b>${esc(r.name)}</b><small>${esc(r.note)}</small></a></li>`).join('');
  const generated = new Date(D.generated);
  const time = generated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const tierDate = source.tierUpdated ? `. Tier list do ${source.name}: ${source.tierUpdated.replace(/\//g, ' ')}` : '';
  $('#stamp').textContent = `Atualizado em ${generated.toLocaleDateString('pt-BR')} às ${time}${tierDate}`;
  $('#foot').innerHTML = `Dados do <a ${external(source.tierList)}>${esc(source.name)}</a>. Imagens © HoYoverse, via CDN do Prydwen. Fan app sem fins comerciais.`;

  // ---------- Navegação ----------
  const HEADING = { tier: '#stage-name', build: '#stage-name', builds: '#builds-title', fontes: '#fontes-title' };
  const TITLE = { tier: SITE, builds: `Builds | ${SITE}`, fontes: `Fontes | ${SITE}` };
  const scrollByRoute = new Map();
  let currentKey = null;
  let lastPointerClick = -Infinity;
  // Teclado e botão voltar trocam de tela sem animação. Só o clique com ponteiro viaja.
  document.addEventListener('click', e => { if (e.detail > 0) lastPointerClick = performance.now(); }, true);

  const markNav = view => {
    const section = view === 'build' ? 'builds' : view;
    document.querySelectorAll('[data-nav]').forEach(a => {
      if (a.dataset.nav === section) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  };

  const render = () => {
    const { view, slug } = L.parseRoute(location.hash);
    const key = slug ? `b-${slug}` : view;
    const initial = currentKey === null;
    const animate = performance.now() - lastPointerClick < POINTER_WINDOW_MS;
    if (!initial) scrollByRoute.set(currentKey, scrollY);
    currentKey = key;

    document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== `view-${view}`; });
    markNav(view);
    $('#stage').hidden = view !== 'tier' && view !== 'build';
    if (view === 'build') {
      renderDetail(slug);
      showStage(slug, 'build', { direction: 1, animate });
    } else if (view === 'tier') {
      showStage(homeSlug(), 'home', { direction: -1, animate });
    }
    document.title = slug ? `${nameOf(slug)} | ${SITE}` : TITLE[view];

    if (initial) return;
    // Voltar para uma lista devolve a pessoa ao ponto em que ela estava.
    scrollTo(0, view === 'build' ? 0 : scrollByRoute.get(key) || 0);
    $(HEADING[view]).focus({ preventScroll: true });
  };

  history.scrollRestoration = 'manual';
  addEventListener('hashchange', render);
  $('#skip').addEventListener('click', () => $('.view:not([hidden])')?.focus());
  render();
})();

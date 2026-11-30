// Regras sem DOM: traduções, rotas, fases de banner e posição dos trilhos.
// Script clássico (não é módulo) para o index.html continuar abrindo com duplo clique.
(() => {
  const DAY_MS = 86400000;
  const SLUG = /^[a-z0-9-]+$/;

  const ROLES = ['DPS', 'AMPLIFIER', 'SUPPORT DPS', 'SUSTAIN'];
  const ROLE_PT = { 'DPS': 'DPS', 'SUPPORT DPS': 'DPS de suporte', 'AMPLIFIER': 'Amplificador', 'SUSTAIN': 'Sustentação' };
  const EL_PT = { Physical: 'Físico', Fire: 'Fogo', Ice: 'Gelo', Lightning: 'Raio', Wind: 'Vento', Quantum: 'Quântico', Imaginary: 'Imaginário' };
  const SLOT_PT = { 'Body': 'Corpo', 'Feet': 'Pés', 'Planar Sphere': 'Esfera Planar', 'Link Rope': 'Corda de Ligação' };
  const STAT_PT = [
    [/CRIT Rate|CRIT RATE%?|Crit Rate/g, 'Taxa CRIT'], [/CRIT DMG%?|Crit DMG/g, 'Dano CRIT'],
    [/Energy Regen Rate/g, 'Regen. de Energia'], [/Effect Hit Rate|EHR%?/g, 'Acerto de Efeito'], [/Effect RES|EFF RES%?/g, 'RES a Efeito'],
    [/Break Effect%?|BREAK%/g, 'Efeito de Quebra'], [/Outgoing Healing/g, 'Cura Realizada'], [/Speed|SPD/g, 'VEL'],
    [/(\w+) DMG/g, (m, e) => 'Dano ' + (EL_PT[e] || e)], [/ATK%/g, 'ATQ%'], [/\bATK\b/g, 'ATQ'], [/\bHP\b/g, 'PV'],
    [/Anything/g, 'Qualquer'], [/Defensive Stats/g, 'status defensivos'], [/until|Until|untill/g, 'até'], [/as much as possible/gi, 'o máximo possível'],
    [/desired (speed build|breakpoint|goal)/gi, 'a meta desejada'], [/in combat/g, 'em combate'], [/with buffs/g, 'com buffs'],
    [/after team buffs/g, 'após buffs do time'], [/if using/g, 'se usar'], [/Less than/g, 'menos de'], [/if needed/g, 'se necessário'],
    [/ or more/g, ' ou mais'], [/\bOR\b/g, 'OU'], [/ or /g, ' ou '], [/If Desired/g, 'se quiser'], [/aim for/g, 'mire em'], [/Best/g, 'Melhor'], [/then equal/g, 'depois igual'],
  ];
  const SKILL_PT = [
    [/Elation Skill/g, 'Hab. Elation'], [/Memosprite Skill|Memo Skill|M\.Skill/g, 'Hab. do Memoespírito'],
    [/Memosprite Talent|Memo Talent|M\.Talent/g, 'Talento do Memoespírito'], [/Ultimate|\bUlt\b/g, 'Suprema'],
    [/Skill/g, 'Habilidade'], [/Talent/g, 'Talento'], [/Basic ATK|Basic/g, 'Ataque Básico'],
    [/Healing Focus/g, 'foco em cura'], [/DPS Focus/g, 'foco em dano'], [/ or /g, ' ou '],
  ];

  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ENTITIES[c]);
  const translate = (s, rules) => rules.reduce((text, [re, to]) => text.replace(re, to), s || '');
  const priority = (s, rules) => esc(translate(s, rules))
    .replace(/(&gt;&gt;&gt;|&gt;=|&gt;|=|\/)/g, '<span class="op">$1</span>');
  const slugify = n => n.toLowerCase().replace(/['’".,!?:]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // Os dados mudam todo dia sem revisão: campos ausentes viram valores vazios logo na entrada.
  const safeUrl = url => (/^https?:\/\//i.test(url) ? url : '');
  const normalizeBanners = banners => (banners || []).map(b => ({ ...b, featured: b.featured || [] }));
  const gearRows = rows => (rows || []).filter(row => row.items?.length);
  const normalizeChar = c => ({
    rarity: '', element: '', path: '', subs: '', skills: '', ...c,
    lc: gearRows(c.lc), relics: gearRows(c.relics), planars: gearRows(c.planars),
    main: c.main || {}, teams: c.teams || [],
  });
  const normalizeChars = chars => new Map(Object.entries(chars || {})
    .filter(([, c]) => c && !c.error).map(([slug, c]) => [slug, normalizeChar(c)]));

  // Datas no formato AAAA-MM-DD podem ser comparadas como texto.
  const hasStarted = (phase, today) => !phase.from || phase.from <= today;
  const hasEnded = (phase, today) => Boolean(phase.until) && phase.until < today;
  const activePhase = (banners, today) =>
    Math.max(0, banners.findLastIndex(b => hasStarted(b, today) && !hasEnded(b, today)));

  const shortDate = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const phaseStatus = (phase, today) => {
    if (!hasStarted(phase, today)) return `Começa em ${shortDate(phase.from)}`;
    if (!phase.until) return phase.from ? `No ar desde ${shortDate(phase.from)}` : '';
    if (hasEnded(phase, today)) return `Encerrada em ${shortDate(phase.until)}`;
    const days = Math.round((Date.parse(phase.until) - Date.parse(today)) / DAY_MS);
    if (days === 0) return 'Termina hoje';
    return `Até ${shortDate(phase.until)}, ${days === 1 ? 'falta 1 dia' : `faltam ${days} dias`}`;
  };

  const placements = tiers => {
    const all = tiers.flatMap(t => Object.entries(t.roles)
      .flatMap(([role, slugs]) => slugs.map(slug => ({ slug, tier: t.tier, role }))));
    return new Map([...new Set(all.map(p => p.slug))].map(slug =>
      [slug, all.filter(p => p.slug === slug).map(({ tier, role }) => ({ tier, role }))]));
  };

  const parseRoute = hash => {
    const h = hash.replace(/^#/, '');
    if (h.startsWith('b-') && SLUG.test(h.slice(2))) return { view: 'build', slug: h.slice(2) };
    return { view: h === 'builds' || h === 'fontes' ? h : 'tier' };
  };

  // Os dormentes se repetem a cada `period`. Partir da mesma fração de período
  // em que eles estão agora deixa a troca no meio da viagem sem salto.
  const trackTravel = ({ current, period, distance, direction }) => {
    const offset = ((current % period) + period) % period;
    return direction > 0 ? { from: offset, to: distance } : { from: distance - period + offset, to: 0 };
  };

  const gearLabel = row => {
    const [main] = row.items;
    const rank = main.s || '';
    const flexAt = row.items.findIndex(item => item.n === 'Flex');
    if (row.flex && flexAt > 0) {
      const others = row.items.slice(flexAt + 1).map(item => item.n).join(', ');
      return { name: `2 peças de ${main.n}`, rank, note: others ? `Mais 2 peças de: ${others}` : '' };
    }
    return { name: row.items.map(item => item.n).join(' + '), rank, note: '' };
  };

  globalThis.HSR_LOGIC = {
    ROLES, ROLE_PT, EL_PT, SLOT_PT, STAT_PT, SKILL_PT,
    esc, priority, slugify, safeUrl, normalizeBanners, normalizeChars, activePhase, phaseStatus, placements, parseRoute, trackTravel, gearLabel,
  };
})();

// Rode com: node --test tests/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
require('../assets/logic.js');
const L = globalThis.HSR_LOGIC;

const BANNERS = [
  { phase: 'Fase 1', until: '2026-12-02', featured: ['aha'] },
  { phase: 'Fase 2', from: '2026-12-02', featured: ['acheron'] },
];

test('activePhase escolhe a fase em andamento', () => {
  assert.equal(L.activePhase(BANNERS, '2026-11-29'), 0);
});

test('activePhase passa para a próxima fase no dia em que ela começa', () => {
  assert.equal(L.activePhase(BANNERS, '2026-12-02'), 1);
  assert.equal(L.activePhase(BANNERS, '2026-12-10'), 1);
});

test('activePhase devolve 0 quando nenhuma fase está no ar ou a lista está vazia', () => {
  assert.equal(L.activePhase([{ from: '2027-01-01' }], '2026-11-29'), 0);
  assert.equal(L.activePhase([], '2026-11-29'), 0);
});

test('phaseStatus descreve prazo, último dia, início futuro e fim', () => {
  assert.equal(L.phaseStatus(BANNERS[0], '2026-11-29'), 'Até 02/12, faltam 3 dias');
  assert.equal(L.phaseStatus(BANNERS[0], '2026-12-01'), 'Até 02/12, falta 1 dia');
  assert.equal(L.phaseStatus(BANNERS[0], '2026-12-02'), 'Termina hoje');
  assert.equal(L.phaseStatus(BANNERS[0], '2026-12-03'), 'Encerrada em 02/12');
  assert.equal(L.phaseStatus(BANNERS[1], '2026-11-29'), 'Começa em 02/12');
  assert.equal(L.phaseStatus(BANNERS[1], '2026-12-05'), 'No ar desde 02/12');
});

test('placements guarda todas as funções de um personagem', () => {
  const tiers = [
    { tier: 'T0', roles: { DPS: ['sparxie'], 'SUPPORT DPS': ['sparxie'] } },
    { tier: 'T1', roles: { DPS: ['blade'] } },
  ];
  const map = L.placements(tiers);
  assert.deepEqual(map.get('sparxie'), [{ tier: 'T0', role: 'DPS' }, { tier: 'T0', role: 'SUPPORT DPS' }]);
  assert.equal(map.get('blade').length, 1);
  assert.equal(map.get('constructor'), undefined);
});

test('parseRoute entende os links existentes', () => {
  assert.deepEqual(L.parseRoute(''), { view: 'tier' });
  assert.deepEqual(L.parseRoute('#tier'), { view: 'tier' });
  assert.deepEqual(L.parseRoute('#builds'), { view: 'builds' });
  assert.deepEqual(L.parseRoute('#fontes'), { view: 'fontes' });
  assert.deepEqual(L.parseRoute('#b-silver-wolf-lv-999'), { view: 'build', slug: 'silver-wolf-lv-999' });
});

test('parseRoute recusa slug com caracteres fora do padrão', () => {
  assert.deepEqual(L.parseRoute('#b-"><img src=x>'), { view: 'tier' });
  assert.deepEqual(L.parseRoute('#b-'), { view: 'tier' });
});

test('trackTravel avança a partir da posição atual sem salto visual', () => {
  const t = L.trackTravel({ current: 250, period: 100, distance: 600, direction: 1 });
  assert.deepEqual(t, { from: 50, to: 600 });
  assert.equal(Math.abs((t.from - 250) % 100), 0);
});

test('trackTravel recua quando a direção é negativa e termina em repouso', () => {
  const t = L.trackTravel({ current: 250, period: 100, distance: 600, direction: -1 });
  assert.deepEqual(t, { from: 550, to: 0 });
  assert.equal(Math.abs((t.from - 250) % 100), 0);
});

test('gearLabel trata conjunto único, combinado e flexível', () => {
  assert.deepEqual(L.gearLabel({ items: [{ n: 'A', s: 'S1' }] }), { name: 'A', rank: 'S1', note: '' });
  assert.equal(L.gearLabel({ items: [{ n: 'A' }, { n: 'B' }] }).name, 'A + B');
  assert.deepEqual(
    L.gearLabel({ flex: true, items: [{ n: 'A' }, { n: 'Flex' }, { n: 'B' }, { n: 'C' }] }),
    { name: '2 peças de A', rank: '', note: 'Mais 2 peças de: B, C' },
  );
});

test('esc neutraliza HTML e aceita valores ausentes', () => {
  assert.equal(L.esc('<a "b">'), '&lt;a &quot;b&quot;&gt;');
  assert.equal(L.esc(undefined), '');
});

test('priority traduz e destaca operadores sem abrir espaço para HTML', () => {
  const html = L.priority('CRIT Rate > ATK%<b>', L.STAT_PT);
  assert.match(html, /Taxa CRIT <span class="op">&gt;<\/span> ATQ%/);
  assert.doesNotMatch(html, /<b>/);
});

test('slugify segue o padrão de nomes do Prydwen', () => {
  assert.equal(L.slugify("Sacerdos' Relived Ordeal"), 'sacerdos-relived-ordeal');
});

test('normalizeBanners aceita lista ausente e fase sem featured', () => {
  assert.deepEqual(L.normalizeBanners(undefined), []);
  assert.deepEqual(L.normalizeBanners([{ phase: 'Fase 1' }]), [{ phase: 'Fase 1', featured: [] }]);
});

test('normalizeChars preenche campos ausentes e descarta personagens com erro', () => {
  const chars = L.normalizeChars({ aha: { name: 'Aha' }, quebrado: { error: 'falhou' } });
  assert.equal(chars.has('quebrado'), false);
  assert.deepEqual(chars.get('aha'), {
    rarity: '', element: '', path: '', subs: '', skills: '', name: 'Aha',
    lc: [], relics: [], planars: [], main: {}, teams: [],
  });
});

test('normalizeChars descarta linhas de equipamento sem itens e não altera a entrada', () => {
  const input = { aha: { lc: [{ items: [] }, {}, { items: [{ n: 'A' }] }] } };
  assert.deepEqual(L.normalizeChars(input).get('aha').lc, [{ items: [{ n: 'A' }] }]);
  assert.equal(input.aha.lc.length, 3);
});

test('safeUrl aceita só endereços http e https', () => {
  assert.equal(L.safeUrl('https://www.prydwen.gg/'), 'https://www.prydwen.gg/');
  assert.equal(L.safeUrl('javascript:alert(1)'), '');
  assert.equal(L.safeUrl(undefined), '');
});

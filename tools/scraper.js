// Coletor de dados do Prydwen.gg para o app "Star Rail Meta".
// Uso: abra https://www.prydwen.gg/star-rail/tier-list no navegador embutido e
// execute este arquivo inteiro no console da página (javascript_tool).
// Resultado: window.__HSR_JS contém o texto completo de data.js, a expressão
// final devolve um resumo e aparece um botão amarelo "COPIAR DADOS HSR".
// Clique nele (clique real, não via script) e grave a área de transferência:
//   tools\save-clipboard.ps1
// O CSP do Prydwen bloqueia envio direto para localhost, por isso a área de transferência.
await (async () => {
  const BASE = 'https://cdn.prydwen.gg/images/honkai-star-rail/';
  const parse = (h) => new DOMParser().parseFromString(h, 'text/html');
  const leafs = (d, e) => { const o = []; const w = d.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const s = n.textContent.trim(); if (s) o.push(s); } return o; };

  // 1) Tier list (Memory of Chaos, padrão do Prydwen)
  const tdoc = parse(await (await fetch('/star-rail/tier-list')).text());
  const tierUpdated = (tdoc.body.textContent.match(/Last updated:\s*([0-9]{1,2}\/[A-Za-z]+\/[0-9]{4})/) || [])[1] || '';
  const tiers = [...tdoc.querySelectorAll('.custom-tier')].map(r => {
    const t = r.querySelector('[class*="tier-rating"]').textContent.trim();
    let role = ''; const roles = {};
    const w = tdoc.createTreeWalker(r, NodeFilter.SHOW_ELEMENT); let n;
    while ((n = w.nextNode())) {
      const tx = (n.textContent || '').trim().toUpperCase().replace(/\s+/g, ' ');
      if (tx.length < 16 && /^(DPS|SUPPORT DPS|AMPLIFIER|SUSTAIN)$/.test(tx)) role = tx;
      if (n.tagName === 'A' && /\/characters\//.test(n.getAttribute('href') || '')) {
        const slug = n.getAttribute('href').split('/').pop();
        (roles[role] = roles[role] || []);
        if (!roles[role].includes(slug)) roles[role].push(slug);
      }
    }
    return { tier: t, roles };
  }).filter((x, i, a) => a.findIndex(y => y.tier === x.tier) === i);

  // 2) Builds dos personagens de T0 até T1.5
  const top = tiers.filter(t => ['T0', 'T0.5', 'T1', 'T1.5'].includes(t.tier));
  const slugs = [...new Set(top.flatMap(t => Object.values(t.roles).flat()))];
  const rows = (tb, n) => [...tb.querySelectorAll('tbody tr')].slice(0, n).map(r => {
    const items = [...r.querySelectorAll('.hsr-gear-item')].map(g => ({
      n: g.querySelector('.hsr-gear-name')?.textContent.trim(),
      img: (g.querySelector('img')?.getAttribute('src') || '').replace(BASE, ''),
      s: g.querySelector('.hsr-gear-badge')?.textContent.trim() || undefined,
    }));
    const pct = r.querySelector('.percent-cell')?.textContent.trim();
    const flex = r.textContent.includes('Flex');
    return { items, pct: pct || undefined, flex: flex || undefined };
  });
  const chars = {};
  await Promise.all(slugs.map(async s => {
    try {
      const d = parse(await (await fetch('/star-rail/characters/' + s)).text());
      const h1 = d.querySelector('h1');
      const meta = leafs(d, h1.parentElement.parentElement);
      const val = (k) => { const i = meta.indexOf(k); return i >= 0 ? meta[i + 1] : ''; };
      const cards = [...d.querySelectorAll('section.hsr-build-card')];
      const lc = cards.find(c => c.classList.contains('hsr-light-cone-card'));
      const rel = cards.filter(c => c.classList.contains('hsr-relic-card'));
      const ms = cards.find(c => c.classList.contains('hsr-main-stats-card'));
      const inv = cards.find(c => c.classList.contains('hsr-investment-card'));
      const msL = ms ? leafs(d, ms).slice(2) : [];
      const main = {};
      ['Body', 'Feet', 'Planar Sphere', 'Link Rope'].forEach((k, i, arr) => {
        const a = msL.indexOf(k); if (a < 0) return;
        const b = i + 1 < arr.length ? msL.indexOf(arr[i + 1]) : msL.length;
        main[k] = msL.slice(a + 1, b < 0 ? msL.length : b).join(' ');
      });
      const ivL = inv ? leafs(d, inv) : [];
      const si = ivL.indexOf('Sub Stats'), ki = ivL.indexOf('Skills');
      // só a cadeia de prioridade e metas curtas (descarta parágrafos explicativos)
      const subs = si >= 0 ? ivL.slice(si + 1, ki > si ? ki : undefined).filter(x => x.length <= 45).join(' ').replace(/\s+:\s+/g, ': ') : '';
      const skills = ki >= 0 ? ivL.slice(ki + 1).join(' ') : '';
      const teamTb = [...d.querySelectorAll('table')].find(t => t.querySelector('.lineup'));
      const teams = teamTb ? [...teamTb.querySelectorAll('tbody tr')].slice(0, 3).map(r =>
        [...r.querySelectorAll('.portrait')].map(a => a.getAttribute('href').split('/').pop())) : [];
      const names = {};
      d.querySelectorAll('.portrait').forEach(a => { const im = a.querySelector('img'); if (im) names[a.getAttribute('href').split('/').pop()] = im.getAttribute('alt'); });
      chars[s] = {
        name: h1.textContent.replace(' Build and Guide', '').trim(),
        rarity: meta.find(x => /star$/.test(x)) || '',
        element: meta[meta.findIndex(x => /star$/.test(x)) + 1] || '',
        path: meta[meta.findIndex(x => /star$/.test(x)) + 2] || '',
        release: val('Release Date'), faction: val('Faction'), updated: val('Last updated:'),
        lc: lc ? rows(lc.querySelector('table'), 4) : [],
        relics: rel[0] ? rows(rel[0].querySelector('table'), 3) : [],
        planars: rel[1] ? rows(rel[1].querySelector('table'), 2) : [],
        main, subs, skills, teams, names,
      };
    } catch (e) { chars[s] = { error: String(e) }; }
  }));

  // nomes de todos os personagens citados (tier list + times)
  const names = {};
  Object.values(chars).forEach(c => Object.assign(names, c.names || {}));
  Object.entries(chars).forEach(([k, c]) => { if (c.name) names[k] = c.name; delete c.names; });

  // imagens de cones/relíquias seguem o nome; só guarda img quando difere
  const slugify = n => n.toLowerCase().replace(/['’".,!?:]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  Object.values(chars).forEach(c => ['lc', 'relics', 'planars'].forEach(k => (c[k] || []).forEach(r => r.items.forEach(it => {
    const f = (it.img || '').replace(/^(light-cones|relics)\//, '').replace('.webp', '');
    if (!f || f === slugify(it.n)) delete it.img; else it.img = f;
  }))));

  const data = {
    generated: new Date().toISOString(),
    source: { name: 'Prydwen.gg', tierList: 'https://www.prydwen.gg/star-rail/tier-list', tierUpdated, mode: 'Memory of Chaos' },
    imgBase: BASE, tiers, chars, names,
  };
  window.__HSR_DATA = data;
  window.__HSR_JS = '// Gerado automaticamente por tools/scraper.js\nwindow.HSR_DATA = ' + JSON.stringify(data) + ';\n';
  // botão temporário: um clique real copia data.js para a área de transferência
  document.getElementById('hsr-copy')?.remove();
  const b = document.createElement('button');
  b.id = 'hsr-copy'; b.textContent = 'COPIAR DADOS HSR';
  b.style.cssText = 'position:fixed;top:10px;left:10px;z-index:2147483647;padding:20px 30px;font-size:20px;background:#ff0;color:#000';
  b.onclick = () => { const t = document.createElement('textarea'); t.value = window.__HSR_JS; document.body.appendChild(t); t.select(); b.textContent = document.execCommand('copy') ? 'COPIADO ' + window.__HSR_JS.length : 'FALHOU'; t.remove(); };
  document.body.appendChild(b);
  const errs = Object.entries(chars).filter(([, c]) => c.error).map(([k]) => k);
  return { tiers: tiers.length, chars: Object.keys(chars).length, errors: errs, bytes: window.__HSR_JS.length, tierUpdated };
})();

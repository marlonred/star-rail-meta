# Star Rail Meta

Fan app (sem fins comerciais) com a tier list, as builds e os times do meta atual de Honkai: Star Rail, em português.

- `index.html`: a estrutura da página
- `assets/`: estilos (`base.css`, `stage.css`, `content.css`) e scripts (`logic.js`, `stage.js`, `app.js`), sem etapa de build
- `tests/`: testes da lógica; rode com `node --test tests/logic.test.js`
- `data.js`: tiers e builds, gerado por `tools/scraper.js` a partir do [Prydwen.gg](https://www.prydwen.gg/star-rail/tier-list)
- `news.js`: patch atual, banners e referências

Os dados são atualizados uma vez por dia por uma tarefa agendada. Tiers e builds: Prydwen.gg. Imagens © HoYoverse.

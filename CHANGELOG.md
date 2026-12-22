# Changelog — Inventory Reimagined

## v0.1.2 — Public QA — 2026-12-22

- Character Panel: 20 slots aprovados, ícones visuais por Actor, quatro mãos na ordem espada/escudo, espada/escudo.
- Equipamento por drop, substituição, arrastar para o Main Inventory, menu de contexto no slot, estados equipped e attuned.
- Weapon Sets: controlador nativo autônomo quando DAS ausente; integração opcional com a API pública de DAS Combat UI quando o mesmo Actor está controlado. Conjuntos inativos permanecem visíveis.
- Regra de Two-Handed obrigatória reserva mão secundária e desequipa o escudo substituído; Versatile pode coexistir com escudo.
- Reorganização do inventário: Grid independente com ordenação global e células manuais persistentes, mais alternativa Native List original do D&D5e.
- Favorites compacto nos dois modos e drop de Item direto das bolsas sem remover o documento.
- Bags & Containers: cartões interativos compartilhados com a Grid, drag-and-drop nativo dentro do Actor, menu contextual e uso/inspeção.
- Attunement: símbolo dourado, estrela equipped verde, contador derivado e ações de confirmação/encerramento no menu.
- Resumo visual das Activities de ataque ativas (Hit/Damage quando disponíveis no Game System).
- AC/Exhaustion/Death Saves: refinamento de disposição; bordas com ~25% mais intensidade de glow de raridade.
- README refeito como manual para GM e jogador; QA.md com matriz de testes; manifesto pronto para release GitHub.

**Condição:** código revisado e testes em Chromium com DOM/Item mockados; Foundry real e módulos integrados ainda carecem de QA. Não considerar stable sem validação no jogo.

## v0.1.1 — 2026-12-22

- 20 slots de personagem e drag inicial sobre slot vazio com atualização nativa de `system.equipped`.
- Character Details e indicadores reorganizados. Favorites compacto na Grid, Native List como fallback inicial.

## v0.1.0 — 2026-12-22

- Primeira skin de integração, Character Panel e Inventory Grid com Bags & Containers em prévia visual.

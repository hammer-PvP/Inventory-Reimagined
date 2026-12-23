# QA — Inventory Reimagined v0.2.2 RC

## Verificações exclusivas da v0.2.2 RC

1. Na aba Details, após rolar a área central pelo menos 300px, conferir que STR, DEX, CON, INT, WIS e CHA permanecem nas mesmas posições no topo e que cada placa é clicável na sua superfície inteira (incluindo bordas e valores), sem acertar Skills por engano.
2. Confirmar que Skills/Saving Throws são rolados por baixo dos Ability Scores, como no sistema nativo; não há transformações ou recortes inline nesses seis controles.
3. Mover a janela arrastando por toda a área livre nativa do cabeçalho; confirmar Close, Edit, Toggle Controls e Copy UUID.
4. Testar colapso/expansão da sidebar e rolagens independentes sem perda dos eventos de clique do cabeçalho.
5. Alternar Details → Inventory → Features → Spells → Details, inclusive após re-renderizar; verificar que os seis Scores continuam no topo e que o cabeçalho permanece interativo.
6. Fazer smoke com arma, escudo, DAS e bolsa/favoritos para garantir ausência de regressão funcional. Não realizar migração ou alteração destrutiva em um Actor de produção.

**Automatizado:** testes de sintaxe e DOM/Chromium simulado passaram para os seis hit targets de Ability Scores (múltiplos pontos por placa), os cinco alvos da janela, a região de drag, scroll, Collapse/Expand, rerender e alternância de aba. Isso não equivale a teste dentro do Foundry real.

## Verificações de regressão críticas

1. **Header fixo**: nome, classe, nível, XP, Rest, Heroic Inspiration, botões de janela e área de arraste continuam interativos no layout nativo.
2. **Details**: Ability Scores, Skills, Saving Throws e Tools devem continuar funcionando, sem sobreposição ao rolar o conteúdo azul.
3. **Sidebar**: Paper Doll com 20 slots + Weapon Sets + ataque/magia + Character Details; scroll próprio com fade superior.
4. **Colapso**: nativo `toggleSidebar` recolhe a coluna amarela sem deixá-la fora da janela, com scrollbar/Death Saves ocultos; conteúdo azul ocupa a largura toda. Expandir restaura o scroll da coluna amarela.
5. **Dois scrolls**: rolar Bags no rodapé do inventário não move o Paper Doll; rolar Character Details não move a área azul.
6. **Troca de abas**: alternar Details / Inventory (Grid + Native List) / Features / Spells e voltar não duplica, perde ou desloca componentes nativos.
7. **Nomes longos**: nome/classe multilinha no limite nativo não deve cobrir o Paper Doll nem alterar a geometria da área central.
8. **Regressão de regras**: equipar/remover escudo e Two-Handed com/sem DAS, sem token selecionado; contar IDs de Items antes/depois.
9. **Bags e Favorites**: mover item bolsa ↔ Main Inventory, favoritar sem copiar, remover Favorito sem apagar Item.

## Status de testes

- Fonte exata da v0.1.5 comparada com a v0.2.0: confirmado que o portal não faz parte do pacote novo.
- Testes locais de sintaxe JavaScript e Chromium DOM simulado: passaram em região aberta/fechada, redimensionamento básico e scroll independente.
- **Não executado dentro do Foundry real**: manter Public QA até validação no mundo de testes.

## Como relatar

Anexar captura com a aba, estado recolhido/aberto, resolução e reproduções mínimas. Para dados de equipamento usar Actor de QA, nunca excluir automaticamente itens suspeitos.

## Realizado nesta build

- `node --check` de `scripts/main.mjs`.
- Validação do manifesto e JSON de placeholders/tradução.
- Chromium em DOM simulado: 20 slots, barra Favorites, conteúdo de bolsa, alternância Grid/List, original document updates, drop de bolsa para favorito/main, Two-Handed limpando escudo, posição manual na célula 12, Attunement por confirmação e chamadas do adapter público DAS.

## Ainda necessário antes de declarar stable

Executar IR-01 a IR-16 dentro de uma instância Foundry real. Registrar screenshots, logs, versões e diferenças quando algum outro módulo estiver ativo. Para problemas de item importado, testar o mesmo Item no Game System D&D5e nativo sem Inventory Reimagined antes de classificar defeito do módulo.

## Public QA v0.1.4 — registro

Executados: `node --check` de `scripts/main.mjs` e `scripts/das-actor-bridge.mjs`, `tests/actor-bridge.test.mjs` com algoritmos reais do DAS e Actors simulados, e smoke da interface em Chromium com ponte simulada. **Não foi executado dentro de um Foundry real.**

## Histórico de QA da v0.1.3

Executados: `node --check` em ambos os scripts, `test-rules.mjs` (cálculo, margem, ciclos, drag DAS), e Chromium simulando movimentação entre bolsa/Inventory/Native List, Favorite, 2H/escudo, API DAS no mesmo Actor e recusa segura para Actor diferente. **Não houve execução dentro do Foundry real nesta etapa**.

## Casos específicos da v0.1.5 (obrigatórios no Foundry real)

| Caso | Procedimento | Aceitação |
|---|---|---|
| IR-25 | Ativar pela primeira vez como GM em um mundo; fechar e reabrir, e depois confirmar | Exibir apenas ao GM; confirmar mostra uma vez por mundo; nenhuma alteração em Equipped/Attuned. |
| IR-26 | Abrir personagem com nome longo / multiclasse no Foundry instalado em 1080p | Cabeçalho cresce apenas quando necessário; Paper Doll começa logo após classe; nenhum slot sobreposto/oculto. |
| IR-27 | Alternar Set 1/Set 2 com armas de ataques diferentes | Metade Weapon exibe só Hit/Damage do set ativo; sem nome cortado; clique dispara uso nativo. |
| IR-28 | Paladino multiclasse, conjurador único e personagem sem magia | Spell Attack/Save DC refletem fontes nativas (maiores valores quando múltiplas); ausentes mostram traços. |
| IR-29 | Equipar escudo pré-existente, substituir por Two-Handed, alternar DAS ↔ Inventory Reimagined, com/sem token | IDs e quantidade de Items permanecem iguais; nenhum escudo físico duplicado; CA correta. |
| IR-30 | Deixar o sistema e o DAS ativos; soltar Item diretamente em slot do Paper Doll | Somente um controlador processa a ação; não há `createItem` adicional por drop. |
| IR-31 | Redimensionar janela e alternar abas/sheet render enquanto edita HP/Death Saves | Componentes nativos funcionam e permanecem presentes, sem blocos duplicados. |

### Verificações automáticas da v0.1.5

- `node --check` dos ES modules.
- Chromium com HTML/Actor/Item simulados: montagem de 20 slots, ordem `Paper Doll → Combat → Character Details`, painel compacto de 47px, cabeçalho reduzido, aviso GM uma vez por mundo, re-render idempotente, drop no slot consumido antes do handler nativo e IDs de Item inalterados.
- **Ainda necessário:** repetir IR-25 a IR-31 em uma instância Foundry V14.371 com D&D5e 6.1.2 e módulos DAS/Item Piles reais. Testes simulados não provam ausência de duplicação em todas as combinações.

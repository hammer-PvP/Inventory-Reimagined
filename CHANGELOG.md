# Changelog — Inventory Reimagined

## v0.2.0 — Public QA — 2026-12-22

- **Hotfix de isolamento da ficha:** remove as regras da v0.1.5 que alteravam altura, linhas e tipografia do `.sheet-header` global, causa da regressão em Ability Scores / Skills / Saving Throws na aba Details.
- **Sidebar retrátil independente:** desloca apenas a coluna original do Character Panel para cima, usando o espaço vazio abaixo do nome e classe. Preserva seu conteúdo e seus listeners nativos; não altera a área central, a estrutura de tabs nem a rolagem do Main Content.
- **Nome longo / multiclasse:** o deslocamento é medido a partir da borda inferior real do nome/classe, diminuindo automaticamente se os textos ocuparem mais linhas.
- **Collapse Sidebar:** mantém o botão de colapso funcional e a grade nativa expandida/recolhida; o controle visível encaminha à ação original do D&D5e.
- **Escopo mínimo:** não modifica os sistemas de equipamento, DAS, Item Piles, contêineres, favoritos, Attunement, capacidade, sorting ou a faixa Weapon/Spellcasting já aprovada.
- **QA local:** verificação de sintaxe, testes de geometria comparando cabeçalho/Skills/Saves antes/depois, colapso/reabertura, rerender idempotente, restauração da sidebar e nome longo em Chromium simulado. **QA no Foundry real permanece obrigatório.**

## v0.1.5 — Public QA — 2026-12-22

- **Character Panel:** Paper Doll e os 20 slots no topo da sidebar, Weapon Sets na base do retrato, resumo de combate abaixo e Character Details (campos nativos) ao final, preservando a edição e as rolagens.
- **Cabeçalho adaptável:** área superior nativa reduzida de forma responsiva e espaçamento nome → classe → Paper Doll, respeitando títulos extensos e multiclasses.
- **Resumo de combate:** duas metades compactas: Hit/Damage da arma do conjunto ativo e maiores Spell Attack/Save DC derivados das fontes nativas disponíveis, com tooltips de origem; sem fórmulas inventadas.
- **Aviso inicial para GM:** uma única confirmação por mundo recomendando revisar equipamentos e sintonias preexistentes; nenhuma atualização, exclusão ou limpeza automática dos Items.
- **Proteção de integridade:** interceptação antecipada de drops destinados a slots de equipamento, bloqueio de operações de drop simultâneas idênticas e diagnóstico se um novo documento Item aparecer inesperadamente durante uma troca. Não elimina automaticamente documentos suspeitos.
- **QA local:** sintaxe, DOM/Chromium simulados (20 slots, ordem, altura do resumo, aviso uma vez por mundo, re-render sem duplicação e drop sem propagação ao handler nativo) e verificação de pacotes. **Compatibilidade in-game e origem da duplicação histórica ainda exigem QA real.**

## v0.1.4 — Public QA — 2026-12-22

- **DAS sem token:** novo adaptador opcional por Actor para Weapon Sets. Equipar, substituir ou alternar conjuntos pelo Inventory Reimagined não exige token selecionado ou personagem ativo na barra do DAS Combat UI 0.45.0.
- **Compatibilidade:** quando a barra DAS controla o mesmo Actor, mantém o fluxo da API pública; caso contrário, importa em tempo de execução as funções originais exportadas do DAS 0.45.0 para aplicar a mudança diretamente ao Actor da ficha, respeitando bloqueios.
- **Integridade:** serialização de operações por Actor, checagem de propriedade, uso dos IDs dos Items existentes e tentativa de rollback do layout quando a atualização nativa falha. Nenhum Item é criado pelo adaptador.
- **DAS opcional:** sem DAS, o controlador nativo do Inventory Reimagined permanece independente.
- **QA executado:** verificação de sintaxe, testes com algoritmos originais do DAS e documentos simulados (sem token, escudo/Two-Handed, dois Actors, rollback) e smoke de UI em navegador simulado.

**Limitação:** integração testada especificamente com DAS Combat UI 0.45.0; a API interna não é contrato público estável. Ainda falta QA no Foundry real, especialmente simultaneidade entre jogadores e interação com o HUD.

## v0.1.3 — Public QA — 2026-12-22

- **Main Inventory:** contador de slots de referência baseado na carga máxima nativa, proporção configurável (1/2/5 kg ou custom; 2 kg padrão), `Math.floor` e recálculo após mudanças do Actor; sem limitar recebimento de itens pelo número de células.
- **Grid compacta:** itens existentes + margem configurável de células vazias (padrão 10), preservando posições manuais mais distantes; o antigo 1.000 fica como referência técnica legada, não capacidade normal.
- **Bolsas:** drop no cabeçalho de contêiner recolhido, movimentação bolsa ↔ Main Inventory / Native List, continuação do Item original com `system.container` nativo e destino de Favoritos sem transferência.
- **Navegação de contêineres:** clique no ícone da bolsa da área superior expande/localiza sua própria Grid; ficha nativa disponível pelo controle de detalhes.
- **Quivers e capacidades especiais:** leitura do `computeCapacity()` nativo (quantidade de unidades, peso, capacidade nominal por volume) sem valor hardcoded; não inventa volume por Item.
- **Weapon Sets:** ajustes de movimentação e dados de origem de drag provenientes do DAS; troca de Two-Handed com escudo verificada em testes de DOM simulado, preservando a atualização nativa de `system.equipped` no modo sem DAS.
- **Ordenação:** peso convertido para unidade configurada e valor monetário normalizado antes de comparar pilhas.
- **QA automatizado:** testes puros e Chromium com Actor/Item/APIs simulados. **Ainda não homologada em Foundry real.**

**Limitação conhecida:** DAS Combat UI 0.45.0 não oferece API pública de escrita de Weapon Sets por Actor arbitrário; com outro Actor exibido na barra, a operação é recusada. Integração bidirecional sem depender da barra permanece pendente.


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

# Changelog — Inventory Reimagined

## v0.2.3 — Release Candidate (RC) — 2026-12-27

- **Duplicação corrigida:** soltar um item da Grid, de uma bolsa ou de um slot fora de um destino válido não cria mais cópia nem aumenta a quantidade de consumíveis. O arraste passou a usar o controlador do D&D5e, e drops sem destino são cancelados em toda a ficha.
- **Ícone de contêiner:** soltar um item da Grid no ícone da bolsa, no topo da aba, move o item em vez de copiá-lo.
- **Item preso no slot antigo:** a posição anterior agora é apagada de fato ao mover ou desequipar. Fichas já afetadas voltam a mostrar o item no slot correto, sem migração. O mesmo ajuste limpa o escudo que continuava desenhado ao equipar arma de duas mãos sem DAS.
- **Slots elegíveis:** slots corporais validam o item pelo tipo do D&D5e e, depois, pelo nome (palavra inteira). Trocas entre slots só acontecem quando os dois itens cabem.
- **Barra do inventário:** o botão Native List/Grid fica no mesmo lugar e tamanho nos dois modos, com o texto correto após a ficha se redesenhar. A pesquisa funciona nos dois modos, sincronizada com a nativa.
- **Contador de Attunement:** permanece acima da barra depois de atualizações da ficha.
- **Tooltip de Armor Class:** o mouse sobre o escudo volta a mostrar a decomposição nativa do D&D5e (base, armadura, escudo, modificadores e total). O escudo era exibido, mas não recebia o mouse.
- **Menu e tooltip nativos** em Grid, bolsas e slots. Removidos o menu e os títulos próprios. `Expand` é ocultado apenas fora da Native List.

## v0.2.2 — Release Candidate (RC) — 2026-12-22

- **Correção localizada dos Ability Scores:** removida a sincronização introduzida na v0.2.1 que aplicava `translateY` e `clip-path` ao painel nativo de STR/DEX/CON/INT/WIS/CHA. Os seis atributos permanecem fixos e com sua superfície completa de clique; o conteúdo da aba Details continua rolando por baixo.
- **Controle de camadas:** priorizado somente o `window-header` nativo sobre a sobreposição visual da ficha, restaurando os alvos de clique de Close Window, Edit, Toggle Controls e Copy UUID, além da área livre para arrastar a janela. A zona dos Ability Scores permanece sobre o conteúdo rolável sem bloquear outros pontos da ficha.
- **Sem novas funcionalidades:** Paper Doll, os 20 slots, Weapon Sets, DAS opcional, Inventory Grid/Native List, Bags, Favorites, Attunement e as duas áreas de scroll foram preservados da v0.2.1.


## v0.2.1 — 2026-12-22

- **Base de recuperação:** reconstruída diretamente sobre a fonte v0.1.5 fornecida pelo projeto. Mantidas as rotinas originais de inventário, Weapon Sets, DAS, Bags, Favorites, Attunement, drag-and-drop e verificações de integridade, sem importar o portal flutuante da v0.2.0.
- **Layout de três regiões:** cabeçalho **nativo fixo**; sidebar **nativa no DOM** com rolagem própria e fade superior; conteúdo das abas com rolagem independente. Não há janela adicional nem cópia de Item ou componente.
- **Collapse Sidebar:** o botão original do D&D5e continua usando `toggleSidebar`; quando recolhida, a região central expande sobre a sidebar, que deixa de exibir conteúdo, scrollbar e receber cliques. Ao reabrir, a posição de rolagem lateral é preservada.
- **Paper Doll:** permanece no topo da sidebar, subindo somente dentro do espaço livre entre o texto do cabeçalho e a área inferior. Weapon Sets, resumo compacto de Weapon/Spellcasting e Character Details mantidos abaixo.
- **Área central:** removidas as alterações globais de altura, grid e tipografia do cabeçalho feitas na v0.1.5. Ability Scores, Skills e Saving Throws mantêm os componentes nativos; os Ability Scores acompanham visualmente a rolagem da área central para não ficarem flutuando sobre ela.

## v0.1.5 — 2026-12-22

- **Character Panel:** Paper Doll e os 20 slots no topo da sidebar, Weapon Sets na base do retrato, resumo de combate abaixo e Character Details (campos nativos) ao final, preservando a edição e as rolagens.
- **Cabeçalho adaptável:** área superior nativa reduzida de forma responsiva e espaçamento nome → classe → Paper Doll, respeitando títulos extensos e multiclasses.
- **Resumo de combate:** duas metades compactas: Hit/Damage da arma do conjunto ativo e maiores Spell Attack/Save DC derivados das fontes nativas disponíveis, com tooltips de origem; sem fórmulas inventadas.
- **Aviso inicial para GM:** uma única confirmação por mundo recomendando revisar equipamentos e sintonias preexistentes; nenhuma atualização, exclusão ou limpeza automática dos Items.
- **Proteção de integridade:** interceptação antecipada de drops destinados a slots de equipamento, bloqueio de operações de drop simultâneas idênticas e diagnóstico se um novo documento Item aparecer inesperadamente durante uma troca. Não elimina automaticamente documentos suspeitos.

## v0.1.4 — 2026-12-22

- **DAS sem token:** novo adaptador opcional por Actor para Weapon Sets. Equipar, substituir ou alternar conjuntos pelo Inventory Reimagined não exige token selecionado ou personagem ativo na barra do DAS Combat UI 0.45.0.
- **Compatibilidade:** quando a barra DAS controla o mesmo Actor, mantém o fluxo da API pública; caso contrário, importa em tempo de execução as funções originais exportadas do DAS 0.45.0 para aplicar a mudança diretamente ao Actor da ficha, respeitando bloqueios.
- **Integridade:** serialização de operações por Actor, checagem de propriedade, uso dos IDs dos Items existentes e tentativa de rollback do layout quando a atualização nativa falha. Nenhum Item é criado pelo adaptador.
- **DAS opcional:** sem DAS, o controlador nativo do Inventory Reimagined permanece independente.

**Limitação:** integração testada especificamente com DAS Combat UI 0.45.0; a API interna não é contrato público estável.

## v0.1.3 — 2026-12-22

- **Main Inventory:** contador de slots de referência baseado na carga máxima nativa, proporção configurável (1/2/5 kg ou custom; 2 kg padrão), `Math.floor` e recálculo após mudanças do Actor; sem limitar recebimento de itens pelo número de células.
- **Grid compacta:** itens existentes + margem configurável de células vazias (padrão 10), preservando posições manuais mais distantes; o antigo 1.000 fica como referência técnica legada, não capacidade normal.
- **Bolsas:** drop no cabeçalho de contêiner recolhido, movimentação bolsa ↔ Main Inventory / Native List, continuação do Item original com `system.container` nativo e destino de Favoritos sem transferência.
- **Navegação de contêineres:** clique no ícone da bolsa da área superior expande/localiza sua própria Grid; ficha nativa disponível pelo controle de detalhes.
- **Quivers e capacidades especiais:** leitura do `computeCapacity()` nativo (quantidade de unidades, peso, capacidade nominal por volume) sem valor hardcoded; não inventa volume por Item.
- **Weapon Sets:** ajustes de movimentação e dados de origem de drag provenientes do DAS; troca de Two-Handed com escudo, preservando a atualização nativa de `system.equipped` no modo sem DAS.
- **Ordenação:** peso convertido para unidade configurada e valor monetário normalizado antes de comparar pilhas.

**Limitação conhecida:** DAS Combat UI 0.45.0 não oferece API pública de escrita de Weapon Sets por Actor arbitrário; com outro Actor exibido na barra, a operação é recusada. Integração bidirecional sem depender da barra permanece pendente.


## v0.1.2 — 2026-12-22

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
- README refeito como manual para GM e jogador; manifesto pronto para release GitHub.


## v0.1.1 — 2026-12-22

- 20 slots de personagem e drag inicial sobre slot vazio com atualização nativa de `system.equipped`.
- Character Details e indicadores reorganizados. Favorites compacto na Grid, Native List como fallback inicial.

## v0.1.0 — 2026-12-22

- Primeira skin de integração, Character Panel e Inventory Grid com Bags & Containers em prévia visual.

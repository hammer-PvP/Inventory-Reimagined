# Matriz de QA — v0.2.0 Public QA

**Alvo:** Foundry 14.371 / D&D5e 6.1.2. Testes automatizados com mocks não comprovam compatibilidade in-game.

| ID | Ambiente | Passos | Aprovação |
|---|---|---|---|
| IR-01 | D&D5e apenas | Arrastar arma Grid → Main 1; outra arma sobre ela; desfazer pelo menu | Troca sem criar novos documentos |
| IR-02 | D&D5e apenas | Equipar escudo Off 1; colocar Greatsword Two-Handed Main 1 | Escudo desequipado, AC sem bônus de escudo, Off mostra 2H |
| IR-03 | D&D5e apenas | Preencher os dois sets, alternar Set 1↔2 | Apenas armas/escudo do set ativo equipados |
| IR-04 | DAS Core + UI ativos | Com mesmo Actor selecionado na barra, arrastar e alternar sets em ambas interfaces | Estados de sets e AC sincronizados; sem flags DAS manipuladas diretamente pelo IR |
| IR-05 | DAS Combat UI 0.45.0 + outro Actor na barra (ou sem token) | Abrir ficha de terceiro Actor, alterar Set 1/2 | Opera o Actor correto, sem exigir token, sem alterar o personagem da barra. **Validar no Foundry real.** |
| IR-06 | D&D5e | Bag → Favorites | Atalho criado; item continua na bolsa |
| IR-07 | D&D5e | Bag → Grid → outra Bag | Mesmo Item id, `system.container` correspondente |
| IR-08 | D&D5e | Item de bolsa → Clothes; botão direito Desequipar | Equipado e depois removido; item persistido |
| IR-09 | D&D5e | Drag Item Grid → célula 12; fechar/reabrir ficha | Item continua na célula 12 |
| IR-10 | D&D5e | Ordenar Name, Weight, Rarity, Quantity, Value | Uma única ordem global da Grid, sem transferir entre bolsas |
| IR-11 | D&D5e | Alternar Grid/Native List diversas vezes | Favorites compacto em ambos; Native List funcional; Bags sempre no rodapé |
| IR-12 | D&D5e | Item que exige Attunement e limite 2/3 | Marcador dourado após confirmar; contador atualiza; limite respeitado |
| IR-13 | D&D5e | Death Saves, Exhaustion, AC, TMP e Hit Dice | Controles e valores nativos continuam editáveis/roláveis |
| IR-14 | D&D5e + Item Piles | Saque, venda, transferência para outro Actor, arrastar para fora | Interoperabilidade sem duplicação, perdas ou consumos extras |
| IR-15 | Player Owner / Observer | Tentar escrever fora das permissões | Bloqueio seguro, não executar como GM |
| IR-16 | DAS Core somente | Usar item normal e **Use without DAS** | Fluxos de DAS e nativo distintos conforme suporte da API |

| IR-17 | D&D5e | Alterar carga máxima de 120 kg para 25 kg; proporção 2 kg/slot | Referência muda de 60 para 12 slots (floor), sem perda de Item. |
| IR-18 | D&D5e | Main Inventory com 55 pilhas e referência 60 | Aparecem 55 itens + 10 células vazias, contador 55/60; não bloqueia uma 61ª pilha. |
| IR-19 | D&D5e | Contêiner recolhido; arrastar Item para cabeçalho | Item continua no mesmo Actor, entra no contêiner correto. |
| IR-20 | D&D5e | GM altera capacidade Quiver por quantidade | Medidor acompanha `computeCapacity()` sem valor fixo. |

| IR-21 | DAS Combat UI 0.45.0 | Equipar pela ficha com zero tokens na Scene | Não dispara o alerta antigo; Item correto equipado e DAS layout correspondente. |
| IR-22 | DAS Combat UI 0.45.0 | Ativar Set 2 na ficha enquanto HUD mostra outro Actor | Só o Actor da ficha muda; escudo do Set 1 perde AC. |
| IR-23 | DAS Combat UI 0.45.0 | Arrastar entre DAS UI e IR nos dois sentidos | Mesmas referências `Item.<id>`; nenhuma duplicação de documento físico. |
| IR-24 | DAS Combat UI 0.45.0 | Players distintos atuam simultaneamente | Confirmar resolução de concorrência; não sobrescrever layout alheio. |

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

## Verificações específicas da v0.2.0 (hotfix sidebar)

| ID | Cenário | Critério |
|---|---|---|
| IR-32 | Details com módulo ativo vs ficha nativa | Cabeçalho com altura e estilo nativos; Ability Scores, Skills, Saves sem interferência CSS do IR. |
| IR-33 | Alternar Details / Features / Spells / Inventory | Somente sidebar esquerda e aba Inventory recebem a skin; nenhuma regressão de geometria central. |
| IR-34 | Nome curto / nome longo / multiclasses | O Paper Doll começa abaixo do texto real; o recuo diminui conforme o texto cresce. |
| IR-35 | Collapse/Expand Sidebar | O controle delega à ação original do D&D5e; a grade central expande/recolhe normalmente. |
| IR-36 | 1920×1080 e janela redimensionada | Slots acessíveis e rolagem vertical da sidebar independente do centro. |
| IR-37 | Re-render e fechamento | Sem duplicação do Paper Doll, portal ou botão de collapse; retorno do DOM original ao fechar/desativar. |

A bateria do hotfix foi executada em Chromium **com uma estrutura DOM simulada** usando os seletores/CSS do D&D5e 6.1.2. Isso não substitui testes in-game. Todas as verificações de integridade e integração das versões anteriores continuam necessárias.

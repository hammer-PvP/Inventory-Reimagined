# Inventory Reimagined v0.2.2 — Release Candidate (RC)

## Objetivo

Hotfix estritamente visual e de interação para corrigir duas regressões da v0.2.1: os seis Ability Scores seguiam a rolagem central e tinham áreas clicáveis reduzidas, enquanto o cabeçalho da janela podia impedir drag e cliques em Close, Edit, Toggle Controls e Copy UUID.

## Alterações

- Os Ability Scores ficam fixos no topo da aba Details, como no D&D5e 6.1.2 nativo. Skills e Saving Throws rolam abaixo deles. Nenhum componente nativo foi refeito.
- Corrigida a prioridade das camadas entre o cabeçalho de janela (`window-header`), o cabeçalho do personagem e a área de conteúdo.
- Preservada a estrutura de três áreas, com sidebar e aba central rolando independentemente, e o Collapse Sidebar.
- Nenhum ajuste em itens, equipamentos, DAS, Bags, Favorites, Attunement ou transferência de documentos.

## QA prioritário no Foundry instalado

1. Mover a janela clicando nas partes livres do cabeçalho e usar Close/Edit/Toggle Controls/Copy UUID.
2. Rolar Details para baixo e conferir os seis Ability Scores fixos no topo, clicáveis em toda a placa, com rolagem de Skills/Saves por baixo.
3. Recolher/expandir a sidebar, redimensionar a janela e alternar entre Details, Inventory, Features e Spells.
4. Verificar Paper Doll, drag-and-drop e DAS sem regressões.

Os testes automáticos foram feitos em DOM/Chromium simulado. Esta RC **ainda não foi homologada dentro do Foundry V14.371 com D&D5e 6.1.2**.

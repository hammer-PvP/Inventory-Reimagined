# v0.1.2 — Public QA | Inventory Reimagined

**Distribuição de testes públicos.** Voltada a Foundry VTT 14.371 com D&D5e 6.1.2.

### Destaques

- Alternância **Grid / Native List**, preservando Favorites compacto e as bolsas no rodapé.
- 20 slots no Character Panel, troca por arraste, remoção, dois conjuntos de armas e ocupação Two-Handed.
- Integração **opcional** com DAS Core/Combat UI; também funciona sem DAS.
- Bolsas com drag-and-drop para Favorites, Main Inventory, equipamentos e outros contêineres.
- Sintonia nativa: ✦ equipado, ✶ dourado sintonizado, contador e menu de confirmação.
- Sorting global, posições manuais persistentes, menu contextual e mais brilho por raridade.
- Resumo de Attack/Damage a partir das Activities quando disponíveis.

### Atenção

A build passou em testes simulados no Chromium, mas **ainda não foi testada dentro do Foundry real**. Faça backup e utilize primeiro em um mundo de testes. Consulte `QA.md` e `README.md` para o roteiro e limites conhecidos.

### Asset do release

**Nome exato:** `inventory-reimagined.zip`  
O ZIP contém uma única pasta `inventory-reimagined/`, pronta para extrair em `Data/modules/`.

**Para o GitHub reconhecer como Latest:** publique a tag `v0.1.2` em Releases, anexe `inventory-reimagined.zip` e **não marque como Pre-release**. Mantenha **Public QA** no título e na descrição para não apresentá-la como stable validada. O campo `download` de `module.json` depende deste nome exato do asset.

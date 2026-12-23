# Inventory Reimagined v0.2.1 — Public QA

## Principal mudança

Reconstrução do layout da ficha a partir da base funcional v0.1.5 fornecida pelo projeto. A arquitetura de portal flutuante introduzida em v0.2.0 foi descartada. Cabeçalho nativo fixo, sidebar com scroll próprio e fade superior, e conteúdo central com scroll próprio, tudo dentro da mesma janela do Foundry.

## Preserve-se o comportamento

O Paper Doll, seus 20 slots, Weapon Sets, DAS opcional, Favorites, Grid/Native List, Bags, Attunement, regras de carga e avisos de segurança foram mantidos da v0.1.5. O botão nativo de Collapse alterna a largura da área central sem jogar a lateral para fora da janela. Sem cópia de Items ou migração de Actors.

## QA obrigatório no Foundry real

Abrir Details e conferir Ability Scores, Skills e Saves; testar Collapse, Expand e rolagens separadas, inclusive com uma bolsa extensa, alternando para Inventory e de volta a Details. Validar nomes compridos, redimensionamento da janela e equipamentos com DAS ativo/ausente. O teste Chromium realizado foi simulado e não homologa a build para produção.

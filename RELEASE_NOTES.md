# Inventory Reimagined v0.1.5 — Public QA

**Alvo:** Foundry V14.371 · D&D5e 6.1.2 · DAS Core/Combat UI opcionais. Versão para testes, não stable homologada.

## Destaques

- Paper Doll sobe para imediatamente abaixo do cabeçalho nativo, com tolerância para nomes e multiclasses; Weapon Sets continuam na parte inferior do retrato.
- Resumo compacto dividido: **Weapon Attack** (Hit e Damage da arma ativa) e **Spellcasting** (maiores Spell Attack e Save DC disponíveis no Actor); os **Character Details** nativos ficam abaixo.
- Primeiro acesso do GM: aviso único por mundo para revisar itens anteriormente equipados, sem limpar equipamentos ou Attunement.
- Captura de drop nos slots, supressão de drops idênticos simultâneos e diagnóstico de novos IDs inesperados durante equipamento, sem exclusões automáticas.
- Main Inventory, Bags & Containers, Favorites, Grid/Native List e adaptador DAS da v0.1.4 foram preservados.

## Atenção antes de publicar como stable

A duplicação histórica de escudos foi relatada no QA, mas sua causa não foi reproduzida e demonstrada em Foundry real. O patch reduz possíveis fontes de processamento duplo, porém não constitui garantia contra o comportamento de módulos externos. Faça backup e teste especialmente com personagem pré-equipado + DAS.

O DAS Combat UI 0.45.0 é suportado via adaptador opcional que reutiliza exports internos; alterações em versões posteriores do DAS exigem revalidação.

## Arquivos para publicação

O ZIP externo `inventory-reimagined 0.1.5.zip` inclui apenas `inventory-reimagined.zip` (asset do release, fontes do módulo na raiz) e `module.json` (manifesto na branch `main`). Tag sugerida: `v0.1.5`, identificada como Public QA.

# Inventory Reimagined v0.1.3 — Public QA

**Alvo:** Foundry VTT 14.371 + D&D5e 6.1.2. **Para testes públicos; não é stable homologada.**

## Principais novidades

- Main Inventory: slots de referência baseados na carga máxima do Actor (`floor(kg / kgPorSlot)`), proporção 2 kg/slot configurável e margem padrão de **10 células vazias**, sem impedir itens extras.
- Bags & Containers: drop em bolsa recolhida, movimentações de conteúdo com `system.container` nativo e abertura da Grid interna ao clicar no ícone da bolsa.
- Quiver: indicação da capacidade nativa por quantidade (unidades dos stacks), conforme os valores editados pelo GM.
- Weapon Sets: ajustes de drag entre UI DAS e paper doll; operação nativa segura quando DAS não está ativo.
- Refinos de Sorting por peso e valor e atualização da documentação.

## Limite conhecido — DAS Combat UI 0.45.0

O DAS fornece métodos públicos para a barra que está exibindo o **mesmo Actor**. Não fornece mutação pública de Weapon Sets de um Actor arbitrário. A v0.1.3 evita escrever em flags privadas do DAS e bloqueia a troca se a barra estiver exibindo outro Actor, com aviso. **A compatibilidade bidirecional independente da seleção da barra não está concluída.**

## Instalação e publicação

- O pacote de instalação do Foundry contém a pasta única `inventory-reimagined/`, que deve ser extraída em `Data/modules/`.
- A tag de release sugerida é `v0.1.3`.
- Publique o asset com o nome **`inventory-reimagined.zip`**: o campo `download` do `module.json` aponta para `releases/latest/download/inventory-reimagined.zip`.
- Coloque os arquivos do módulo **na raiz do branch `main`** para que `module.json` fique em `main/module.json`; o ZIP de distribuição mantém a pasta `inventory-reimagined/`.
- Faça backup e execute a matriz em `QA.md` antes de habilitar em campanha de produção.

## Testes

Testes de sintaxe, regras puras e browser com DOM/Actor/Items simulados passaram. **Foundry real, DAS real, Item Piles e permissões de jogadores ainda precisam de QA.**

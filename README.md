# Inventory Reimagined — Manual do GM e do Jogador

**Versão 0.1.2 — Public QA (testes abertos)**  
**Ambiente-alvo:** Foundry VTT **14.371** e D&D5e **6.1.2**.

Uma apresentação alternativa para o **Character Panel** e a aba **Inventory** da ficha nativa de personagem do D&D5e. Não altera os arquivos do Game System nem substitui as abas Features, Spells, Details ou Effects. O Item continua sendo o mesmo documento do Actor.

> **Status:** Public QA, ainda não homologada em sessão Foundry real. Antes de ativar em campanhas, faça backup do mundo e teste numa cópia. A integridade de itens, permissões, comércio e combinações com módulos externos requerem QA no ambiente do GM. Veja `QA.md`.

## Instalação manual

1. Baixe o arquivo **`inventory-reimagined.zip`** do Release **v0.1.2**.
2. Extraia o ZIP na pasta `FoundryVTT/Data/modules/`, resultando em `Data/modules/inventory-reimagined/module.json`.
3. Reinicie o Foundry, abra **Game Settings → Manage Modules** e ative **Inventory Reimagined**.
4. Use a ficha **nativa** de personagem do D&D5e 6.1.2. O módulo não altera outras fichas nem outras versões do sistema.
5. Em **Module Settings**, a opção **Enable inventory skin** permite retornar ao layout original após recarregar a aplicação. Desativar o módulo não apaga ou migra itens.

Depois da primeira publicação do release, o manifesto para instalação por URL será:

`https://raw.githubusercontent.com/hammer-PvP/Inventory-Reimagined/main/module.json`

**Compatibilidade opcional:** DAS Core e DAS Combat UI. Não é necessário instalar nenhum deles para usar Inventory Reimagined.

## Character Panel

O retrato original ocupa o fundo. Os dados nativos continuam acessíveis: Initiative, Speed, Proficiency, Armor Class, Exhaustion, Death Saves, HP, Temporary HP e Hit Dice. O nome, classe e nível ficam no header original.

As colunas contêm, na ordem:

| Esquerda | Direita |
|---|---|
| Head | Hands |
| Neck | Waist |
| Shoulders | Legs |
| Back / Cloak | Feet |
| Chest | Ring 1 |
| Clothes 2 / Tabard | Ring 2 |
| Clothes | Trinket 1 |
| Wrists | Trinket 2 |

Abaixo do retrato: **Main Hand 1 / Off Hand 1 / Main Hand 2 / Off Hand 2**. Os placeholders vazios são ícones **Foundry Core** em grayscale; a escolha A/B é fixa por personagem, sem configurações de placeholder. Uma mão reservada por arma Two-Handed mostra `2H`.

### Equipar e movimentar

- **Arraste** um Item do Main Inventory ou de uma bolsa para um slot corporal. Se ocupado, o item existente é desequipado, respeitando as permissões do documento. O novo Item mantém sua identidade.
- **Arraste um Item de slot** de volta para a Main Inventory para desequipar, ou para outro slot para mover/trocar.
- **Botão direito** em slot ocupado: Usar/Atacar, Inspecionar, Desequipar e outras opções disponíveis.
- Equipamentos representados nos slots deixam de ocupar um cartão duplicado na Grid; o **Native List** permanece completo.
- A posição visual é salva nas flags do Inventory Reimagined. Esta associação visual **não cria** um novo Item nem altera a definição das propriedades do D&D5e.

### Weapon Sets

- Clique em **SET 1** ou **SET 2** abaixo das armas para selecionar qual conjunto está ativo.
- Só o conjunto ativo é mecanicamente equipado. Escudos deixados no conjunto inativo devem ser desequipados, evitando bônus indevidos de AC.
- Armas com propriedade `Two-Handed` obrigatória reservam a mão secundária. Armas `Versatile` podem coexistir com escudo. A escolha de modo/Activity da rolagem é responsabilidade do D&D5e ou DAS, conforme o ambiente; o módulo não edita os danos originais.
- A faixa compacta abaixo das armas utiliza os rótulos derivados de Attack e Damage fornecidos pelas Activities quando esses dados estão disponíveis. Caso contrário, o jogador pode abrir/executar a Activity nativa.

**Com DAS Combat UI ativo:** o Inventory Reimagined **lê** os conjuntos do DAS e envia comandos de organização e ativação à API pública `bar.setWeaponSlot` / `bar.selectWeaponSet` quando a barra está exibindo **o mesmo Actor**. Não edita as flags do DAS. Quando a barra não estiver mostrando esse Actor, a operação de conjunto fica bloqueada em vez de provocar sincronização conflitante. Transformações e casos avançados do DAS continuam exigindo teste real.

**Sem DAS:** dois conjuntos independentes armazenados pelo Inventory Reimagined e troca dos estados `system.equipped` usando operações normais dos documentos D&D5e. Em ambos os casos, itens de conjuntos inativos permanecem visíveis no painel.

## Aba Inventory: Grid / Native List

Ordem visual: **carga e contêineres nativos → contador de Attunement → Search/Sort/alternância → Favorites → Main Inventory → Bags & Containers no rodapé**.

- **Grid:** inventário principal em blocos quadrados com imagem original, borda por raridade, quantidade, usos, estrela verde quando equipado e asterisco dourado quando sintonizado.
- **Native List:** lista original do D&D5e, com colunas, ações, ataques e dados detalhados. Só muda a apresentação do **Main Inventory**. Favorites e Bags & Containers permanecem no mesmo local nos dois modos.
- **Search** e **Sort** agem na Grid. Os modos são **Manual**, Name, Quantity, Rarity, Weight e Value. Na Native List prevalecem controles e ordenação nativos.
- **Manual:** segure/arraste o Item até uma célula vazia ou ocupada. A posição é salva em flags; o documento não é recriado. Ao usar filtros, limpe a pesquisa antes de reorganizar.
- A capacidade visual inicial é **1.000**, configurável pelo GM. Essa é uma previsão visual, **não um limite de transferência ou item**. A grid mostra inicialmente apenas as células necessárias e um mínimo de 32; não cria mil caixas vazias em toda renderização.

## Favorites

Favorites é a **barra original de atalhos** do D&D5e, reposicionada acima do Main Inventory. Ao soltar nela um Item da bolsa ou da Grid, o Item **continua no local original**: é adicionado somente um atalho nativo. Remover Favorite não apaga o Item. Favoritos já existentes de magias, recursos e Activities permanecem sob responsabilidade do sistema.

## Bags & Containers

Cada Item de tipo `container` ganha uma seção própria e expansível no rodapé. Não há limite novo de bolsas, equipá-las não altera a exibição e sua capacidade/peso/aninhamento continuam sob regras nativas.

- **Da bolsa para Favorites:** cria atalho, sem retirar da bolsa.
- **Da bolsa para Main Inventory:** altera a relação nativa `system.container`, mantendo o Item.
- **Da bolsa para outro contêiner:** encaminha o movimento pela validação do documento, incluindo autorização para revelar conteúdo do destino.
- **Da bolsa para slot do corpo:** equipa pelo fluxo da ficha, quando permitido.
- **Clique:** usa o item/Activity nativa quando disponível, caso contrário abre seus detalhes.
- **Botão direito:** menu contextual. **↗** abre a ficha nativa do contêiner.

Somente movimentos dentro do **mesmo Actor** são interceptados pela nova Grid. Drops externos (Item Piles, outra ficha, compêndio) devem usar o caminho nativo e exigem validação diferencial antes de uso em produção.

## Attunement (Sintonia)

Nos cartões e slots: **✦ verde** no canto esquerdo = Equipped; **✶ dourado** no canto direito = Attuned. Essas marcações são independentes.

O **contador ✶ Attunement atual/máximo** fica na parte superior da aba Inventory, derivado do Actor. Ao abrir o menu contextual de um Item que exige sintonia, o jogador proprietário pode **confirmar Attunement** ou **encerrá-lo**; antes de ativar, há confirmação e verificação do limite. Equipar não sintoniza automaticamente. Desequipar não encerra automaticamente a sintonia.

## Menus e Activities / DAS Core

Use o botão direito no cartão do Main Inventory, no Item de uma Bag ou no slot ocupado para visualizar ações aplicáveis. **Use / Attack** mantém o encaminhamento nativo do D&D5e, permitindo o DAS Core participar quando está ativo. **Use without DAS** só aparece se o DAS Core oferecer a API pública `api.vanilla.use`. Em todos os casos, efeitos, rolagens e consumos pertencem ao Game System/módulos responsáveis.

## Segurança e limites conhecidos

- **Ainda sem QA real no Foundry 14.371.** Testes realizados contra fontes exatas e simulação em Chromium; resultados não substituem testes numa sessão.
- Não instala nem modifica DAS, Item Piles ou D&D5e. Não aciona GM sockets nem atualizações privilegiadas para equipar outros Actors.
- Não implementa esquema de comércio próprio, migrador, overflow operacional ou enforcement de 1.000 slots.
- A seleção de modo `Versatile` durante um ataque continua delegada à Activity/DAS. Não se aplica um modificador próprio de dano.
- Itens aninhados são mostrados até cinco níveis, de acordo com o limite de profundidade de contêineres D&D5e.
- O gesto usa drag-and-drop HTML5; o temporizador de clique prolongado de 300 ms permanece pendente.
- Se um módulo externo impedir a escrita por hooks/permissões, a operação pode ser recusada; não se tenta contornar a proteção.
- O HUD da barra DAS controlando outro Actor não é alterado pelo Inventory Reimagined.

## Ajuda para relatar bugs

Informe build do Foundry, versão D&D5e, versões DAS Core/Combat UI e Item Piles, descrição do movimento (origem → destino), se o Actor tem permissão Owner, resultado esperado e log do F12. Refaça o teste num Actor de cópia para evitar alterar personagens de campanha.

## Créditos

O módulo usa **referências por caminho** aos assets do Foundry Core, sem redistribuí-los. A Grid é uma interface original inspirada na organização visual do Vault do Item Piles; não copia código-fonte ou arte daquele módulo.

Repositório: https://github.com/hammer-PvP/Inventory-Reimagined

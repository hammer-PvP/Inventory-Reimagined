# Inventory Reimagined — Manual do GM e do Jogador

**Versão 0.2.2 — Release Candidate (RC para testes locais)**  
**Ambiente-alvo:** Foundry VTT **14.371** e D&D5e **6.1.2**.

Uma apresentação alternativa para o **Character Panel** e a aba **Inventory** da ficha nativa de personagem do D&D5e. Não altera os arquivos do Game System nem substitui as abas Features, Spells, Details ou Effects. O Item continua sendo o mesmo documento do Actor.

> **Status:** Public QA, ainda não homologada em sessão Foundry real. Antes de ativar em campanhas, faça backup do mundo e teste numa cópia. A integridade de itens, permissões, comércio e combinações com módulos externos requerem QA no ambiente do GM. Veja `QA.md`.

## Configuração do GM

Em **Game Settings → Configure Settings → Module Settings**, ajuste as configurações do Inventory Reimagined:

| Opção | Padrão | Como usar |
|---|---:|---|
| Enable inventory skin | Ativado (por cliente) | Exibe ou oculta a skin após recarregar/reabrir a ficha. |
| Kg de capacidade por slot | 2 kg | Selecione o preset 1, 2, 5 ou Custom. É referência visual, não peso por Item. |
| Custom kg por slot | 2 kg | Usado quando o preset Custom for selecionado. |
| Células vazias de reserva | 10 | Define a margem de células extras; não é limite. |

O valor de slots é `floor(capacidade máxima do Actor em kg / kg por slot)`. A capacidade máxima vem do D&D5e; unidades imperiais são convertidas com a constante do sistema.

## Instalação manual

1. Baixe o arquivo **`inventory-reimagined.zip`** do Release **v0.2.2**.
2. Extraia o ZIP na pasta `FoundryVTT/Data/modules/`, resultando em `Data/modules/inventory-reimagined/module.json`.
3. Reinicie o Foundry, abra **Game Settings → Manage Modules** e ative **Inventory Reimagined**.
4. Use a ficha **nativa** de personagem do D&D5e 6.1.2. O módulo não altera outras fichas nem outras versões do sistema.
5. Em **Module Settings**, a opção **Enable inventory skin** permite retornar ao layout original após recarregar a aplicação. Desativar o módulo não apaga ou migra itens.

Depois da primeira publicação do release, o manifesto para instalação por URL será:

`https://raw.githubusercontent.com/hammer-PvP/Inventory-Reimagined/main/module.json`

**Compatibilidade opcional:** DAS Core e DAS Combat UI. Não é necessário instalar nenhum deles para usar Inventory Reimagined.

## Verificação inicial para o GM

Na **primeira ativação do módulo em cada mundo**, somente o GM recebe uma janela de verificação de equipamentos preexistentes. Revise armas, escudos, Weapon Sets e estados Equipped/Attuned, especialmente em mundos onde DAS e outras extensões já estavam em uso. Ao clicar **Entendi**, a confirmação é gravada nas configurações do mundo e **a janela não volta a aparecer**. Fechar a janela sem confirmar permite que o lembrete apareça em outra sessão.

**O aviso não executa migração, não desequipa, não encerra sintonia e não cria/exclui Items.** A equipe de QA deve investigar qualquer escudo duplicado anterior sem excluir automaticamente documentos legítimos.

## Proteção de drops de equipamentos

Um drop sobre os slots do nosso Paper Doll é interceptado na captura de eventos da ficha, para que o mesmo Item incorporado ao Actor não seja tratado também como uma importação pelo fluxo nativo de arraste. Operações simultâneas idênticas são desconsideradas enquanto estiverem pendentes, e um diagnóstico é emitido ao console se surgir um novo ID de Item durante a operação. Nenhum Item é automaticamente removido por esse diagnóstico.

Essas medidas reduzem o risco de duplicação, mas **a causa histórica não foi reproduzida/isolada em Foundry real**. Faça backup do mundo e teste em uma cópia com as combinações de módulos utilizadas pela campanha.

## Character Panel

O cabeçalho original mantém o **nome do personagem, a classe, nível, XP e os controles nativos**, sem duplicá-los na sidebar. O módulo não altera a altura, a geometria, o grid ou a tipografia desse cabeçalho. Apenas a sidebar aproveita o espaço livre sob o nome/classe, recuando automaticamente quando o texto ocupar mais espaço. O campo de nome editável continua nativo.

A ordem da sidebar agora é **Paper Doll → Weapon Sets (ao pé do retrato) → resumo compacto Weapon Attack / Spellcasting → Character Details**. O retrato continua como fundo completo e os 20 slots preservam suas posições. Os dados originais de Initiative, Speed, Proficiency, Armor Class, Exhaustion, Death Saves, HP, Temporary HP e Hit Dice ficam em Character Details, **abaixo do Paper Doll**, usando os mesmos controles D&D5e (não são campos duplicados).

### Três áreas e rolagem

A janela tem **três regiões**: (1) cabeçalho nativo fixo, (2) sidebar Paper Doll/Combat/Character Details com scroll independente e fade no topo, e (3) conteúdo principal com scroll independente para Details, Inventory, Features e Spells. Os dois conteúdos rolam para baixo do cabeçalho sem pop-ups ou telas adicionais. O botão original **Collapse Sidebar** amplia a área principal sobre a lateral; a coluna lateral não sai para fora da janela. Ao expandir novamente, ela volta com a rolagem lateral preservada.

No Details, **Ability Scores, Skills e Saving Throws permanecem componentes nativos**. Os seis Ability Scores **ficam fixos no topo e com toda a superfície de clique nativa**, enquanto Skills e Saving Throws rolam por baixo deles. O Inventory Reimagined não desloca, recorta nem recria os Ability Scores. Os controles nativos do cabeçalho da janela (arrastar, fechar, editar, Toggle Controls e copiar UUID) permanecem acessíveis. As outras abas permanecem nativas (exceto Inventory, que tem nossa Grid e opção de Native List).

Os slots inferiores não são removidos nem recortados; em janelas menores, role apenas a sidebar. Se o inventário estiver extenso, o jogador pode percorrer as Bags na área direita sem perder os slots de equipamento à esquerda.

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
- **Weapon Attack (metade esquerda):** mostra exclusivamente o bônus **Hit** e a fórmula de **Damage** da primeira Activity de ataque da arma do conjunto ativo, quando disponíveis. O nome completo fica no tooltip; clique no resumo para utilizar o fluxo nativo do item. Ao alternar Set 1/Set 2, o resumo se atualiza.
- **Spellcasting (metade direita):** mostra **Spell Attack** e **Save DC** derivados das classes conjuradoras do Actor e, quando aplicável, dos atributos de magia nativos. Em multiclasse, o maior Attack e o maior DC podem ter origens distintas; o tooltip indica a origem. Sem fonte de conjuração, exibe traços em vez de inventar valores. Bônus situacionais de Activities individuais podem diferir do resumo.

**Com DAS Combat UI 0.45.0 ativo:** o Inventory Reimagined lê os Weapon Sets do DAS. Quando sua barra está exibindo o mesmo Actor, usa `bar.setWeaponSlot` e `bar.selectWeaponSet`. **Se não houver token na Scene, não houver token selecionado ou a barra estiver em outro Actor**, o Inventory Reimagined utiliza um adaptador que importa, em tempo de execução, funções exportadas do próprio DAS e aplica a operação **ao Actor da ficha**. A identidade do Actor vem da ficha, nunca da seleção da Scene. O arraste originado na UI do DAS é reconhecido quando contém o payload esperado. O DAS não é copiado nem modificado.

**Atenção:** o adaptador alternativo usa exports internos da versão específica **DAS Combat UI 0.45.0**, não uma API pública estável de mutação por Actor. Outros releases do Combat UI exigem revalidação e a integração pode recusar a operação caso o contrato mude. O código foi testado com algoritmos reais do DAS e Actors simulados, **mas ainda não foi homologado no Foundry real**. É indispensável testar Set 1/2, bônus de AC do escudo, presença/ausência de token e operações entre clientes antes de usar em produção.

**Sem DAS:** dois conjuntos independentes armazenados pelo Inventory Reimagined e troca dos estados `system.equipped` usando operações normais dos documentos D&D5e. Em ambos os casos, itens de conjuntos inativos permanecem visíveis no painel.

## Aba Inventory: Grid / Native List

Ordem visual: **carga e contêineres nativos → contador de Attunement → Search/Sort/alternância → Favorites → Main Inventory → Bags & Containers no rodapé**.

- **Grid:** inventário principal em blocos quadrados com imagem original, borda por raridade, quantidade, usos, estrela verde quando equipado e asterisco dourado quando sintonizado.
- **Native List:** lista original do D&D5e, com colunas, ações, ataques e dados detalhados. Só muda a apresentação do **Main Inventory**. Favorites e Bags & Containers permanecem no mesmo local nos dois modos.
- **Search** e **Sort** agem na Grid. Os modos são **Manual**, Name, Quantity, Rarity, Weight e Value. Na Native List prevalecem controles e ordenação nativos.
- **Manual:** segure/arraste o Item até uma célula vazia ou ocupada. A posição é salva em flags; o documento não é recriado. Ao usar filtros, limpe a pesquisa antes de reorganizar.
- A quantidade de **slots de referência** é calculada a partir da capacidade máxima de carga do Actor, com o padrão **2 kg / slot** e arredondamento **sempre para baixo**. O valor exibido é apenas um indicador visual (por exemplo, `55/60`), **não um limite de recebimento**: mesmo acima da referência, o jogador ainda pode adicionar itens. O peso total e Encumbrance continuam sendo calculados pelo D&D5e.
- A Grid mostra **todos os itens existentes + 10 células vazias** por padrão, sem desenhar todos os slots de referência. Uma posição manual mais distante também permanece acessível.
- Em **Game Settings → Configure Settings → Module Settings → Inventory Reimagined**, o GM pode selecionar **1, 2 ou 5 kg/slot** ou um valor **Custom**, além da margem de células vazias (**5–30**, padrão 10).
- Força temporária, tamanho e outros efeitos que alterem a carga máxima do Actor são refletidos quando o Game System atualizar o valor derivado; nada é apagado ou movido pela mudança no contador.
- A configuração legada de **1.000** é somente reserva técnica para compatibilidade/migração de inventários antigos; não aparece como capacidade do personagem nem como teto de itens.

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
- **Clique no ícone de contêiner da área superior:** expande e localiza a **nossa Grid** correspondente no rodapé, em vez de abrir diretamente a lista nativa.
- **Bolsa recolhida:** arrastar um Item para seu cabeçalho guarda-o nela, mesmo sem expandir a bolsa.
- **Quiver por quantidade:** o medidor utiliza o valor atual de capacidade do documento (`system.computeCapacity()`); se o GM altera 20 para 40, a indicação acompanha essa mudança. Dez stacks de duas flechas são dez células visuais, mas vinte unidades para o contador.
- **Contêiner por peso:** exibe os valores de peso fornecidos pelo sistema, sem converter peso automaticamente em quantidade de células.
- **Contêiner por volume:** volume nominal é mostrado quando disponível; como o D&D5e não fornece volume individual confiável para todos os itens, o módulo **não inventa validação de volume**.

Somente movimentos dentro do **mesmo Actor** são interceptados pela nova Grid. Drops externos (Item Piles, outra ficha, compêndio) devem usar o caminho nativo e exigem validação diferencial antes de uso em produção.

## Attunement (Sintonia)

Nos cartões e slots: **✦ verde** no canto esquerdo = Equipped; **✶ dourado** no canto direito = Attuned. Essas marcações são independentes.

O **contador ✶ Attunement atual/máximo** fica na parte superior da aba Inventory, derivado do Actor. Ao abrir o menu contextual de um Item que exige sintonia, o jogador proprietário pode **confirmar Attunement** ou **encerrá-lo**; antes de ativar, há confirmação e verificação do limite. Equipar não sintoniza automaticamente. Desequipar não encerra automaticamente a sintonia.

## Menus e Activities / DAS Core

Use o botão direito no cartão do Main Inventory, no Item de uma Bag ou no slot ocupado para visualizar ações aplicáveis. **Use / Attack** mantém o encaminhamento nativo do D&D5e, permitindo o DAS Core participar quando está ativo. **Use without DAS** só aparece se o DAS Core oferecer a API pública `api.vanilla.use`. Em todos os casos, efeitos, rolagens e consumos pertencem ao Game System/módulos responsáveis.

## Segurança e limites conhecidos

- **A nova arquitetura de rolagens ainda não passou por QA real no Foundry 14.371.** Testes realizados contra fontes exatas e simulação em Chromium; resultados não substituem testes numa sessão.
- Não instala nem modifica DAS, Item Piles ou D&D5e. Não aciona GM sockets nem atualizações privilegiadas para equipar outros Actors.
- Não implementa esquema de comércio próprio, migrador nem restrição operacional por número de slots. A referência de 1.000 não é limite; não há overflow forçado por contagem visual.
- A seleção de modo `Versatile` durante um ataque continua delegada à Activity/DAS. Não se aplica um modificador próprio de dano.
- Itens aninhados são mostrados até cinco níveis, de acordo com o limite de profundidade de contêineres D&D5e.
- O gesto usa drag-and-drop HTML5; o temporizador de clique prolongado de 300 ms permanece pendente.
- Se um módulo externo impedir a escrita por hooks/permissões, a operação pode ser recusada; não se tenta contornar a proteção.
- **Compatibilidade DAS 0.45.0:** o caminho sem Actor na barra depende das funções exportadas dessa versão específica e precisa de QA real. Com versões diferentes, a operação pode ser recusada por segurança; não se simula token nem se altera a instalação do DAS.

## Ajuda para relatar bugs

Informe build do Foundry, versão D&D5e, versões DAS Core/Combat UI e Item Piles, descrição do movimento (origem → destino), se o Actor tem permissão Owner, resultado esperado e log do F12. Refaça o teste num Actor de cópia para evitar alterar personagens de campanha.

## Créditos

O módulo usa **referências por caminho** aos assets do Foundry Core, sem redistribuí-los. A Grid é uma interface original inspirada na organização visual do Vault do Item Piles; não copia código-fonte ou arte daquele módulo.

Repositório: https://github.com/hammer-PvP/Inventory-Reimagined

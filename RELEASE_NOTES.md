# Inventory Reimagined v0.1.4 — Public QA

**Alvo:** Foundry 14.371 / D&D5e 6.1.2 / DAS Combat UI 0.45.0 (opcional). **Versão de testes, não homologada como stable.**

## Correção principal

A ficha do Inventory Reimagined pode agora tentar equipar, substituir e alternar Set 1/2 com o DAS Combat UI ativo **sem precisar selecionar token, ter token na Scene ou apontar o HUD do DAS para o Actor da ficha**. Com o mesmo Actor na barra, usa a API pública; nos outros casos, utiliza um adaptador opcional por Actor que chama os algoritmos exportados do DAS 0.45.0 em tempo de execução.

- Não cria, clona ou redistribui documentos Item.
- Mantém as regras de Two-Handed, Shield e bloqueio de organização do DAS.
- Com DAS ausente, mantém o comportamento nativo independente da v0.1.3.
- Preserva Main Inventory, Bags & Containers, Favorites, Attunement e os dois modos Grid/Native List existentes na v0.1.3.

## Cuidados e QA

A integração alternativa depende de funções **internas exportadas** do DAS Combat UI **0.45.0**, e não de API pública estável. Se a versão do DAS mudar, revalidar antes de assumir compatibilidade. Testes automatizados passaram com código DAS real e documentos simulados; **não foi validado ainda em instância Foundry real**, nem em operações concorrentes multiusuário. Veja `QA.md`.

## Publicação

1. Do arquivo externo `inventory-reimagined 0.1.4.zip`, obtenha o `module.json` para a raiz do repositório (branch `main`).
2. Anexe o arquivo **`inventory-reimagined.zip`** contido no ZIP externo ao release com tag `v0.1.4`.
3. O manifesto usa a URL de Latest: `https://github.com/hammer-PvP/Inventory-Reimagined/releases/latest/download/inventory-reimagined.zip`.

**O ZIP interno contém os arquivos do módulo na raiz**; para instalação manual, extraia seu conteúdo dentro da pasta `Data/modules/inventory-reimagined/`.

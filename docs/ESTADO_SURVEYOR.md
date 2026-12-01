# Estado do SURVEYOR

## Mapa e Cadastro — visualização 3D

- Na publicação atual, o modo 3D fica disponível somente no servidor de desenvolvimento. A compilação de produção não oferece a opção nem carrega o globo; o restante do editor funciona em 2D.

Atualizado em 28/11/2026.

- O modo 3D monta o MapLibre sobre o mapa Leaflet oculto. Uma moldura independente cobre a tela e dá largura e altura explícitas ao contêiner MapLibre, que precisa manter sua própria posição relativa. A troca de base 2D pausa em 3D; ao iniciar uma ferramenta de desenho, o fluxo retorna ao satélite e reaplica o enquadramento.
- O worker do MapLibre usa `?worker&url` do Vite para evitar que o bundle otimizado tente carregar um arquivo irmão inexistente ou transforme o worker com o cliente HMR. Falhas de inicialização do worker agora mostram um aviso visível; erros de fonte continuam identificados.
- O canvas do MapLibre permanece sem filhos controlados pelo React, e avisos são irmãos do contêiner. Os botões de centralizar, localização e zoom usam o motor ativo; em 3D, chamam o controlador MapLibre.
- Verificação na rota `/mapa/trabalho/`: a seleção “Mapa 3D” exibiu satélite e relevo em perspectiva; a troca para satélite e de volta ao 3D também funcionou, e o botão de aproximação alterou a vista. `npm run typecheck`, `npm run build` e `git diff --check` aprovados. O build emitiu o aviso já esperado de chunk MapLibre acima de 1 MB.

- No modo 3D, Globe3D espelha as feições canônicas já usadas pelo Leaflet: polígonos, multipolígonos, linhas e pontos visíveis, mantendo seleção e simbologia. Para Polígono, a prévia mostra linha, preenchimento e vértices; o desenho permanece em 3D e pode ser concluído ao clicar no primeiro vértice ou por duplo clique. Cancelar segue pela ação existente de descartar o rascunho.
- A seleção de um Polygon simples abre a edição de vértices no MapLibre. Arrastar um vértice do anel externo atualiza a feição canônica do projeto; as coordenadas seguem em WGS84, e a geometria preserva furos, propriedades, Z e outros vértices.
- GeoJSON/KML/Shapefile mantêm o importador existente. As feições importadas são entregues à fonte GeoJSON do MapLibre, e a câmera ativa usa fitBounds do 3D. A lógica foi integrada, mas o seletor real de arquivo não foi concluído no navegador porque o Chrome bloqueou o acesso do controlador a arquivos locais; nenhuma permissão foi ampliada.
- Evidência manual na rota real e no modo 3D: polígono sintético em Salvador apareceu durante a prévia, foi finalizado e pôde ser editado; o arraste de V-01 atualizou as coordenadas. A geometria sintética foi removida por Desfazer e não foi salva. npm run typecheck e npm run build passaram; a revisão independente não encontrou problemas. O build ainda avisa que o chunk MapLibre passa de 1 MB.
- Limite: edição de vértices em 3D cobre o anel externo de Polygon simples. MultiPolygon, furos, linhas e pontos são exibidos; ferramentas não portadas continuam no fluxo 2D.
- A visualização 3D consulta a cobertura global de edifícios Overture em PMTiles por HTTP Range, desenhando as camadas `building` e `building_part` a partir do zoom 11. O protocolo PMTiles é registrado uma vez para o MapLibre. As geometrias do projeto continuam acima das edificações.
- Alturas usam `height` ou três metros por pavimento, com três metros como valor mínimo/padrão; a base usa `min_height` ou `min_floor`. As cores usam telhado/fachada quando os atributos estão preenchidos e branco quando não há cor, com gradiente vertical. Uma camada OSM/OpenFreeMap fica preparada como alternativa quando o arquivo global falha; falhas de edifícios não bloqueiam satélite ou relevo.
- Conferência direta dos tiles globais em z14 retornou 10.083 edifícios em Salvador, 14.647 em Camaçari, 564 em São Miguel das Matas e 1.426 em Londres. Os atributos de cor apareceram em 1 feição em Salvador, nenhuma nas outras duas amostras baianas e 112 em Londres; quando faltam, usa branco.
- Atribuição: Overture Maps Foundation e contribuidores do OpenStreetMap. A cobertura é global, mas pode haver lacunas e precisão menor em regiões com dados derivados de modelos de imagem. A fonte pública consultada é o arquivo mensal de tiles de inspeção do Overture, cujos formatos/camadas podem mudar; não é uma fonte de produção estável.
- Em produção, os blocos Terrarium de relevo são servidos pelo Worker de geosserviços em `/terrain/{z}/{x}/{y}.png`; o proxy valida coordenadas, tamanho e tipo PNG, aplica CORS por allowlist e cache. A rota do Worker deve ser atualizada antes do site para evitar 404 no modo 3D.
- Limite: os volumes não são fotogrametria nem modelos texturizados de telhados/fachadas como no Google Earth. A visualização desta atualização foi validada por leitura direta dos tiles, compilação e typecheck; não foi feita conferência em navegador.


## Telas de geração

Atualizado em 28/11/2026.

- Memorial, Croqui, Prancha Técnica, Carta de Confrontação, Planilha ODS, Relatório Ambiental, Central de Lotes e os fluxos de `GenerationWorkspace` (Planialtimetria/MDT, Perímetro por Azimute e REURB) compartilham cabeçalhos, títulos laterais, barra de prévia, estados vazios e navegação de etapas.
- Os fluxos baseados em documentos usam uma moldura única de painel lateral e área principal, com rolagem interna; os controles especializados de cada ferramenta foram preservados.
- As prévias vazias de Memorial, Croqui, Prancha, Confrontação, ODS, Relatório Ambiental, Central de Lotes e `GenerationWorkspace` usam o mesmo cartão centralizado.
- Foram removidas do Croqui e da Prancha Técnica as duas explicações apontadas pelo usuário.
- Prancha Técnica e `GenerationWorkspace` usam os mesmos breakpoints principais de empilhamento do Memorial; a Prancha remove a moldura interna redundante.

## Navegação do estúdio de geração

- As 11 rotas de geração e consulta técnica exibem a moldura `GenerationStudioFrame`, com logo oficial, retorno à tela inicial e cabeçalho da conta. O trilho contextual aparece nas 10 rotas baseadas em projeto; a Consulta Pública CAR mantém a busca própria porque não usa projeto salvo.
- Em desktop, os editores documentais, Croqui e `GenerationWorkspace` apresentam a prévia no centro e os controles existentes à direita; a barra de edição da Prancha fica acima da prévia. Consulta CAR apresenta o mapa no centro com busca e resultados à direita.
- Os ícones acionam as etapas existentes em Croqui, Prancha Técnica, Carta, Planilha ODS, Relatório Ambiental, MDT, Perímetro por Azimute, REURB e Central de Lotes. Projeto permanece disponível sem seleção; as demais ferramentas ficam desabilitadas até a página confirmar que o projeto foi carregado. O destaque acompanha o botão Próximo e a navegação por ícone.
- No Memorial, os ícones acionam Projeto, Dados, Edição do memorial, Edição de confrontantes e Assinaturas. A edição de confrontantes fica dentro do Memorial e salva no registro compartilhado usado pelo Croqui e pela Prancha; não encaminha para a Carta de Confrontação. Importar, recuperar ou remover um projeto pede confirmação antes de descartar alterações pendentes; os campos ficam bloqueados durante o salvamento.
- O usuário confirmou manter a disposição atual dos painéis; no Memorial, a prévia continua à direita.
- A barra superior preserva instalação PWA, notificações, plano e acesso ao perfil. Os formulários, etapas, prévias e ações específicas continuam nas telas existentes.
- Em telas estreitas, os ícones contextuais passam para uma faixa horizontal. A moldura fica limitada às rotas listadas no `WorkspaceLayout`; a home, o mapa principal e as demais áreas mantêm seu shell anterior. O botão flutuante de cookies aparece apenas na tela principal; a faixa inferior “Área de geração” foi removida.
- Verificação automatizada anterior à última revisão: `npm run verify` aprovado e rota local respondeu HTTP 200. Para esta correção, `npm run typecheck` passou e `git diff --check` não encontrou erros de whitespace. Não foi feita validação visual/interativa em navegador.
- Retorno de captura: aumentei a barra de prévia para 72 px em desktop e dei maior contraste ao ícone ativo. A correção recebeu revisão estática; ainda não foi conferida no navegador.
- Memorial: durante a busca de dados, o overlay cinza global aprovado pelo usuário permanece. Os overrides antigos de uma linha, da faixa de 94 px para tablet e do aviso de ambiente agora se aplicam somente a shells legados; no estúdio, o grid separa cabeçalho, aviso opcional, rail e conteúdo, inclusive nos breakpoints responsivos.

## Sessão e preferências de privacidade

- A tela protegida informa quando não consegue validar a sessão, sem classificar automaticamente toda falha da API como queda de conexão.
- Durante indisponibilidade de autenticação, as preferências continuam no navegador e não são enviadas com uma sessão não confirmada. A sincronização pode ser retomada quando o estado da autenticação voltar a `ready`.

## Verificação anterior (22/11/2026)

- `npm run typecheck`: executado após a ampliação; resultado final registrado no log de execução.
- `git diff --check`: executado; sem erros de whitespace (Git emitiu somente avisos de conversão CRLF/LF em arquivos preexistentes modificados).
- Não foi feita verificação visual pós-alteração em navegador. As capturas fornecidas serviram para identificar diferenças anteriores.
- Alterações locais preexistentes em `public/_headers`, `vite.config.ts`, `.claude/` e scripts de carga foram preservadas.

- Ajuste posterior às capturas: as regras do shell passaram a fixar o cabeçalho em 64 px, aumentar a barra da prévia para 72 px em desktop e corrigir a grade documental da Prancha diante da cascata global. A revisão foi estática; `npm run verify` e a resposta HTTP acima são evidências anteriores ao ajuste. A validação visual da versão corrigida não foi feita.

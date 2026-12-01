# Arquitetura visual das telas de geração

Atualizado em 28/11/2026.

## Composição

- O Memorial define o padrão visual de referência: shell de viewport inteira, navegação de etapas no topo, painel lateral de configuração e área de prévia em fundo neutro.
- O Croqui mantém seus componentes e controles geográficos próprios, mas compartilha a proporção do shell, a rolagem interna do painel e o rodapé de etapa fixo.
- Memorial, Croqui e as telas com `DocumentWorkflowBar` usam o mesmo padrão de moldura, painel lateral, barra da prévia e cartões de estado vazio.
- `GenerationPreviewEmptyState` e `generation-workspace.css` fornecem os componentes e estilos comuns. A cobertura inclui Prancha Técnica, Carta de Confrontação, Planilha ODS, Relatório Ambiental, Central de Lotes e `GenerationWorkspace` (Planialtimetria/MDT, Azimute e REURB).
- `DocumentWorkflowBar` importa a folha compartilhada para os fluxos que usam a barra. As páginas no shell `document-workflow` compartilham a altura disponível e rolagem interna, enquanto os controles e editores específicos permanecem próprios de cada ferramenta.
- A Central de Lotes usa o mesmo cabeçalho principal e área vazia centralizada, mantendo a configuração do pacote de documentos em sua etapa específica.

## Casca compartilhada do estúdio

- `WorkspaceLayout` reconhece uma lista explícita de 11 rotas de geração e consulta técnica e escolhe `GenerationStudioFrame` somente nelas.
- `GenerationStudioFrame` mostra ferramentas contextuais nas 10 rotas de geração baseadas em projeto; a Consulta Pública CAR fica fora do trilho por usar pesquisa pública sem projeto salvo. Os ícones acionam etapas reais dentro do módulo atual, e o estado ativo acompanha os controles de navegação das páginas.
- O ícone Projeto permanece habilitado. Cada página libera as demais ferramentas quando confirma que o projeto selecionado terminou de carregar; a moldura recebe esse estado da tela atual, sem depender de um ID antigo na sessão ou apenas de um parâmetro na URL.
- No Memorial, “Editar confrontantes” abre o editor local ao módulo. Ele persiste no registro compartilhado de confrontantes, preservando o uso posterior pelo Croqui e pela Prancha Técnica, sem navegar para a Carta. Troca, importação, recuperação e remoção de projeto confirmam o descarte de edições pendentes; os campos e a gleba ficam bloqueados durante o salvamento.
- Logo, retorno e cabeçalho da conta são renderizados na moldura compartilhada. A antiga faixa inferior com o nome da área foi removida.
- O usuário confirmou preservar a disposição atual dos painéis e corrigir as funções dos ícones; este ajuste não altera a posição de formulário e prévia nas páginas.
- O trilho contextual é vertical em telas largas e horizontal em larguras de até 720 px. PWA, notificações, plano e perfil continuam acessíveis no cabeçalho.
- O botão flutuante de preferências de cookies aparece somente na rota raiz (`/`).
- No Memorial, `GlobalLoading` mantém a máscara cinza durante a carga. O grid do shell separa cabeçalho, aviso opcional, rail e conteúdo. Em `institutional.css`, os overrides responsivos legados de linha única, de 94 px e de aviso ficam restritos a shells sem `generation-studio-host`; `memorial.css` não define mais uma linha duplicada para o shell novo.

## Limites

Os editores mantêm ferramentas e conteúdo específicos do produto. Esta padronização trata da moldura, ocupação da viewport, comportamento responsivo e posicionamento das ações, sem unificar ou alterar a lógica de geometria, persistência ou exportação.

## Autenticação e preferências locais

- `Protected` apresenta a falha como sessão não validada; a mensagem detalhada vem de `AuthContext` e pode indicar indisponibilidade da API.
- `CookiePreferences` mantém a preferência local durante `offline`, sem chamadas autenticadas nem retry de nuvem até a sessão estar `ready`. A escolha local segue disponível para sincronização posterior.

## Ajuste da moldura após retorno visual

- A moldura do estúdio usa um cabeçalho de 64 px e especificidade maior que as regras globais de `document-workflow`, evitando que essas regras alterem as linhas do shell. A barra de prévia reserva 72 px em desktop para afastar os controles do topo.
- Na Prancha, a grade desktop reserva a coluna principal para a prévia e a coluna lateral para os controles; a barra de edição fica no topo da coluna principal. A conferência visual desta revisão ainda não foi feita.

## Editor de mapa 2D/3D

- O release de produção permanece em 2D: o seletor e o carregamento do globo são habilitados apenas em desenvolvimento (`import.meta.env.DEV`). O MapLibre 3D só volta ao site publicado quando o relevo público estiver disponível.

- `OperationalMap` mantém Leaflet para desenho e MapLibre para o modo 3D. A seleção do globo oculta o elemento Leaflet e suspende a aplicação de bases 2D; ferramentas de desenho retornam ao satélite e restauram o enquadramento sincronizado.
- `Globe3D` posiciona o contêiner MapLibre dentro de uma moldura de viewport separada. A altura e largura explícitas impedem que a regra `position: relative` do próprio MapLibre reduza o canvas a zero.
- `setWorkerUrl` recebe a URL emitida pelo Vite com `?worker&url`; assim o worker não é procurado ao lado de `node_modules/.vite/deps/maplibre-gl.js` nem transformado como um módulo normal de desenvolvimento.
- O contêiner passado ao MapLibre fica livre de filhos controlados pelo React. Mensagens de estado são renderizadas como elementos irmãos, evitando que a reconciliação remova o canvas ou os controles do mapa.
- `Globe3D` expõe um controlador pequeno para centralizar e aproximar/afastar. Os botões existentes no editor direcionam para esse controlador em 3D e para Leaflet em 2D; o centro e o zoom ficam sincronizados no estado do editor.
- Falhas do worker sem `sourceId` exibem um aviso de falha do renderizador; falhas de fonte continuam identificadas como camada de imagem ou relevo.
- `Globe3D` registra uma vez o protocolo PMTiles no MapLibre e usa o arquivo global de edifícios Overture (`2026-11-18.0`) por leitura HTTP Range. As camadas `building` e `building_part` usam extrusão a partir do zoom 11, sob as feições GeoJSON do imóvel. O arquivo não é baixado integralmente: o protocolo consulta os metadados e os blocos dos tiles necessários à vista.
- Altura usa `height` ou `num_floors × 3 m`, com mínimo/padrão de 3 m; a base usa `min_height` ou `min_floor × 3 m`. A cor prioriza `roof_color` e `facade_color` e reconhece variantes de grafia/cores OSM; quando o dado não contém cor válida, a extrusão é branca. O gradiente vertical dá sombreamento aos volumes.
- OpenFreeMap/OpenMapTiles permanece como camada alternativa oculta, ativada se a integração global falhar. Atribuição declara Overture Maps Foundation e contribuidores do OpenStreetMap. Tiles de inspeção mensais são uma fonte pública variável e não têm garantia de estabilidade para produção; a fonte global também pode ter lacunas ou menor precisão em regiões com menos dados.
- O relevo usa `/terrain/{z}/{x}/{y}.png`: no desenvolvimento, Vite encaminha ao endpoint Terrarium; em produção, o frontend chama o Worker de geosserviços, que valida limites z/x/y, faz proxy do PNG com CORS permitido e cache e só aceita imagens de até 4 MiB. Esse Worker precisa ser publicado antes do frontend.
- Os volumes são extrusões cartográficas, não modelos fotogramétricos texturizados. A verificação complementar leu tiles em quatro regiões e validou typecheck/build, sem automação de navegador.

### Desenho, importação e edição de polígonos em 3D

- OperationalMap.features segue como fonte única; Globe3D recebe uma coleção GeoJSON derivada desse estado e do estado draft. A ordem muda explicitamente entre [longitude, latitude] do GeoJSON e [latitude, longitude] dos callbacks de desenho.
- Eventos do MapLibre encaminham cliques, seleção, menu contextual e conclusão aos handlers já usados pelo editor. A prévia é atualizada em fonte GeoJSON, sem manter uma segunda cópia persistente.
- Vértices arrastáveis são criados para Polygon simples no anel externo. O arraste atualiza a prévia no MapLibre e, ao terminar, encaminha a mudança para a feição canônica. A substituição preserva anéis internos, propriedades, ordem dos demais vértices e Z.
- O importador continua sendo o pipeline comum GeoJSON/KML/Shapefile. fitFeaturesInActiveMap escolhe MapLibre quando 3D está ativo e chama fitBounds, pois o mapa Leaflet está oculto.
- Limite validado: a edição 3D não cobre MultiPolygon nem anéis internos; geometrias desses tipos podem ser exibidas. Ferramentas que ainda dependem do Leaflet voltam ao modo 2D.
- Validação manual confirmou desenho, finalização e arraste de vértice no modo 3D com geometria sintética; o rascunho foi removido sem salvar. A confirmação manual de importação pelo seletor permanece pendente porque o navegador não autorizou o controlador a selecionar arquivos locais; não foi alterada permissão de segurança.

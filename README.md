# StyleUp

Sistema de catalogação de vestuário masculino por foto, com recomendação de looks conforme clima, ocasião, estilo e pedido em texto livre. Projeto da disciplina de **Projeto de Software** — Engenharia de Computação e Automação, UFMT.

> **Fonte única de documentação:** este `README.md` consolida instalação, operação, arquitetura, banco de dados, motor de recomendação, visão computacional, testes, LGPD, pendências e solução de problemas. Referências bibliográficas extensas de pesquisa e capturas antigas (nov/2026) foram removidas da árvore de trabalho e continuam acessíveis pelo histórico do Git.

## Sumário

1. [Arquitetura e estrutura](#1-arquitetura-e-estrutura)
2. [Como rodar](#2-como-rodar)
3. [Banco de dados e migrações (Supabase)](#3-banco-de-dados-e-migrações-supabase)
4. [Variáveis de ambiente](#4-variáveis-de-ambiente)
5. [API e contratos principais](#5-api-e-contratos-principais)
6. [Motor de recomendação, taxonomia e visão](#6-motor-de-recomendação-taxonomia-e-visão)
7. [Testes e avaliação (acurácia e desempenho)](#7-testes-e-avaliação-acurácia-e-desempenho)
8. [Requisitos não funcionais](#8-requisitos-não-funcionais)
9. [Resumo das evoluções recentes](#9-resumo-das-evoluções-recentes)
10. [Pendências do time e Documento de Visão](#10-pendências-do-time-e-documento-de-visão)
11. [Solução de problemas comuns](#11-solução-de-problemas-comuns)

---

## 1. Arquitetura e estrutura

```text
┌────────────┐   foto   ┌──────────────────────────┐        ┌───────────────┐
│  Frontend  │─────────▶│         FastAPI          │───────▶│   Supabase    │
│ React/PWA  │◀─────────│ visão · motor · feedback │◀───────│ Postgres+Auth │
└─────┬──────┘  looks   └────────────┬─────────────┘        │ +Storage (RLS)│
      │ recorte da peça (WebP)       │                      └───────────────┘
      └─────────────────────────────▶│ Storage    Open-Meteo (clima, sem chave)
```

### Módulos

| Módulo | Onde está | O que faz |
|---|---|---|
| M1–M2 Catalogação | `backend/app/services/visao.py`, `cor.py`, `taxonomia.py` | Recorta a peça (`rembg`/U²-Net), classifica em zero-shot (FashionCLIP 2.0) e nomeia a cor |
| M3 Guarda-roupa | `backend/app/routers/pecas.py` | Cadastro, listagem, edição, disponibilidade e remoção (incluindo a foto no Storage) |
| M4 Contexto | `backend/app/services/clima.py`, `interpretacao.py` | Clima (Open-Meteo com cache) e interpretação de pedidos em texto livre |
| M5 Recomendação | `backend/app/services/recomendador.py` | Filtros com degradação graciosa → combinações → score de 5 critérios → 3 looks diversos (MMR) |
| M6 Explicação e feedback | `backend/app/services/explicacao.py`, `routers/feedback.py` | Justificativa por template, registro de votos e métricas (Hit Rate@3 / Precision@3) |
| Privacidade (LGPD) | `backend/app/routers/perfil.py`, `termo.py` | Consentimento versionado, exportação JSON e exclusão definitiva da conta |
| Acesso a dados | `backend/app/repositorio/` | Implementação Supabase (um cliente por requisição) ou memória (demonstração e testes) |
| Frontend SPA/PWA | `frontend/src/` | React 18, TypeScript, Vite 6 e `vite-plugin-pwa` com cópia offline do guarda-roupa por usuário |

### Rotas do frontend

- `/` — Início (`Home.tsx`)
- `/guarda-roupa` — Guarda-roupa com abas por papel: Camisetas (`superior`), Calças (`inferior`), Sapatos (`calcado`), Terceira peça (`sobreposicao`) e Acessórios (`acessorio`)
- `/gerador` — Gerador de looks (`/recomendar` redireciona para cá)
- `/cadastrar` — Cadastro e análise de foto
- `/comunidade` — Curadoria editorial estática (sem backend)
- `/perfil` — Perfil, métricas, pesos, exportação de dados, privacidade e exclusão de conta

Imagens estáticas do frontend ficam em `frontend/public/images/` (`inicio.jpg`, `login.png`, `estilos1.png`, `estilos2.png`, `estilos3.png`, `frame_novos.png`).

### Pilha de tecnologias

- **Frontend:** React 18.3, React Router 6, TypeScript 5.7, Vite 6, `vite-plugin-pwa`, `@supabase/supabase-js` 2.47.
- **Backend (núcleo leve):** Python 3.12, FastAPI 0.115, Uvicorn 0.34, Pydantic 2.10, `httpx` 0.28, `PyJWT[crypto]` 2.10, `supabase-py` 2.11, NumPy 2.2, Pillow 11.1, `pytest` 8.3.
- **Backend (visão, opcional, ~2 GB):** PyTorch ≥ 2.5, `transformers` ≥ 4.48, `rembg` ≥ 2.0.60 (`u2net`), `onnxruntime` ≥ 1.20.
- **Infraestrutura externa:** Supabase (PostgreSQL 15+, Auth, Storage com RLS) e Open-Meteo (API gratuita de clima, sem chave).

---

## 2. Como rodar

| Modo | Precisa de | Para quê |
|---|---|---|
| **Demonstração** | Python e Node | Ver o sistema, desenvolver o front, apresentar sem rede |
| **Real, sem visão** | + projeto no Supabase | Usar com dados reais (extrai cor automática e confirma categoria à mão) |
| **Real, completo** | + `requirements-visao.txt` (~2 GB) | Remoção de fundo (`.webp`) e classificação automática por foto |

### Atalho no Windows (`rodar_projeto.bat`)

Na raiz do projeto, execute `rodar_projeto.bat`. Ele:
1. Cria `backend\.venv` e instala `backend\requirements.txt` (se ainda não existirem).
2. Roda `npm install` em `frontend\` (se `node_modules` não existir).
3. Encerra processos antigos nas portas `8000` e `5173`.
4. Sobe Backend (`http://localhost:8000/docs`) e Frontend (`http://localhost:5173`) em janelas separadas e abre o navegador.

> **Atenção:** se `.env` ou `frontend\.env.local` não existirem, o `.bat` copia os arquivos `.env.example`, que contêm URLs placeholder (`https://xxxxxxxxxxxx.supabase.co`). Para rodar em **modo real**, preencha com as chaves do Supabase. Para rodar em **modo demonstração**, deixe `SUPABASE_URL`/`SUPABASE_ANON_KEY` (e as `VITE_*`) vazios.

### 2.1 Modo demonstração (sem Supabase)

Sem `SUPABASE_URL`/`SUPABASE_ANON_KEY` na API e sem `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` no front, o sistema liga o modo demonstração automaticamente: dados em memória, guarda-roupa de exemplo e login com qualquer e-mail.

```bash
# Terminal 1 — API
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows CMD (PowerShell: .venv\Scripts\Activate.ps1 | Linux/macOS: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev                       # http://localhost:5173
```

- A API registra no log: `MODO DEMONSTRAÇÃO: dados em memória e login fictício`.
- Os dados somem quando a API reinicia. `POST /demo/reiniciar` restaura o guarda-roupa de exemplo.
- **Os dois lados (API e front) precisam estar no mesmo modo.** Com `AMBIENTE=producao`, o modo demonstração nunca é ativado.

### 2.2 Modo real (Supabase)

1. Aplique as migrações `0001` a `0006` no SQL Editor do Supabase (ver [seção 3](#3-banco-de-dados-e-migrações-supabase)).
2. Copie `.env.example` → `.env` (raiz) e `frontend/.env.example` → `frontend/.env.local` e preencha as chaves (ver [seção 4](#4-variáveis-de-ambiente)).
3. Suba a API e o frontend:
   ```bash
   # Terminal 1 — API (carrega ../.env automaticamente; --env-file também pode ser passado)
   cd backend
   .venv\Scripts\activate
   uvicorn app.main:app --reload --reload-dir app --port 8000

   # Terminal 2 — Frontend
   cd frontend
   npm run dev
   ```
4. Confira em `http://localhost:8000/saude`: `supabase_configurado: true` e `modo_demo: false`.

### 2.3 Visão computacional (opcional)

```bash
cd backend
# Em máquina sem GPU, instale o PyTorch de CPU antes (bem menor):
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-visao.txt
```

- Na primeira subida, a API baixa `u2net` (`rembg`) e `patrickjohncyh/fashion-clip` em segundo plano (`AQUECER_MODELOS=true`). Enquanto carrega, o restante da API responde normalmente.
- Acompanhe em `GET /saude`: `visao.situacao` passa de `aquecendo` para `pronto`.
- **Sem essas dependências**, `POST /pecas/analisar` não falha: extrai a cor predominante da região central da imagem e devolve para confirmação manual de categoria.
- **Dica para apresentação:** suba a API alguns minutos antes e confirme `visao.situacao: "pronto"` em `/saude` (ou faça uma análise de foto prévia).

### 2.4 Docker (apenas API)

O `docker-compose.yml` sobe **somente a API** (com visão e um volume `modelos` em `/root/.cache` para não baixar os modelos a cada recriação). O frontend continua via `npm run dev` ou `npm run build`.

```bash
docker compose up --build
```

Para construir uma imagem leve sem visão, passe `ARG COM_VISAO=false` no `backend/Dockerfile`.

### 2.5 Parando os servidores

Pressione `Ctrl + C` em cada terminal.

---

## 3. Banco de dados e migrações (Supabase)

Execute os arquivos de `supabase/migrations/` **em ordem**, um de cada vez, no **SQL Editor** do Supabase (ou via `supabase db push`). Leia a nota de impacto no topo de cada arquivo antes de rodar em bancos com dados reais.

| Ordem | Arquivo | O que faz | Impacto em dados existentes |
|---|---|---|---|
| 1 | `0001_schema.sql` | Tabelas iniciais (`perfis`, `pecas`, `contextos`, `looks`, `look_pecas`, `feedback`, `preferencias`) | Criação inicial |
| 2 | `0002_rls.sql` | Habilita RLS em todas as tabelas e cria o bucket privado `pecas` | Isolamento por usuário |
| 3 | `0003_privacidade_e_conta.sql` | Remove `latitude`/`longitude` de `contextos`, cria `consentimentos` e função SQL de exclusão de conta | **Apaga coordenadas já gravadas** (irreversível); usuários antigos passam a ver o termo no próximo acesso |
| 4 | `0004_codigo_metricas_e_validacoes.sql` | Contador atômico por usuário para código `CLO-XXXXXX`, view `metricas_recomendacao` com `security_invoker`, constraint `pesos_validos`, RPC `aprovacao_por_categoria` | Códigos atuais preservados (contador parte do maior já usado); pesos inválidos voltam ao padrão; formato da view muda |
| 5 | `0005_looks_estilo_e_acessorios.sql` | Looks salvos, coluna `estilo` em `contextos`, papel `acessorio` no enum e gravação atômica de recomendação via RPC | Apenas aditivo; **valores de enum não podem ser removidos depois** |
| 6 | `0006_terceira_peca.sql` | Move `moletom` e `sueter` de `superior` para `sobreposicao` (terceira peça) | Atualiza `papel` de peças existentes com essas categorias; não altera `look_pecas` históricos |

- **Idempotência:** as migrações `0003` a `0006` podem ser executadas mais de uma vez sem erro.
- **Reversão:** scripts em `supabase/migrations/reverter/` — execute na ordem inversa (`0006` → `0005` → `0004` → `0003`).
- **Storage (`bucket pecas`):** deve permanecer **privado**, com arquivos enviados para `<id-do-usuario>/`. O recorte de fundo é enviado em **WebP** (`image/webp`, sufixo `-recorte.webp`, lado máximo 768 px). A migração `0002` aceita qualquer MIME type; caso exista restrição manual no painel do Supabase, libere `image/webp` além de `image/jpeg` e `image/png`.

---

## 4. Variáveis de ambiente

**Nunca commite `.env` nem cole `SUPABASE_JWT_SECRET` em prints, slides ou conversas.**

### Backend — `.env` (raiz do projeto, baseado em `.env.example`)

O `backend/app/config.py` carrega automaticamente o `.env` da raiz via `load_dotenv(..., override=False)` (exceto quando `AMBIENTE=teste`). Variáveis já definidas no sistema operacional têm precedência.

| Variável | Padrão | Descrição |
|---|---|---|
| `SUPABASE_URL` | *(vazio)* | URL do projeto (`https://<id>.supabase.co`). Sem ela + anon key, entra em modo demo |
| `SUPABASE_ANON_KEY` | *(vazio)* | Chave `anon` / pública do projeto Supabase |
| `SUPABASE_JWT_SECRET` | *(vazio)* | Apenas para projetos que assinam JWT com **HS256**. Projetos **ES256/RS256** validam via JWKS público |
| `MODELO_CLIP` | `patrickjohncyh/fashion-clip` | Modelo zero-shot no Hugging Face (fallback automático: `openai/clip-vit-base-patch32`) |
| `AQUECER_MODELOS` | `true` | Carrega `rembg` e FashionCLIP em segundo plano na subida da API |
| `USAR_LLM` | `false` | Explicação por LLM (opcional; modo template atende ao RNF14) |
| `APRENDER_PESOS` | `false` | Habilita reajuste automático dos 5 pesos pelo feedback (desligado por padrão; ver [seção 6](#6-motor-de-recomendação-taxonomia-e-visão)) |
| `JANELA_FEEDBACK` | `200` | Quantidade de feedbacks recentes usados na preferência por categoria |
| `ORIGENS_PERMITIDAS` | `http://localhost:5173` | Lista separada por vírgula de origens CORS autorizadas |
| `AMBIENTE` | `desenvolvimento` | `desenvolvimento` \| `producao` (em `producao`, `modo_demo` é sempre `false`) |
| `MODO_DEMO` | `auto` | `auto` \| `true` \| `false` |
| `VERSAO_TERMO` | `2026-11-v1` | Versão vigente do termo LGPD. Alterar o valor força novo aceite de todos os usuários |
| `EXIGIR_CONSENTIMENTO` | `true` | Exige aceite do termo vigente nas rotas de dados (`false` facilita testes locais) |

### Frontend — `frontend/.env.local` (baseado em `frontend/.env.example`)

| Variável | Descrição |
|---|---|
| `VITE_SUPABASE_URL` | Mesma URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Mesma chave `anon` do projeto |
| `VITE_API_URL` | URL do backend FastAPI (ex.: `http://localhost:8000`) |

---

## 5. API e contratos principais

Documentação interativa disponível em `http://localhost:8000/docs` (Swagger UI).

### Rotas

| Grupo | Método e caminho | Função |
|---|---|---|
| Infra | `GET /saude` | Status, ambiente, `supabase_configurado`, `modo_demo`, `visao` e `versao_termo` |
| Peças | `GET /pecas/taxonomia` | Lista das 32 categorias |
| Peças | `GET /pecas/cores` | Lista das 21 cores reconhecidas |
| Peças | `POST /pecas/analisar` | Analisa foto (recorte WebP, categoria, atributos, cor, `confianca_baixa`) |
| Peças | `POST /pecas` · `GET /pecas` · `PATCH /pecas/{id}` · `DELETE /pecas/{id}` | CRUD de peças (editar `cor_hex` recalcula `cor_hsv` e `neutra`) |
| Recomendação | `GET /eventos` · `GET /estilos` · `GET /inspiracoes` | Catálogos de entrada do gerador |
| Recomendação | `POST /recomendacoes` | Gera até 3 looks (`evento` opcional; aceita `texto`, `estilo`, `inspiracao`, clima/coordenadas) |
| Recomendação | `GET /looks` · `PUT /looks/{look_id}/salvo` | Histórico e marcação de looks salvos |
| Feedback | `POST /feedback` · `GET /metricas` | Registra aprovação/rejeição e retorna Hit Rate@3 e Precision@3 do usuário |
| Perfil / LGPD | `GET /perfil` · `PUT /perfil` | Consulta e atualização do perfil |
| Perfil / LGPD | `GET /perfil/termo` | Termo de consentimento vigente |
| Perfil / LGPD | `POST /perfil/consentimento` · `DELETE /perfil/consentimento` | Registra ou revoga consentimento |
| Perfil / LGPD | `GET /perfil/exportar` · `DELETE /perfil` | Exportação JSON dos dados e exclusão definitiva da conta + fotos |
| Demo *(só em modo demo)* | `POST /demo/fotos` · `GET /demo/fotos/{caminho}` · `POST /demo/reiniciar` | Upload em memória e reset do guarda-roupa de exemplo |

### Comportamentos e regras importantes

- **Autenticação e isolamento:** aceita JWT `ES256`/`RS256` (via `/.well-known/jwks.json`) e `HS256` (`SUPABASE_JWT_SECRET`), com tolerância de relógio de 60 s e `verify_iat=False`. Cada requisição cria seu próprio cliente Supabase com o JWT do usuário em `ClientOptions(headers=...)`, aplicando RLS no Postgres **e** no Storage.
- **Consentimento (LGPD):** rotas de peças, recomendação e feedback retornam `403` (`consentimento_pendente`) enquanto o usuário não aceitar `VERSAO_TERMO`. Rotas de perfil/direitos permanecem acessíveis. `latitude`/`longitude` só são enviadas ao Open-Meteo se a finalidade opcional `localizacao` estiver aceita, sempre arredondadas (~1 km) e nunca gravadas.
- **Padronização de erros:** todas as falhas respondem `{"erro": "...", "codigo": "...", "detail": "..."}` em português (e `protocolo` em `500`, preservando cabeçalhos CORS mesmo fora do `CORSMiddleware`). Erros do Supabase são traduzidos para `409` (duplicidade), `401` (sessão), `403` (permissão), `503` (rede) e `500` (`migracao_pendente`).
- **Validação de entrada:** `PecaEntrada` calcula `cor_hsv` e `neutra` a partir do hex quando omitidos e exige coerência entre `categoria` e `papel` (`422` se incoerente). Peças malformadas no banco são ignoradas com aviso no log.
- **Remoção efetiva:** `DELETE /pecas/{id}` retorna `502` se a foto não puder ser apagada do Storage (não deixa arquivo órfão). `DELETE /perfil` apaga toda a pasta do usuário no bucket (com paginação), confere a remoção e só então remove o usuário via função SQL (`on delete cascade`).
- **Cabeçalhos HTTP:** `X-Tempo-ms` (instrumentação de RNF01/RNF02), `Cache-Control: no-store` em rotas com dados pessoais, `X-Content-Type-Options: nosniff` e `Referrer-Policy: no-referrer`.
- **Concorrência:** rotas pesadas (`/pecas/analisar` e `/recomendacoes`) usam `def` (threadpool do FastAPI) para não bloquear o event loop nem `/saude`.

---

## 6. Motor de recomendação, taxonomia e visão

### Taxonomia (32 categorias em 5 papéis)

Definida em `backend/app/services/taxonomia.py`. Adicionar uma peça nova exige apenas editar esse arquivo — sem retreino.

- **Superior (5):** `camiseta`, `regata`, `polo`, `camisa-casual`, `camisa-social`
- **Inferior (5):** `bermuda`, `calca-jeans`, `calca-sarja`, `calca-social`, `calca-moletom`
- **Calçado (7):** `tenis`, `tenis-casual`, `sapato-social`, `mocassim`, `bota`, `chinelo`, `sandalia`
- **Sobreposição / Terceira peça (7):** `jaqueta-jeans`, `jaqueta-couro`, `corta-vento`, `blazer`, `casaco`, `moletom`, `sueter`
- **Acessório (8):** `bone`, `gorro`, `cinto`, `relógio` (`relogio`), `óculos` (`oculos`), `cachecol`, `mochila`, `bolsa`

- **Cores nomeadas (21):** `amarelo`, `azul`, `azul-claro`, `bege`, `branco`, `caramelo`, `ciano`, `cinza`, `cáqui`, `grafite`, `laranja`, `marinho`, `marrom`, `mostarda`, `preto`, `rosa`, `roxo`, `verde`, `verde-oliva`, `vermelho`, `vinho`.
- **Eventos (10):** `casa`, `casual`, `academia`, `praia`, `faculdade`, `trabalho`, `balada`, `reuniao`, `jantar`, `formal` (cada evento define formalidade alvo, peças preferidas e vetadas).
- **Estilos (10):** `minimalista`, `all-black`, `esportivo`, `urbano`, `classico`, `colorido`, `terroso`, `monocromatico`, `claro`, `escuro`.
- **Inspirações / atalhos (6):** `trabalho-faculdade`, `role-balada`, `dias-frios`, `verao`, `minimalista`, `esportivo`.

### Interpretação de texto livre (`interpretacao.py`)

Exemplos: `"faculdade, all black, dia frio"`, `"look com calça jeans e tênis"`, `"de bermuda, sem calça"`, `"camiseta preta com boné"`.

O parser reconhece:
- Evento, estilo, temperatura explícita ou termos climáticos e chuva;
- **Peças pedidas** (incluindo terceira peça e acessórios);
- **Peças excluídas** por negação (`sem`, `não`, `nem`, `evite`, `evitar`);
- **Cor associada à peça**.

O que foi compreendido volta em `contexto.entendido`. Se uma peça pedida não existir disponível no guarda-roupa ou algum filtro de clima/formalidade zerar um papel, o motor **degrada com aviso** (`200` + lista `avisos`) em vez de falhar. `409` ocorre apenas quando falta um papel essencial no guarda-roupa.

### Pontuação, harmonia de cor e feedback

- **Pesos padrão:** `ocasiao` **30%**, `clima` **25%**, `cor` **20%**, `estilo` **15%**, `variedade` **10%**.
- **Por que `APRENDER_PESOS=false` por padrão:** o reajuste global por critério aprendia pelo motivo errado — em simulação, 20 rejeições do mesmo look elevaram o peso de `estilo` de 15% para 48%. Os votos continuam sendo salvos no banco e alimentam a preferência por categoria (`aprovacao_por_categoria`, últimos 200 votos). A evolução planejada é aprender por peça ou dupla de peças.
- **Fundamentos de cor e regras:**
  - Baseado em evidência empírica (Ou & Luo): contraste de claridade e croma baixo favorecem harmonia; **não** há bônus para cores complementares (sem respaldo empírico consistente).
  - Jeans azul é tratado como neutro; excesso de cores e de estampas recebe penalidade.
  - Conforto térmico não pune peças dentro da própria faixa; faixas de calças e camisas vão até 34–38 °C (calor de Cuiabá).
  - Terceira peça é exigida abaixo de `18 °C` e opcional entre `18 °C` e `22 °C` (ou em eventos sociais); looks têm de 3 a 6 peças (até 2 acessórios, no máximo um por região do corpo).
  - Diversidade do top-3 via **MMR** (Maximal Marginal Relevance, `λ = 0,7`).
- **Clima:** consulta Open-Meteo (`current` + `hourly=precipitation_probability`, com cache de 15 min por coordenada arredondada e conexão HTTP reutilizada).

### Parâmetros configuráveis no código

| Parâmetro | Valor | Onde |
|---|---|---|
| Pré-filtro por papel | `12` (`6` sobreposições) | `recomendador.TOP_N_POR_PAPEL` / `TOP_N_SOBREPOSICAO` |
| Limiar de frio / sobreposição | `18.0 °C` (opcional até `22.0 °C`) | `recomendador.LIMIAR_SOBREPOSICAO` *(usado também em `explicacao.py`)* |
| Folga de formalidade / temp. | `1` nível / `3.0 °C` | `recomendador.FOLGA_FORMALIDADE` / `TOLERANCIA_TEMPERATURA` |
| Diversidade (MMR) | `λ = 0.7` (pool de `300`) | `recomendador.LAMBDA_DIVERSIDADE` / `CANDIDATOS_DIVERSIDADE` |
| Máximo de acessórios por look | `2` | `recomendador.MAX_ACESSORIOS` |
| Validade do cache de clima | `900 s` (15 min) | `clima.VALIDADE_CACHE` |
| Janela de feedback | `200` | `config.janela_feedback` (`JANELA_FEEDBACK`) |
| Tolerância de relógio JWT | `60 s` | `auth.TOLERANCIA_RELOGIO_SEG` |

### Visão computacional (`visao.py`)

- Segmentação com `rembg` (`u2net` explícito); o recorte RGBA é composto sobre **fundo branco** antes do FashionCLIP 2.0 (evita fundo preto na conversão RGB e aproxima a foto do domínio de treino do modelo).
- Ensemble por média dos embeddings de texto por categoria, **codificados uma única vez** na subida.
- Extração da cor predominante descarta o contorno (halo do recorte) e usa `cor_nome` do banco na explicação.
- Devolve recorte sem fundo em `data:image/webp;base64,...` (lado máximo 768 px, qualidade 82) e flag `confianca_baixa`.

---

## 7. Testes e avaliação (acurácia e desempenho)

### Testes automatizados

```bash
# Backend — 195 testes (motor, interpretação, rotas, auth, LGPD, visão, clima, desempenho)
cd backend
pytest

# Migrações SQL num Postgres 15+ local descartável (Linux/WSL/macOS com initdb/pg_ctl/psql)
# Obs.: atualmente cobre 0001–0005; ainda não inclui 0006_terceira_peca.sql
./supabase/testes/rodar.sh

# Frontend — checagem de tipos e build PWA
cd frontend
npm run typecheck
npm run build
```

### Avaliação de acurácia da visão (RNF03)

Coloque de **50 a 100 fotos reais** (uma peça por foto) em `backend/avaliacao/fotos/` e rotule em `backend/avaliacao/rotulos.csv`. As fotos são ignoradas pelo Git (`.gitignore`) por serem dados pessoais dos voluntários.

```bash
cd backend
python -m scripts.medir_acuracia            # gera avaliacao/relatorio.md e .json
python -m scripts.medir_acuracia --valores  # lista todos os valores aceitos
```

O relatório calcula acurácia por atributo (categoria, cor, estilo, manga, estampa), intervalo de confiança, top-3, matriz de confusões e tempo por foto.

**Formato de `backend/avaliacao/rotulos.csv`** (UTF-8, separado por vírgula, com cabeçalho):

| Coluna | Obrigatória | Valores |
|---|---|---|
| `arquivo` | sim | Nome do arquivo em `fotos/` |
| `categoria` | sim | Chave da taxonomia (`camiseta`, `polo`, `calca-jeans`, `tenis`, `bone`…) |
| `cor` | sim | Nome de cor do sistema (`preto`, `grafite`, `marinho`, `verde-oliva`…) |
| `estilo` | não | `esportivo`, `casual`, `casual-arrumado`, `social`, `formal` |
| `manga` | não | `curta`, `longa` (vazio quando não se aplica) |
| `estampa` | não | `lisa`, `listrada`, `estampada`, `xadrez` |

Exemplo:

```csv
arquivo,categoria,cor,estilo,manga,estampa
camiseta_preta_01.jpg,camiseta,preto,esportivo,curta,lisa
calca_jeans_02.jpg,calca-jeans,azul,casual,,lisa
tenis_branco_03.jpg,tenis-casual,branco,casual-arrumado,,
```

**Boas práticas de rotulagem:**
- Use fotos de celular, luz doméstica e fundo comum (fotos de catálogo inflam a métrica).
- Inclua ao menos **3 fotos por categoria** avaliada.
- Rotule a cor **olhando a peça física**, não a tela, e sem ver antes a resposta do modelo.

### Medição de tempos (RNF01 e RNF02)

```bash
cd backend
python -m scripts.medir_tempos --token <JWT> --foto peca.jpg --latitude -15.6 --longitude -56.1
```

### Medições de referência já coletadas (ambiente dev, 2 CPUs, sem Supabase/visão)

| Medida | Antes | Depois |
|---|---|---|
| Motor — guarda-roupa pequeno (8×6×4×3) | 3 ms | 8 ms *(pontua mais critérios)* |
| Motor — guarda-roupa médio (15×10×6×4) | 18 ms | 29 ms |
| Motor — guarda-roupa grande (30×20×10×10) | 344 ms | **88 ms** |
| Idas ao banco por recomendação | 13 | **5** |
| Passadas do encoder de texto por foto | 3 | **0** *(cacheado na subida)* |
| Chamadas para assinar URLs de N fotos (front) | N | **1** (`createSignedUrls`) |
| `POST /recomendacoes` em modo demo | — | 3 ms (mediana de 20) |

> **Definição das métricas (RNF04):** view `metricas_recomendacao` por usuário (`security_invoker`), sobre consultas avaliadas. `Precision@3 = aprovados ÷ (3 × consultas avaliadas)`.

---

## 8. Requisitos não funcionais

| RNF | Como é atendido | Situação |
|---|---|---|
| RNF01 Catalogação < 5 s | Modelos aquecidos na subida, textos em cache, foto reduzida no aparelho | Medir no ambiente real (`medir_tempos`) |
| RNF02 Recomendação < 3 s | 5 idas ao banco (eram 13), clima em cache (15 min), pré-filtro do motor | Medir no ambiente real (`medir_tempos`) |
| RNF03 Acurácia | Fundo branco, ensemble de prompts, sinal `confianca_baixa` | Medir em 50–100 fotos (`medir_acuracia`) |
| RNF04 Hit Rate@3 / Precision@3 | View por usuário no banco, exposta em `GET /metricas` e no Perfil | Pronto |
| RNF05 Cor em texto | Nome da cor exibido ao lado de toda amostra | Pronto |
| RNF06 PWA instalável | `vite-plugin-pwa` (manifest + service worker) | Pronto |
| RNF07 Degradação graciosa | Clima manual; filtros afrouxados com aviso; cadastro sem visão (`rembg`/`torch`) | Pronto |
| RNF09 Consulta sem rede | Cópia local do guarda-roupa isolada por usuário | Pronto |
| RNF11 Remoção efetiva | Foto apagada e conferida (`502` se falhar); exclusão de conta limpa o bucket | Pronto *(validar no Supabase real)* |
| RNF12 Isolamento | RLS + cliente Supabase por requisição com JWT do usuário | Pronto |
| RNF14 Sem dependência paga | Open-Meteo, modelos abertos (MIT / Apache-2.0), explicação por template | Pronto |

---

## 9. Resumo das evoluções recentes

- **Nov/2026 (5 fases de revisão):**
  - *Segurança e LGPD:* remoção de `print` de debug e chaves reais do `.env.example`; cliente Supabase por requisição; remoção das coordenadas do banco (`0003`); tabela `consentimentos`; `GET /perfil/exportar` e `DELETE /perfil`.
  - *Lógica e dados:* código `CLO` atômico por contador (`0004`); recálculo de `cor_hsv`/`neutra` ao editar cor e concordância de gênero nas explicações; janela de 200 feedbacks via RPC (sem IDs na URL); proteção contra divisão por zero em `ajustar_pesos`; gravação atômica de recomendação (`0005`); view de métricas com `security_invoker`; tradução padronizada de erros do Supabase; `LIMIAR_SOBREPOSICAO` unificado; Open-Meteo com `hourly=precipitation_probability`.
  - *Desempenho:* rotas bloqueantes em `def`; cache de clima; pré-filtro do motor; aquecimento de modelos em thread daemon; recorte em WebP e assinatura em lote de URLs.
  - *Organização e qualidade:* camada `repositorio/`; modo demonstração; auditoria axe-core WCAG 2.2 AA (contraste ajustado na barra inferior de 4,0:1 → 5,2:1; correção de `useEffect` com `scrollTo` retornando Promise).
- **Dez/2026 (atualizações seguintes):**
  - Novo frontend integrado (telas de login, início, imagens em `frontend/public/images/`). Nota: o script antigo `frontend/e2e/fluxo_demo.py` foi removido nesse merge.
  - Inicializador `rodar_projeto.bat` para Windows e `load_dotenv` automático no backend.
  - Tolerância de relógio de 60 s e `verify_iat=False` no JWT; cabeçalhos CORS garantidos em respostas `500`.
  - `POST /pecas/analisar` degradando com extração de cor central quando `rembg`/`torch` não estão instalados.
  - `APRENDER_PESOS=false` por padrão no feedback.
  - Parser de texto livre ampliado: peças pedidas, exclusões (`sem`/`não`/`evite`), cor por peça, terceira peça e acessórios.
  - Adição da categoria `bolsa` e migração `0006_terceira_peca.sql` movendo `moletom` e `sueter` para `sobreposicao` (32 categorias no total).

---

## 10. Pendências do time e Documento de Visão

### Antes de testar com usuários reais

- [ ] **Trocar o `SUPABASE_JWT_SECRET`** que apareceu em print (Supabase → *Project Settings → JWT Keys*: migrar para *signing keys* assimétricas, rotacionar e revogar o segredo antigo). Atualizar as chaves nos `.env` (sessões abertas serão encerradas).
- [ ] **Aplicar as migrações `0003`–`0006`** no projeto Supabase de produção/compartilhado, lendo a nota de impacto de cada uma.
- [ ] **Revisar o termo de consentimento** em `backend/app/termo.py` (preencher `CONTROLADOR` e `CONTATO`, revisar bases legais com orientador/DPO — o arquivo atual é rascunho técnico).
- [ ] **Restringir testes a maiores de 18 anos** (recrutamento controlado, evitando regras de menores/ECA Digital).
- [ ] **Rotular 50–100 fotos reais** e rodar `python -m scripts.medir_acuracia` (RNF03).
- [ ] **Medir tempos reais** com `python -m scripts.medir_tempos` (RNF01/RNF02).
- [ ] **Validar ponta a ponta no Supabase e Open-Meteo reais:** exclusão de conta (`delete from auth.users` via função SQL), Storage WebP e resposta ao vivo do Open-Meteo (até o momento testados com cliente/transporte simulado e Postgres local).
- [ ] **Conferir definição de Hit Rate@3 e Precision@3** com o texto oficial do Documento de Visão.
- [ ] **Avaliar upgrade de `supabase-py`** (`2.11.0` → `≥ 2.16`) caso migrem para as chaves novas `sb_publishable_…`.
- [ ] **Atualizar `supabase/testes/rodar.sh`** para incluir `0006_terceira_peca.sql` e `reverter/0006_reverter.sql`.
- [ ] **Comunidade:** atualmente exibe curadoria estática sem backend; decidir se entra no escopo.

### O que atualizar no Documento de Visão (v1.1) antes da apresentação

Para evitar divergência entre documento e código na banca:

- **Seção 1.2 (Escopo — módulo M1):** trocar a promessa de fine-tuning/treinamento por classificação zero-shot. Sugestão de texto:
  > *M1, curadoria da taxonomia e avaliação do modelo de visão: definição das categorias e dos descritores textuais usados na classificação zero-shot, montagem do conjunto de avaliação a partir de fotografias reais dos usuários, medição de acurácia por categoria e versionamento dos descritores.*
- **Seção 5.1 (Perspectiva do Produto — Figura 1):** redesenhar removendo fila de tarefas, Postgres próprio e object storage próprio; usar 3 blocos: **PWA**, **API FastAPI** e **Supabase (Auth, Postgres, Storage)**.
- **Seção 5.2 (Pilha de tecnologias):** remover Celery, Redis e MinIO; incluir **Supabase**, **rembg**, **ONNX Runtime** e **transformers**.
- **RNF03 (meta de acurácia):** ajustar **somente após medir** com fotos reais; registrar o número de categorias avaliadas (**32** na taxonomia atual) e o tamanho do conjunto de teste.
- **Seção 1.4 (Referências):** remover DeepFashion2 e YOLO (se o treino não for retomado); incluir **FashionCLIP**, **rembg** e documentação do **Supabase**. Confirmar situação do Plano de Implementação.
- **Capa e histórico de revisão:** adicionar linha da revisão e atualizar versão na capa.

---

## 11. Solução de problemas comuns

- **`403 consentimento_pendente` ("Para continuar, leia e aceite o termo"):** comportamento esperado para quem não aceitou `VERSAO_TERMO`. O app abre a tela do termo automaticamente. Para desligar localmente: `EXIGIR_CONSENTIMENTO=false`.
- **`500 migracao_pendente` ("O banco de dados está desatualizado"):** execute as migrações faltantes (`0003` a `0006`) no Supabase.
- **`Token de acesso inválido` ou `getaddrinfo failed`:** confira se `SUPABASE_URL` na API e no front apontam para o mesmo projeto e, em projetos HS256, se `SUPABASE_JWT_SECRET` está correto (sem espaço ou caractere inválido ao colar). O motivo exato vai para o log da API.
- **Variáveis de ambiente antigas atrapalhando (Windows):** uma variável do sistema vence o `.env`.
  - No PowerShell: `Get-ChildItem Env:SUPABASE*` e limpe na sessão com `Remove-Item Env:SUPABASE_URL, Env:SUPABASE_ANON_KEY, Env:SUPABASE_JWT_SECRET`.
  - Permanente: `setx SUPABASE_URL ""` (abra novo terminal) ou *Iniciar → Editar as variáveis de ambiente para sua conta*.
- **Editei `.env` e nada mudou:** `uvicorn --reload` **não** relê `.env`. Salve o arquivo, pare com `Ctrl + C` e suba novamente.
- **Front abre em modo demonstração mesmo com Supabase configurado:** o Vite só lê `frontend/.env.local` ao iniciar — pare e rode `npm run dev` de novo.
- **PowerShell bloqueia `Activate.ps1`:** rode uma vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **`No module named ...` (incluindo `dotenv`):** ative o ambiente virtual (`(.venv)` deve aparecer no prompt) e rode `pip install -r requirements.txt` (e `requirements-visao.txt` se usar visão).
- **Front: `vite` não encontrado ou erro de pacote:** rode `npm install` dentro de `frontend/`.
- **Fotos não aparecem:** confira se o bucket `pecas` existe e é privado (`0002_rls.sql`), se o caminho começa com `<id-do-usuario>/` e se `image/webp` não está bloqueado em restrições manuais de MIME.
- **Porta `8000` ou `5173` ocupada:** feche o terminal antigo (ou use `rodar_projeto.bat` no Windows), ou suba em outra porta (`uvicorn ... --port 8001` e ajuste `VITE_API_URL` no `frontend/.env.local`).
- **Lentidão ou erros no `.venv` dentro do OneDrive:** prefira mover o repositório para fora do OneDrive (ex.: `C:\dev\styleup`) e recriar `backend\.venv`.
- **Git (lembrete):** `git status` → `git pull` → `git add` → `git commit` → `git push`. Nunca adicione `.env` nem `frontend/.env.local`.

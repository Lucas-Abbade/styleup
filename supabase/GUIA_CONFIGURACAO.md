# Guia de Configuração e Mudanças no Supabase — StyleUp

Documento pronto para compartilhar com quem vai configurar ou atualizar o próprio projeto no **Supabase** para rodar a versão atual do StyleUp.

---

## 1. Resumo rápido (o que fazer)

1. **Banco novo (do zero):** execute os arquivos de `supabase/migrations/` no **SQL Editor** do Supabase, **um de cada vez e nesta ordem**:
   1. `0001_schema.sql`
   2. `0002_rls.sql`
   3. `0003_privacidade_e_conta.sql`
   4. `0004_codigo_metricas_e_validacoes.sql`
   5. `0005_looks_estilo_e_acessorios.sql`
   6. `0006_terceira_peca.sql`
2. **Banco já existente (com `0001` e `0002`):** execute apenas da **`0003` até a `0006`**, em ordem. Todas da `0003` em diante são **idempotentes** (podem ser reexecutadas sem erro).
3. **Storage:** confira se o bucket privado `pecas` existe e aceita `image/webp`.
4. **Variáveis de ambiente:** configure `.env` (raiz) e `frontend/.env.local`.
5. **Validação:** rode a consulta SQL da [seção 5](#5-verificação-rápida-no-sql-editor) e verifique `http://localhost:8000/saude`.

---

## 2. Todas as mudanças feitas no Supabase

### Base inicial (`0001_schema.sql` e `0002_rls.sql`)

Para referência, a estrutura original cria:
- **Tabelas:** `perfis`, `pecas`, `contextos`, `looks`, `look_pecas`, `feedback`, `preferencias`.
- **Enum:** `papel_peca` (`superior`, `inferior`, `calcado`, `sobreposicao`).
- **Gatilho de cadastro:** `on_auth_user_created` → `public.handle_new_user()` (cria linha em `perfis` e `preferencias` ao cadastrar no Auth).
- **RLS:** habilitada em todas as 7 tabelas, restringindo leitura e escrita ao dono (`auth.uid()`).
- **Storage:** bucket privado `pecas` com políticas de `insert`, `select` e `delete` apenas na pasta `<uid>/`.

---

### `0003_privacidade_e_conta.sql` — LGPD, consentimento e exclusão de conta

**O que muda no banco:**
- **`public.contextos`:** remove as colunas `latitude` e `longitude` (coordenadas deixam de ser armazenadas).
- **Nova tabela `public.consentimentos`:** guarda `id`, `usuario_id`, `versao`, `finalidades` (`jsonb`, ex.: `{"essencial": true, "localizacao": false}`), `aceito_em` e `revogado_em`, com índice `consentimentos_usuario_idx`.
  - RLS habilitada com políticas apenas de `SELECT` e `INSERT` (`revogado_em is null`). Não há `UPDATE`/`DELETE` direto pelo cliente (o registro serve de evidência).
- **Nova função RPC `public.revogar_consentimento()`** (`security definer`, permissão apenas `authenticated`): preenche `revogado_em = now()` nos consentimentos ativos do usuário logado.
- **Nova função RPC `public.excluir_minha_conta()`** (`security definer`, permissão apenas `authenticated`): executa `delete from auth.users where id = auth.uid()`. O `on delete cascade` apaga perfil, peças, contextos, looks, feedback, preferências, consentimentos e contador. *(As fotos no Storage são apagadas antes pelo backend via API do Storage.)*
- **Atualização em `public.handle_new_user()`:** adiciona `on conflict do nothing` em `perfis` e `preferencias` para evitar falhas ao recriar usuários.

**Impacto em bancos com dados existentes:**
- Coordenadas já gravadas em `contextos` são **apagadas definitivamente** (a temperatura continua preservada).
- Usuários antigos ainda não têm linha em `consentimentos`: no próximo login o app exibirá a tela do termo antes de liberar as rotas de dados.

---

### `0004_codigo_metricas_e_validacoes.sql` — Código `CLO` atômico, métricas seguras e pesos

**O que muda no banco:**
- **Nova tabela `public.contador_pecas` (`usuario_id`, `ultimo`):** corrige o bug do `count(*) + 1` que gerava conflito `409` ao cadastrar uma peça depois de excluir outra.
  - RLS habilitada **sem políticas** (o cliente não lê nem edita diretamente; apenas as funções `security definer` acessam).
  - Inicializada automaticamente com o **maior número `CLO-XXXXXX`** já usado por cada usuário.
- **Novo gatilho `pecas_atribuir_codigo` (`before insert on public.pecas`)** + função `public.atribuir_codigo_peca()`: gera `CLO-XXXXXX` atomicamente (`insert ... on conflict do update ... returning`) quando `codigo` vem vazio.
- **Atualização em `public.proximo_codigo_peca(p_usuario uuid)`:** reescrita como `volatile security definer` usando `contador_pecas` (mantida por compatibilidade; bloqueia se `p_usuario <> auth.uid()`; permissão apenas `authenticated`).
- **View `public.metricas_recomendacao` recriada:**
  - Agora usa `with (security_invoker = true)` — **corrige vazamento de RLS** (a view antiga rodava com privilégios do dono e mostrava números agregados de todos os usuários).
  - Passa a retornar **uma linha por `usuario_id`** com as colunas: `usuario_id`, `consultas`, `consultas_avaliadas`, `looks_mostrados`, `looks_aprovados`, `consultas_com_acerto`, `hit_rate_3`, `precision_3`.
  - Corrige o cálculo de `precision_3` para `looks_aprovados / (3 * consultas_avaliadas)`.
- **Validação de pesos:** cria função imutável `public.pesos_validos(p jsonb)` e constraint `preferencias_pesos_validos` em `public.preferencias` exigindo exatamente as 5 chaves (`ocasiao`, `clima`, `cor`, `estilo`, `variedade`), todas numéricas `> 0`, somando `1 ± 0,01`.

**Impacto em bancos com dados existentes:**
- Códigos `CLO` já atribuídos não mudam.
- Linhas de `preferencias` com pesos corrompidos são restauradas ao padrão antes de criar a constraint.
- O formato da view `metricas_recomendacao` muda.

---

### `0005_looks_estilo_e_acessorios.sql` — Looks salvos, estilo, acessórios e RPCs atômicas

**O que muda no banco:**
- **Enum `public.papel_peca`:** adiciona o valor `'acessorio'`.
- **`public.looks`:** adiciona colunas `salvo boolean not null default false`, `titulo text` e `resumo text`.
- **`public.contextos`:** adiciona coluna `estilo text`.
- **Novos índices:** `looks_salvos_idx` (parcial `where salvo`), `feedback_usuario_idx`, `look_pecas_peca_idx` e `looks_contexto_idx`.
- **Três novas funções RPC** (`security invoker`, permissão apenas `authenticated`):
  1. `public.registrar_recomendacao(p_contexto jsonb, p_looks jsonb)` — valida que todas as peças pertencem ao usuário autenticado e grava `contextos`, `looks` e `look_pecas` numa **única transação** (evita contextos órfãos e reduz idas ao banco de 13 para 5 por recomendação).
  2. `public.usos_recentes(p_janela integer default 10)` — conta em quantos dos últimos `N` looks cada peça apareceu (critério de variedade).
  3. `public.aprovacao_por_categoria(p_limite integer default 200)` — agrega aprovações por categoria nos últimos `N` feedbacks diretamente no banco (evita enviar listas enormes de IDs na URL do PostgREST).

**Impacto em bancos com dados existentes:**
- Puramente aditiva; nenhuma linha existente é modificada.
- **Atenção:** o valor `'acessorio'` adicionado ao enum não pode ser removido depois no PostgreSQL.

---

### `0006_terceira_peca.sql` — Moletom e suéter como terceira peça

**O que muda no banco:**
- Atualiza peças já cadastradas com `categoria in ('moletom', 'sueter')` e `papel = 'superior'` para `papel = 'sobreposicao'`.

**Impacto em bancos com dados existentes:**
- Moletons e suéteres passam a aparecer na aba **Terceira peça** do guarda-roupa e podem ser combinados por cima de camisetas/camisas nos looks.
- Não altera registros históricos em `look_pecas`.

---

## 3. Configurações no Painel do Supabase (além do SQL)

### 3.1 Storage (`Storage → Buckets → pecas`)
- O bucket **`pecas`** precisa existir e estar **privado** (`Public bucket` desligado). A migração `0002_rls.sql` já cria o bucket e as 3 políticas de pasta (`<uid>/`).
- **Formato WebP:** o recorte de fundo agora envia imagens `image/webp` (`*-recorte.webp`).
  - Se o bucket foi criado pela `0002_rls.sql`, ele aceita qualquer MIME type e **nada precisa ser feito**.
  - Se você configurou manualmente *Allowed MIME types* no painel, inclua **`image/webp`** além de `image/jpeg` e `image/png`.

### 3.2 API Keys e JWT (`Project Settings → API / JWT Keys`)
- **Project URL:** copie para `SUPABASE_URL` (backend) e `VITE_SUPABASE_URL` (frontend).
- **Chave `anon` (atenção à versão do `supabase-py`):**
  - O backend usa `supabase==2.11.0`, que espera a **chave `anon` legada** (JWT começando com `eyJhbGci...`), **não** a chave nova `sb_publishable_...`.
  - Use essa mesma chave em `SUPABASE_ANON_KEY` e `VITE_SUPABASE_ANON_KEY`.
- **Assinatura do JWT (`ES256`/`RS256` vs `HS256`):**
  - Projetos novos do Supabase assinam JWT com chave assimétrica (**ES256/RS256**): deixe `SUPABASE_JWT_SECRET` **vazio** — o backend valida automaticamente pelo JWKS público (`<SUPABASE_URL>/auth/v1/.well-known/jwks.json`).
  - Projetos mais antigos que ainda assinam com **HS256**: copie o *JWT Secret* para `SUPABASE_JWT_SECRET` no `.env` da raiz.
- **Nunca use a `service_role` key** no `.env` ou no frontend. O backend cria um cliente Supabase por requisição usando a chave `anon` + JWT do usuário, então a RLS vale tanto no Postgres quanto no Storage.

### 3.3 Authentication (`Authentication → Providers → Email`)
- Mantenha o provedor **Email** ativo.
- *(Opcional para facilitar testes locais)*: desative **Confirm email** em *Authentication → Providers → Email* para conseguir criar conta e logar imediatamente sem abrir e-mail de confirmação.

---

## 4. Variáveis de ambiente locais

### Raiz do projeto — `.env`

```env
SUPABASE_URL=https://<id-do-seu-projeto>.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOi...
# Preencher APENAS se o seu projeto ainda assinar JWT com HS256:
SUPABASE_JWT_SECRET=

MODELO_CLIP=patrickjohncyh/fashion-clip
AQUECER_MODELOS=true
USAR_LLM=false
APRENDER_PESOS=false
ORIGENS_PERMITIDAS=http://localhost:5173
AMBIENTE=desenvolvimento
MODO_DEMO=auto
VERSAO_TERMO=2026-11-v1
EXIGIR_CONSENTIMENTO=true
```

### Frontend — `frontend/.env.local`

```env
VITE_SUPABASE_URL=https://<id-do-seu-projeto>.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
VITE_API_URL=http://localhost:8000
```

> **Lembrete:** nunca commite `.env` nem `frontend/.env.local`. Ao alterar `.env`, pare e reinicie o `uvicorn` (`--reload` não relê `.env`). Ao alterar `frontend/.env.local`, reinicie o `npm run dev`.

---

## 5. Verificação rápida no SQL Editor

Depois de rodar as migrações, cole e execute o bloco abaixo no **SQL Editor** do Supabase para confirmar que tudo foi aplicado:

```sql
-- 1. Tabelas novas (deve retornar consentimentos e contador_pecas)
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('consentimentos', 'contador_pecas')
order by table_name;

-- 2. Enum papel_peca (deve incluir 'acessorio')
select enumlabel
from pg_enum e
join pg_type t on t.oid = e.enumtypid
where t.typname = 'papel_peca'
order by enumsortorder;

-- 3. Colunas novas e removidas
--    (contextos: estilo = existe, latitude/longitude = 0 linhas;
--     looks: salvo, titulo, resumo = 3 linhas)
select table_name, column_name
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'contextos' and column_name in ('estilo', 'latitude', 'longitude'))
    or (table_name = 'looks' and column_name in ('salvo', 'titulo', 'resumo'))
  )
order by table_name, column_name;

-- 4. Funções RPC criadas (deve retornar 6 funções)
select routine_name
from information_schema.routines
where routine_schema = 'public'
  and routine_name in (
    'revogar_consentimento',
    'excluir_minha_conta',
    'atribuir_codigo_peca',
    'registrar_recomendacao',
    'usos_recentes',
    'aprovacao_por_categoria'
  )
order by routine_name;

-- 5. Bucket 'pecas' privado (public deve ser false)
select id, public, allowed_mime_types
from storage.buckets
where id = 'pecas';

-- 6. Migração 0006 (deve retornar 0)
select count(*) as moletom_ou_sueter_ainda_como_superior
from public.pecas
where categoria in ('moletom', 'sueter') and papel = 'superior';
```

Se acabou de aplicar as migrações e a API ainda acusar `migracao_pendente` (cache antigo do PostgREST), force a atualização do cache no SQL Editor:

```sql
notify pgrst, 'reload schema';
```

Por fim, suba backend e frontend e abra `http://localhost:8000/saude`: deve retornar `"supabase_configurado": true` e `"modo_demo": false`.

---

## 6. Reversão (caso precise desfazer)

Os scripts de rollback ficam em `supabase/migrations/reverter/`. Se precisar reverter, execute na **ordem inversa**:

1. `0006_reverter.sql`
2. `0005_reverter.sql` *(o valor `'acessorio'` permanece no enum `papel_peca` por limitação do PostgreSQL)*
3. `0004_reverter.sql`
4. `0003_reverter.sql` *(recria as colunas `latitude`/`longitude`, mas valores antigos não são recuperados)*

---

## 7. Problemas comuns na configuração

- **`500 migracao_pendente`:** faltou rodar alguma migração (`0003`–`0006`) ou o PostgREST precisa de `notify pgrst, 'reload schema';`.
- **`403 consentimento_pendente`:** comportamento esperado após a `0003` até o usuário aceitar o termo na interface (para desativar em dev: `EXIGIR_CONSENTIMENTO=false` no `.env`).
- **`Token de acesso inválido` / `getaddrinfo failed`:** confira se `SUPABASE_URL` e `VITE_SUPABASE_URL` apontam para o mesmo projeto, se não há variáveis antigas `SUPABASE_*` no sistema operacional (Windows) e, em projetos HS256, se `SUPABASE_JWT_SECRET` está correto.
- **Upload de foto falha após o recorte:** verifique se o bucket `pecas` existe, é privado, tem as políticas da `0002_rls.sql` e não bloqueia `image/webp`.

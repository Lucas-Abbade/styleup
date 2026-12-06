import { supabase } from './supabase'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export type Papel = 'superior' | 'inferior' | 'calcado' | 'sobreposicao' | 'acessorio'

export interface Analise {
  categoria: string
  rotulo: string
  papel: Papel
  formalidade: number
  temp_min: number
  temp_max: number
  resiste_chuva: boolean
  atributos: Record<string, string>
  cor_nome: string
  cor_hex: string
  cor_hsv: number[]
  neutra: boolean
  confianca: Record<string, number>
  confianca_baixa?: boolean
  imagem_recortada?: string | null
}

export interface Peca extends Analise {
  id: string
  codigo: string
  disponivel: boolean
  imagem_path: string | null
  criado_em: string
}

/** Entrada do catálogo de categorias. Note `chave`, não `categoria`. */
export interface CategoriaTaxonomia {
  chave: string
  rotulo: string
  papel: Papel
  formalidade: number
  temp_min: number
  temp_max: number
  resiste_chuva: boolean
}

export interface PecaDoLook {
  id: string
  codigo: string
  papel: Papel
  categoria: string
  rotulo: string
  cor_nome: string
  cor_hex: string
  imagem_path: string | null
}

export interface Look {
  id: string
  posicao: number
  score: number
  parcelas: Record<string, number>
  titulo?: string
  resumo?: string
  explicacao: string
  pecas: PecaDoLook[]
}

export interface LookFavorito {
  id: string
  evento: string
  evento_rotulo: string
  formalidade_alvo: number
  temperatura: number | null
  explicacao: string
  favoritado_em: string
  pecas: PecaDoLook[]
}

export interface Recomendacao {
  contexto: {
    id: string
    evento: string
    evento_rotulo?: string
    estilo?: string | null
    formalidade_alvo: number
    temperatura: number | null
    sensacao: number | null
    chuva_prob: number | null
    clima_automatico: boolean
    entendido?: string[]
  }
  looks: Look[]
  avisos?: string[]
}

export interface Evento {
  chave: string
  rotulo: string
  formalidade: number
}

export interface ConsentimentoStatus {
  versao_vigente: string
  aceito: boolean
  aceito_em: string | null
  versao_aceita: string | null
  localizacao: boolean
  exigido: boolean
}

export interface PerfilApi {
  id: string
  nome: string | null
  consentimento: ConsentimentoStatus
}

export interface TermoLGPD {
  versao: string
  titulo: string
  resumo: string
  secoes: Array<{ titulo: string; itens: string[] }>
  finalidades: Array<{ chave: string; obrigatoria: boolean; rotulo: string }>
}

const FORMALIDADE_EVENTO: Record<string, number> = {
  academia: 1,
  casual: 2,
  viagem: 2,
  trabalho: 3,
  festa: 4,
  formal: 5,
}

/** Toda chamada leva o token do Supabase; é ele que a RLS usa no banco. */
async function requisitar<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Sessão expirada. Entre novamente.')

  const cabecalhos = new Headers(init.headers)
  cabecalhos.set('Authorization', `Bearer ${token}`)
  if (init.body && !(init.body instanceof FormData)) {
    cabecalhos.set('Content-Type', 'application/json')
  }

  const resposta = await fetch(`${BASE}${caminho}`, { ...init, headers: cabecalhos })
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => ({}))
    const mensagem =
      corpo?.erro?.mensagem ??
      (typeof corpo?.detail === 'string' ? corpo.detail : null) ??
      `Falha na requisição (${resposta.status})`
    throw new Error(mensagem)
  }
  return resposta.status === 204 ? (undefined as T) : resposta.json()
}

export const api = {
  taxonomia: () => requisitar<CategoriaTaxonomia[]>('/pecas/taxonomia'),
  eventos: () => requisitar<Evento[]>('/eventos'),

  lerPerfil: () => requisitar<PerfilApi>('/perfil'),

  lerTermo: async (): Promise<TermoLGPD> => {
    const resposta = await fetch(`${BASE}/perfil/termo`)
    if (!resposta.ok) throw new Error('Não foi possível carregar o termo de uso.')
    return resposta.json()
  },

  aceitarConsentimento: (versao: string, localizacao: boolean) =>
    requisitar<ConsentimentoStatus>('/perfil/consentimento', {
      method: 'POST',
      body: JSON.stringify({ versao, localizacao }),
    }),

  analisarFoto: async (arquivo: File): Promise<Analise> => {
    const corpo = new FormData()
    corpo.append('foto', arquivo)
    const dados = await requisitar<Analise & { recorte?: string | null }>('/pecas/analisar', {
      method: 'POST',
      body: corpo,
    })
    return {
      ...dados,
      imagem_recortada: dados.imagem_recortada ?? dados.recorte ?? null,
    }
  },

  registrarPeca: (peca: Partial<Analise> & { imagem_path?: string }) =>
    requisitar<Peca>('/pecas', { method: 'POST', body: JSON.stringify(peca) }),

  listarPecas: (filtros: Record<string, string> = {}) => {
    const q = new URLSearchParams(filtros).toString()
    return requisitar<Peca[]>(`/pecas${q ? `?${q}` : ''}`)
  },

  atualizarPeca: (id: string, mudancas: Record<string, unknown>) =>
    requisitar<Peca>(`/pecas/${id}`, { method: 'PATCH', body: JSON.stringify(mudancas) }),

  removerPeca: (id: string) =>
    requisitar<void>(`/pecas/${id}`, { method: 'DELETE' }),

  recomendar: (contexto: {
    evento?: string
    texto?: string
    estilo?: string
    inspiracao?: string
    latitude?: number
    longitude?: number
    temperatura?: number
  }) =>
    requisitar<Recomendacao>('/recomendacoes', {
      method: 'POST',
      body: JSON.stringify(contexto),
    }),

  enviarFeedback: async (look_id: string, aprovado: boolean) => {
    const resultado = await requisitar<{ registrado: boolean; pesos: Record<string, number> }>(
      '/feedback',
      {
        method: 'POST',
        body: JSON.stringify({ look_id, aprovado }),
      },
    )
    if (aprovado) {
      await requisitar(`/looks/${look_id}/salvo`, {
        method: 'PUT',
        body: JSON.stringify({ salvo: true }),
      }).catch(() => {})
    }
    return resultado
  },

  listarFavoritos: async (): Promise<LookFavorito[]> => {
    const lista = await requisitar<
      Array<{
        id: string
        evento?: string | null
        titulo?: string
        explicacao?: string
        criado_em?: string | null
        pecas?: PecaDoLook[]
      }>
    >('/looks?salvos=true')
    return lista.map((l) => {
      const evento = l.evento ?? 'casual'
      return {
        id: l.id,
        evento,
        evento_rotulo: l.titulo || evento,
        formalidade_alvo: FORMALIDADE_EVENTO[evento] ?? 2,
        temperatura: null,
        explicacao: l.explicacao ?? '',
        favoritado_em: l.criado_em ?? '',
        pecas: l.pecas ?? [],
      }
    })
  },

  removerFavorito: async (look_id: string): Promise<void> => {
    await requisitar(`/looks/${look_id}/salvo`, {
      method: 'PUT',
      body: JSON.stringify({ salvo: false }),
    })
  },

  metricas: () => requisitar<Record<string, number | null>>('/metricas'),
}

/** Geolocalização opcional: se o usuário negar, o contexto segue sem clima. */
export function posicaoAtual(): Promise<GeolocationCoordinates | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (p) => resolve(p.coords),
      () => resolve(null),
      { timeout: 5000, maximumAge: 600_000 },
    )
  })
}

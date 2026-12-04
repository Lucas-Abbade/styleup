import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  IconArrowRight,
  IconBell,
  IconClose,
  IconPlus,
  IconSearch,
  IconShirt,
  IconSparkles,
  IconUsers,
} from '../components/Icons'
import { api } from '../lib/api'

const TENDENCIAS = [
  {
    id: 'utilitario-oliva',
    titulo: 'Utilitário Urbano',
    tag: 'Casual • Camadas',
    imagem: '/images/trend-1-workwear.svg',
    evento: 'casual',
    prompt: 'Look casual utilitário urbano em tons verde-oliva e sarja',
  },
  {
    id: 'minimal-alfaiataria',
    titulo: 'Minimalismo Quente',
    tag: 'Trabalho • Clean',
    imagem: '/images/trend-2-minimal.svg',
    evento: 'trabalho',
    prompt: 'Look minimalista elegante para o trabalho em tons terrosos e neutros',
  },
  {
    id: 'noite-monocromatico',
    titulo: 'All Black Texturizado',
    tag: 'Noite • Jantar',
    imagem: '/images/trend-3-monochrome.svg',
    evento: 'jantar',
    prompt: 'Look all black noturno para jantar ou evento à noite',
  },
  {
    id: 'meia-estacao',
    titulo: 'Sobreposição Leve',
    tag: 'Faculdade • 18 °C',
    imagem: '/images/trend-4-layering.svg',
    evento: 'faculdade',
    prompt: 'Look confortável com sobreposição para faculdade em dias amenos',
  },
]

export default function Home({ sessao }: { sessao: Session }) {
  const navegar = useNavigate()
  const [busca, setBusca] = useState('')
  const [painelAberto, setPainelAberto] = useState(false)
  const [totalPecas, setTotalPecas] = useState<number | null>(null)
  const [consultas, setConsultas] = useState<number | null>(null)

  const nomeBruto =
    (sessao.user.user_metadata?.nome as string | undefined)?.trim() ||
    sessao.user.email?.split('@')[0] ||
    'você'
  const primeiroNome =
    nomeBruto.split(' ')[0].charAt(0).toUpperCase() + nomeBruto.split(' ')[0].slice(1)

  useEffect(() => {
    api
      .listarPecas()
      .then((lista) => setTotalPecas(lista.length))
      .catch(() => setTotalPecas(null))
    api
      .metricas()
      .then((m) => setConsultas(typeof m.consultas === 'number' ? m.consultas : 0))
      .catch(() => setConsultas(null))
  }, [])

  function submeterBusca(e: React.FormEvent) {
    e.preventDefault()
    const termo = busca.trim()
    navegar(termo ? `/guarda-roupa?q=${encodeURIComponent(termo)}` : '/guarda-roupa')
  }

  return (
    <>
      <header className="home-header">
        <div className="home-greeting">
          <h1>Olá, {primeiroNome}.</h1>
          <p>Que bom te ver por aqui!</p>
        </div>

        <button
          type="button"
          className="btn-bell"
          onClick={() => setPainelAberto(true)}
          aria-label="Abrir resumo e dicas do StyleUp"
        >
          <IconBell size={20} />
          <span className="bell-dot" aria-hidden="true" />
        </button>
      </header>

      <form className="search-form" onSubmit={submeterBusca} role="search">
        <span className="search-icon">
          <IconSearch size={18} />
        </span>
        <input
          type="search"
          placeholder="Buscar looks, peças, estilos..."
          aria-label="Buscar looks, peças, estilos"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </form>

      <section className="hero-banner" aria-label="Destaque editorial">
        <div className="hero-banner-content">
          <h2>Novos estilos, mesmas vibes.</h2>
          <p>Explore looks, descubra peças e evolua seu estilo.</p>
        </div>

        <button
          type="button"
          className="btn-circle-white"
          onClick={() => navegar('/gerador')}
          aria-label="Ir para o Gerador de Looks"
        >
          <IconArrowRight size={19} />
        </button>
      </section>

      <section className="shortcuts-grid" aria-label="Atalhos principais">
        <button
          type="button"
          className="shortcut-tile"
          onClick={() => navegar('/guarda-roupa')}
        >
          <span className="shortcut-icon-wrap">
            <IconShirt size={20} />
          </span>
          <span>Guarda-Roupa</span>
        </button>

        <button
          type="button"
          className="shortcut-tile"
          onClick={() => navegar('/gerador')}
        >
          <span className="shortcut-icon-wrap">
            <IconSparkles size={20} />
          </span>
          <span>Gerador de Looks</span>
        </button>

        <button
          type="button"
          className="shortcut-tile"
          onClick={() => navegar('/comunidade')}
        >
          <span className="shortcut-icon-wrap">
            <IconUsers size={20} />
          </span>
          <span>Comunidade</span>
        </button>
      </section>

      <section aria-labelledby="titulo-tendencias">
        <div className="section-header">
          <h2 id="titulo-tendencias">Tendências da semana</h2>
          <button
            type="button"
            className="link-inline"
            onClick={() => navegar('/gerador')}
          >
            Ver todos →
          </button>
        </div>

        <div className="trends-carousel">
          {TENDENCIAS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="trend-card"
              onClick={() =>
                navegar(
                  `/gerador?evento=${encodeURIComponent(item.evento)}&prompt=${encodeURIComponent(item.prompt)}`,
                )
              }
            >
              <img src={item.imagem} alt={item.titulo} />
              <div className="trend-card-caption">
                <span className="trend-tag">{item.tag}</span>
                <strong>{item.titulo}</strong>
              </div>
            </button>
          ))}
        </div>
      </section>

      <div className="home-catalog-strip">
        <div>
          <strong>Peça nova no armário?</strong>
          <span>
            {totalPecas !== null
              ? `${totalPecas} ${totalPecas === 1 ? 'peça catalogada' : 'peças catalogadas'} até agora`
              : 'Fotografe e classifique automaticamente'}
          </span>
        </div>
        <button
          type="button"
          className="btn-circle-olive"
          onClick={() => navegar('/cadastrar')}
          aria-label="Cadastrar nova peça"
        >
          <IconPlus size={18} />
        </button>
      </div>

      {painelAberto && (
        <div
          className="modal-backdrop"
          onClick={() => setPainelAberto(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Resumo do seu StyleUp"
        >
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-sheet-header">
              <h2 style={{ margin: 0 }}>Seu Resumo StyleUp</h2>
              <button
                type="button"
                className="btn-icon-ghost"
                onClick={() => setPainelAberto(false)}
                aria-label="Fechar painel"
              >
                <IconClose size={18} />
              </button>
            </div>

            <p className="legenda" style={{ marginBottom: 12 }}>
              Mantenha suas peças atualizadas para receber combinações mais precisas para o clima e ocasião.
            </p>

            <div className="metrics-grid" style={{ marginBottom: 14 }}>
              <div className="metric-card">
                <span>Peças no acervo</span>
                <strong>{totalPecas ?? '—'}</strong>
              </div>
              <div className="metric-card">
                <span>Looks gerados</span>
                <strong>{consultas ?? '—'}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="primario"
                onClick={() => {
                  setPainelAberto(false)
                  navegar('/cadastrar')
                }}
              >
                + Cadastrar peça
              </button>
              <button
                type="button"
                className="secundario"
                onClick={() => {
                  setPainelAberto(false)
                  navegar('/gerador')
                }}
              >
                Gerar look
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

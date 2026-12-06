import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import {
  IconClose,
  IconEye,
  IconEyeOff,
  IconMoreHorizontal,
  IconPlus,
  IconSearch,
  IconShirt,
  IconTrash,
} from '../components/Icons'
import { api, type Peca } from '../lib/api'
import { eFotoRecortada, urlAssinada } from '../lib/supabase'

const ABAS_PAPEL = [
  { chave: '', rotulo: 'TODAS' },
  { chave: 'superior', rotulo: 'CAMISETAS' },
  { chave: 'inferior', rotulo: 'CALÇAS' },
  { chave: 'calcado', rotulo: 'SAPATOS' },
  { chave: 'sobreposicao', rotulo: 'TERCEIRA PEÇA' },
  { chave: 'acessorio', rotulo: 'ACESSÓRIOS' },
]

/** Funcionalidade 6.3.1: consulta, filtro por categoria/busca, disponibilidade e remoção. */
export default function GuardaRoupa() {
  const navegar = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const termoUrl = searchParams.get('q') ?? ''

  const [pecas, setPecas] = useState<Peca[]>([])
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [papel, setPapel] = useState('')
  const [busca, setBusca] = useState(termoUrl)
  const [menuAbertoId, setMenuAbertoId] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    setBusca(termoUrl)
  }, [termoUrl])

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const lista = await api.listarPecas(papel ? { papel } : {})
      setPecas(lista)
      setErro(null)

      // as fotos ficam em bucket privado: cada uma precisa de URL assinada
      const pares = await Promise.all(
        lista
          .filter((p) => p.imagem_path)
          .map(async (p) => [p.id, await urlAssinada(p.imagem_path!)] as const),
      )
      setUrls(Object.fromEntries(pares.filter(([, u]) => u)) as Record<string, string>)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao carregar o guarda-roupa.')
    } finally {
      setCarregando(false)
    }
  }, [papel])

  useEffect(() => {
    carregar()
  }, [carregar])

  const pecasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return pecas
    return pecas.filter((p) => {
      const alvo = `${p.rotulo ?? ''} ${p.categoria} ${p.cor_nome} ${p.codigo}`.toLowerCase()
      return alvo.includes(q)
    })
  }, [pecas, busca])

  async function alternarDisponibilidade(peca: Peca) {
    setMenuAbertoId(null)
    // atualização otimista: a lista responde na hora e reverte se der erro
    setPecas((atual) =>
      atual.map((p) => (p.id === peca.id ? { ...p, disponivel: !p.disponivel } : p)),
    )
    try {
      await api.atualizarPeca(peca.id, { disponivel: !peca.disponivel })
    } catch {
      setPecas((atual) =>
        atual.map((p) => (p.id === peca.id ? { ...p, disponivel: peca.disponivel } : p)),
      )
      setErro('Não foi possível alterar a disponibilidade.')
    }
  }

  async function remover(peca: Peca) {
    setMenuAbertoId(null)
    if (!confirm(`Remover ${peca.rotulo ?? peca.categoria} (${peca.codigo})?`)) return
    try {
      await api.removerPeca(peca.id)
      setPecas((atual) => atual.filter((p) => p.id !== peca.id))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao remover a peça.')
    }
  }

  function limparBusca() {
    setBusca('')
    if (searchParams.has('q')) {
      const novo = new URLSearchParams(searchParams)
      novo.delete('q')
      setSearchParams(novo, { replace: true })
    }
  }

  return (
    <div onClick={() => menuAbertoId && setMenuAbertoId(null)}>
      <header className="wardrobe-header">
        <div>
          <h1>Meu Guarda - Roupas</h1>
          <p className="legenda" style={{ marginBottom: 0 }}>
            {pecasFiltradas.length}{' '}
            {pecasFiltradas.length === 1 ? 'peça encontrada' : 'peças encontradas'}
          </p>
        </div>

        <button
          type="button"
          className="btn-circle-olive"
          onClick={() => navegar('/cadastrar')}
          aria-label="Cadastrar nova peça"
        >
          <IconPlus size={20} />
        </button>
      </header>

      <div className="search-form" style={{ marginBottom: 12 }}>
        <span className="search-icon">
          <IconSearch size={17} />
        </span>
        <input
          type="search"
          placeholder="Filtrar por nome, cor ou código..."
          aria-label="Filtrar peças por nome, cor ou código"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {busca && (
          <button
            type="button"
            onClick={limparBusca}
            aria-label="Limpar busca"
            style={{
              position: 'absolute',
              right: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              minHeight: 28,
              width: 28,
              padding: 0,
              borderRadius: '50%',
              border: 'none',
              background: 'transparent',
            }}
          >
            <IconClose size={15} />
          </button>
        )}
      </div>

      <div className="filter-pills" role="tablist" aria-label="Filtrar por categoria">
        {ABAS_PAPEL.map((aba) => {
          const ativo = papel === aba.chave
          return (
            <button
              key={aba.chave || 'todas'}
              type="button"
              role="tab"
              aria-selected={ativo}
              className={`pill-tab ${ativo ? 'ativo' : ''}`}
              onClick={() => setPapel(aba.chave)}
            >
              {aba.rotulo}
            </button>
          )
        })}
      </div>

      {erro && <div className="erro">{erro}</div>}
      {carregando && <p className="aviso">Carregando seu acervo…</p>}

      {!carregando && pecasFiltradas.length === 0 && (
        <section className="cartao" style={{ textAlign: 'center', padding: '28px 18px', marginTop: 12 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: 'var(--accent-olive-soft)',
              color: 'var(--accent-olive)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 10,
            }}
          >
            <IconShirt size={24} />
          </div>
          <h2 style={{ marginBottom: 6 }}>
            {busca ? 'Nenhuma peça corresponde à busca' : 'Nenhuma peça nesta categoria'}
          </h2>
          <p className="legenda" style={{ marginBottom: 16 }}>
            {busca
              ? 'Tente outro termo ou limpe o filtro para ver todas as peças.'
              : 'Comece cadastrando pelo menos uma parte de cima, uma de baixo e um calçado — é o mínimo para a primeira recomendação.'}
          </p>
          {busca ? (
            <button type="button" className="secundario" onClick={limparBusca}>
              Limpar filtro de busca
            </button>
          ) : (
            <button type="button" className="primario" onClick={() => navegar('/cadastrar')}>
              + Cadastrar peça agora
            </button>
          )}
        </section>
      )}

      <div className="grade">
        {pecasFiltradas.map((peca) => {
          const menuAberto = menuAbertoId === peca.id
          return (
            <article
              key={peca.id}
              className={`peca-card ${peca.disponivel ? '' : 'indisponivel'}`}
            >
              <div className="peca-photo-stage">
                {urls[peca.id] ? (
                  <img
                    src={urls[peca.id]}
                    alt={`${peca.rotulo ?? peca.categoria} ${peca.cor_nome}`}
                    className={eFotoRecortada(peca.imagem_path) ? 'img-recorte' : undefined}
                    loading="lazy"
                  />
                ) : (
                  <div className="sem-foto">
                    <IconShirt size={22} />
                    <span>sem foto</span>
                  </div>
                )}

                <button
                  type="button"
                  className="btn-dots"
                  aria-label={`Opções para ${peca.rotulo ?? peca.categoria} (${peca.codigo})`}
                  aria-expanded={menuAberto}
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuAbertoId(menuAberto ? null : peca.id)
                  }}
                >
                  <IconMoreHorizontal size={16} />
                </button>

                {!peca.disponivel && (
                  <span className="badge-indisponivel">Indisponível</span>
                )}
              </div>

              {menuAberto && (
                <div
                  className="peca-menu-popover"
                  role="menu"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => alternarDisponibilidade(peca)}
                  >
                    {peca.disponivel ? (
                      <>
                        <IconEyeOff size={15} />
                        <span>Marcar indisponível</span>
                      </>
                    ) : (
                      <>
                        <IconEye size={15} />
                        <span>Marcar disponível</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="danger"
                    onClick={() => remover(peca)}
                    aria-label={`Remover ${peca.codigo}`}
                  >
                    <IconTrash size={15} />
                    <span>Remover peça</span>
                  </button>
                </div>
              )}

              <div className="peca-info">
                <strong>{peca.rotulo ?? peca.categoria}</strong>
                <div className="peca-cor-linha">
                  <span className="amostra" style={{ background: peca.cor_hex }} />
                  <span>{peca.cor_nome}</span>
                </div>
                <div className="peca-codigo">
                  {peca.codigo} · formalidade {peca.formalidade}
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

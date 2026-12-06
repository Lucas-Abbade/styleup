import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import {
  IconArrowRight,
  IconBriefcase,
  IconChevronLeft,
  IconDumbbell,
  IconFeather,
  IconHeart,
  IconParty,
  IconRefresh,
  IconShare,
  IconSnowflake,
  IconSun,
  IconThermometer,
  IconThumbsDown,
  IconThumbsUp,
} from '../components/Icons'
import LookStage, { ROTULO_PAPEL } from '../components/LookStage'
import { api, posicaoAtual, type Evento, type Look, type Recomendacao } from '../lib/api'
import { eFotoRecortada, urlAssinada } from '../lib/supabase'

interface Inspiracao {
  id: string
  rotulo: string
  evento: string
  temperaturaSugerida?: string
  promptSugerido: string
  icone: React.ReactNode
}

const INSPIRACOES: Inspiracao[] = [
  {
    id: 'trabalho-faculdade',
    rotulo: 'Trabalho / Faculdade',
    evento: 'trabalho',
    promptSugerido: 'Look versátil e alinhado para rotina de trabalho ou faculdade',
    icone: <IconBriefcase size={17} />,
  },
  {
    id: 'role-balada',
    rotulo: 'Rolê / Balada',
    evento: 'balada',
    promptSugerido: 'Look estiloso para sair à noite, jantar ou balada',
    icone: <IconParty size={17} />,
  },
  {
    id: 'dias-frios',
    rotulo: 'Dias frios',
    evento: 'casual',
    temperaturaSugerida: '15',
    promptSugerido: 'Look confortável com sobreposição para dias frios (15 °C)',
    icone: <IconSnowflake size={17} />,
  },
  {
    id: 'verao',
    rotulo: 'Verão',
    evento: 'casual',
    temperaturaSugerida: '30',
    promptSugerido: 'Look leve e fresco para dia quente de verão (30 °C)',
    icone: <IconSun size={17} />,
  },
  {
    id: 'minimalista',
    rotulo: 'Minimalista',
    evento: 'casual',
    promptSugerido: 'Look minimalista em tons neutros e cortes limpos',
    icone: <IconFeather size={17} />,
  },
  {
    id: 'esportivo',
    rotulo: 'Esportivo',
    evento: 'academia',
    promptSugerido: 'Look esportivo funcional para treino e movimento',
    icone: <IconDumbbell size={17} />,
  },
]

const EVENTOS_FALLBACK: Evento[] = [
  { chave: 'casa', rotulo: 'Em casa', formalidade: 1 },
  { chave: 'casual', rotulo: 'Passeio casual', formalidade: 2 },
  { chave: 'academia', rotulo: 'Academia', formalidade: 1 },
  { chave: 'praia', rotulo: 'Praia ou piscina', formalidade: 1 },
  { chave: 'faculdade', rotulo: 'Faculdade', formalidade: 2 },
  { chave: 'trabalho', rotulo: 'Trabalho', formalidade: 3 },
  { chave: 'balada', rotulo: 'Rolê ou balada', formalidade: 3 },
  { chave: 'reuniao', rotulo: 'Reunião ou entrevista', formalidade: 4 },
  { chave: 'jantar', rotulo: 'Jantar ou evento', formalidade: 4 },
  { chave: 'formal', rotulo: 'Evento formal', formalidade: 5 },
]

/**
 * Prévia visual da ocasião enquanto o usuário digita; a interpretação real
 * (incluindo peças pedidas, cores, negações, estilo e clima) ocorre no back-end.
 */
function inferirEventoDoPrompt(texto: string, eventoAtual: string): string {
  const t = texto.toLowerCase()
  if (!t.trim()) return eventoAtual || 'casual'

  if (/\b(casamento|formatura|gala|black tie|evento formal|cerim[oô]nia|cola[cç][aã]o|formal)\b/.test(t)) {
    return 'formal'
  }
  if (/\b(entrevista|reuni[aã]o|apresenta[cç][aã]o|banca|tcc|defesa|semin[aá]rio)\b/.test(t)) {
    return 'reuniao'
  }
  if (/\b(jantar|date|encontro|restaurante|anivers[aá]rio)\b/.test(t)) {
    return 'jantar'
  }
  if (/\b(balada|rol[eê]|festa|bar|barzinho|show|noite|happy hour)\b/.test(t)) {
    return 'balada'
  }
  if (/\b(trabalho|trabalhar|escrit[oó]rio|est[aá]gio|servi[cç]o|office|expediente)\b/.test(t)) {
    return 'trabalho'
  }
  if (/\b(faculdade|aula|universidade|escola|curso|campus)\b/.test(t)) {
    return 'faculdade'
  }
  if (/\b(praia|piscina|clube|cachoeira)\b/.test(t)) {
    return 'praia'
  }
  if (/\b(academia|treino|treinar|malhar|esporte|esportivo|corrida|correr|futebol|gym|caminhada)\b/.test(t)) {
    return 'academia'
  }
  if (/\b(casa|home office)\b/.test(t)) {
    return 'casa'
  }
  if (/\b(casual|passeio|passear|shopping|cinema|dia a dia|almo[cç]o)\b/.test(t)) {
    return 'casual'
  }
  return eventoAtual || 'casual'
}

/**
 * Funcionalidades 6.4.1, 6.5.1 e 6.6.2:
 * Tela 4 (Gerador de Looks) e Tela 5 (Look Gerado + Vitrine em Cards).
 */
export default function Recomendar() {
  const navegar = useNavigate()
  const [searchParams] = useSearchParams()

  const [eventos, setEventos] = useState<Evento[]>(EVENTOS_FALLBACK)
  const [evento, setEvento] = useState(searchParams.get('evento') || 'casual')
  const [eventoManual, setEventoManual] = useState<string | null>(searchParams.get('evento'))
  const [promptTexto, setPromptTexto] = useState(searchParams.get('prompt') || '')
  const [inspiracaoAtiva, setInspiracaoAtiva] = useState<string | null>(null)
  const [temperaturaInput, setTemperaturaInput] = useState('')

  const [resultado, setResultado] = useState<Recomendacao | null>(null)
  const [indiceLookAtivo, setIndiceLookAtivo] = useState(0)
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [votos, setVotos] = useState<Record<string, boolean>>({})
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [duracao, setDuracao] = useState<number | null>(null)
  const [avisoCompartilhar, setAvisoCompartilhar] = useState<string | null>(null)

  useEffect(() => {
    api
      .eventos()
      .then((lista) => {
        if (lista && lista.length > 0) setEventos(lista)
      })
      .catch(() => setEventos(EVENTOS_FALLBACK))
  }, [])

  function selecionarInspiracao(insp: Inspiracao) {
    setInspiracaoAtiva(insp.id)
    setEventoManual(null)
    setEvento(insp.evento)
    setPromptTexto(insp.promptSugerido)
    setTemperaturaInput(insp.temperaturaSugerida ?? '')
  }

  function aoDigitarPrompt(valor: string) {
    setPromptTexto(valor)
    setInspiracaoAtiva(null)
    if (!eventoManual) {
      setEvento(inferirEventoDoPrompt(valor, 'casual'))
    }
  }

  async function pedir() {
    setCarregando(true)
    setErro(null)
    setVotos({})

    const inicio = performance.now()
    try {
      const textoLimpo = promptTexto.trim()
      const tempLimpa = temperaturaInput.trim()
      const temTemperaturaManual = tempLimpa !== '' && !Number.isNaN(Number(tempLimpa))

      const payload: Parameters<typeof api.recomendar>[0] = {}
      if (textoLimpo) payload.texto = textoLimpo
      if (inspiracaoAtiva) payload.inspiracao = inspiracaoAtiva
      if (eventoManual) {
        payload.evento = eventoManual
      } else if (!textoLimpo && !inspiracaoAtiva) {
        payload.evento = evento || 'casual'
      }

      // REGRA CRÍTICA DA API:
      // Se o usuário preencheu temperatura manual, enviar SEM latitude/longitude
      // para que o backend não sobrescreva com o clima do Open-Meteo.
      if (temTemperaturaManual) {
        payload.temperatura = Number(tempLimpa)
      } else {
        const coords = await posicaoAtual()
        if (coords) {
          payload.latitude = coords.latitude
          payload.longitude = coords.longitude
        }
      }

      const recomendacao = await api.recomendar(payload)
      setEvento(recomendacao.contexto.evento)
      setResultado(recomendacao)
      setIndiceLookAtivo(0)
      setDuracao(Math.round(performance.now() - inicio))

      const caminhos = recomendacao.looks.flatMap((l) =>
        l.pecas.filter((p) => p.imagem_path).map((p) => [p.id, p.imagem_path!] as const),
      )
      const pares = await Promise.all(
        caminhos.map(async ([id, caminho]) => [id, await urlAssinada(caminho)] as const),
      )
      setUrls(Object.fromEntries(pares.filter(([, u]) => u)) as Record<string, string>)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao gerar a recomendação.')
    } finally {
      setCarregando(false)
    }
  }

  async function votar(look: Look, aprovado: boolean) {
    setVotos((atual) => ({ ...atual, [look.id]: aprovado }))
    try {
      await api.enviarFeedback(look.id, aprovado)
    } catch {
      setVotos((atual) => {
        const copia = { ...atual }
        delete copia[look.id]
        return copia
      })
      setErro('Não foi possível registrar o feedback.')
    }
  }

  async function alternarFavorito(look: Look) {
    if (votos[look.id] === true) {
      setVotos((atual) => {
        const copia = { ...atual }
        delete copia[look.id]
        return copia
      })
      try {
        await api.removerFavorito(look.id)
      } catch {
        setVotos((atual) => ({ ...atual, [look.id]: true }))
        setErro('Não foi possível atualizar os favoritos.')
      }
      return
    }
    await votar(look, true)
  }

  async function compartilharLook(look: Look) {
    const resumoPecas = look.pecas.map((p) => `${p.rotulo} (${p.cor_nome})`).join(', ')
    const texto = `StyleUp • Look Opção ${look.posicao}: ${resumoPecas}. ${look.explicacao}`
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Meu Look StyleUp',
          text: texto,
        })
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(texto)
        setAvisoCompartilhar('Resumo do look copiado!')
        setTimeout(() => setAvisoCompartilhar(null), 2600)
      }
    } catch {
      // usuário cancelou compartilhamento
    }
  }

  function gerarOutroLook() {
    if (!resultado) return
    if (indiceLookAtivo + 1 < resultado.looks.length) {
      setIndiceLookAtivo(indiceLookAtivo + 1)
    } else {
      pedir()
    }
  }

  const clima = resultado?.contexto
  const lookAtual = resultado?.looks[indiceLookAtivo] ?? resultado?.looks[0]
  const rotuloEventoAtual =
    clima?.evento_rotulo ??
    eventos.find((ev) => ev.chave === (clima?.evento ?? evento))?.rotulo ??
    clima?.evento ??
    evento

  // ========================================================================
  // TELA 5: Look Gerado + Vitrine de Moda em Cards
  // ========================================================================
  if (resultado && lookAtual) {
    return (
      <>
        <header className="top-nav-header">
          <button
            type="button"
            className="btn-icon-ghost"
            onClick={() => setResultado(null)}
            aria-label="Voltar ao gerador de looks"
          >
            <IconChevronLeft size={20} />
          </button>
          <h1>Look Gerado</h1>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn-icon-ghost"
              onClick={() => alternarFavorito(lookAtual)}
              aria-label={
                votos[lookAtual.id] === true
                  ? 'Remover look dos favoritos'
                  : 'Salvar look nos favoritos'
              }
              style={
                votos[lookAtual.id] === true ? { color: 'var(--accent-olive)' } : undefined
              }
            >
              <IconHeart size={18} active={votos[lookAtual.id] === true} />
            </button>
            <button
              type="button"
              className="btn-icon-ghost"
              onClick={() => compartilharLook(lookAtual)}
              aria-label="Compartilhar ou copiar resumo do look"
            >
              <IconShare size={18} />
            </button>
          </div>
        </header>

        {avisoCompartilhar && <div className="toast-aviso">{avisoCompartilhar}</div>}
        {erro && <div className="erro">{erro}</div>}

        {resultado.looks.length > 1 && (
          <div className="look-tabs" role="tablist" aria-label="Opções de look">
            {resultado.looks.map((lk, idx) => (
              <button
                key={lk.id}
                type="button"
                role="tab"
                aria-selected={idx === indiceLookAtivo}
                className={`look-tab-btn ${idx === indiceLookAtivo ? 'ativo' : ''}`}
                onClick={() => setIndiceLookAtivo(idx)}
              >
                Opção {lk.posicao}
              </button>
            ))}
          </div>
        )}

        {/* Palco Principal do Look (disposição anatômica) */}
        <LookStage
          pecas={lookAtual.pecas}
          urls={urls}
          ariaLabel={`Composição visual da Opção ${lookAtual.posicao}`}
        />

        {/* Metadados do Look */}
        <div className="look-badges-row">
          <span className="badge-taupe">
            {rotuloEventoAtual} • FORMALIDADE {clima?.formalidade_alvo ?? '—'}
          </span>

          {clima?.temperatura != null && (
            <span className="badge-clima">
              {clima.temperatura.toFixed(0)} °C
              {clima.chuva_prob != null
                ? ` · ${Math.round(clima.chuva_prob * 100)}% chuva`
                : ''}
            </span>
          )}

          {duracao !== null && (
            <span className="badge-clima">{(duracao / 1000).toFixed(1)} s</span>
          )}
        </div>

        {clima?.entendido && clima.entendido.length > 0 && (
          <div className="look-badges-row" aria-label="Pedido entendido">
            {clima.entendido.map((item) => (
              <span key={item} className="badge-clima">
                {item}
              </span>
            ))}
          </div>
        )}

        {resultado.avisos && resultado.avisos.length > 0 && (
          <div
            className="cartao"
            role="status"
            style={{ padding: '10px 14px', marginBottom: 12 }}
          >
            {resultado.avisos.map((aviso) => (
              <p key={aviso} className="aviso" style={{ margin: '4px 0' }}>
                {aviso}
              </p>
            ))}
          </div>
        )}

        <p className="explicacao">{lookAtual.explicacao}</p>

        {/* Vitrine de Moda em Cards (#EDEAE1) */}
        <h2 className="vitrine-header">Peças deste look</h2>
        <div className="linha-look">
          {lookAtual.pecas.map((peca) => (
            <div key={peca.id} className="vitrine-card">
              <div className="vitrine-photo">
                {urls[peca.id] ? (
                  <img
                    src={urls[peca.id]}
                    alt={`${peca.rotulo} ${peca.cor_nome}`}
                    className={eFotoRecortada(peca.imagem_path) ? 'img-recorte' : undefined}
                  />
                ) : (
                  <div className="sem-foto">sem foto</div>
                )}
              </div>
              <strong>{peca.rotulo}</strong>
              <div className="vitrine-cor">
                <span className="amostra" style={{ background: peca.cor_hex }} />
                <span>{peca.cor_nome}</span>
              </div>
              <span className="peca-codigo">
                {ROTULO_PAPEL[peca.papel] ?? peca.papel} · {peca.codigo}
              </span>
            </div>
          ))}
        </div>

        {/* Feedback (RNF04) */}
        <div className="acoes">
          <button
            type="button"
            className={votos[lookAtual.id] === true ? 'escolhido' : ''}
            onClick={() => votar(lookAtual, true)}
          >
            <IconThumbsUp size={17} active={votos[lookAtual.id] === true} />
            <span>Gostei</span>
          </button>
          <button
            type="button"
            className={votos[lookAtual.id] === false ? 'escolhido' : ''}
            onClick={() => votar(lookAtual, false)}
          >
            <IconThumbsDown size={17} active={votos[lookAtual.id] === false} />
            <span>Não gostei</span>
          </button>
        </div>

        {/* Ações Inferiores */}
        <div className="look-bottom-actions">
          <button
            type="button"
            className="primario"
            onClick={gerarOutroLook}
            disabled={carregando}
          >
            <IconRefresh size={17} />
            <span>
              {carregando
                ? 'Montando os looks…'
                : indiceLookAtivo + 1 < resultado.looks.length
                  ? `Ver próxima sugestão (Opção ${indiceLookAtivo + 2})`
                  : 'Gerar outro look'}
            </span>
          </button>

          <button
            type="button"
            className="secundario"
            onClick={() => setResultado(null)}
          >
            Voltar ao gerador
          </button>
        </div>
      </>
    )
  }

  // ========================================================================
  // TELA 4: Formulário do Gerador de Looks
  // ========================================================================
  return (
    <>
      <h1>Gerador de Looks</h1>
      <p className="legenda">
        Descreva o estilo, a ocasião ou escolha uma inspiração e deixe a gente montar um
        look para você.
      </p>

      <div className="prompt-box">
        <label htmlFor="prompt-estilo" style={{ marginTop: 0 }}>
          Seu estilo ou compromisso de hoje
        </label>
        <textarea
          id="prompt-estilo"
          maxLength={300}
          placeholder="Ex: Quero um look com camiseta branca, moletom ou jaqueta e relógio..."
          value={promptTexto}
          onChange={(e) => aoDigitarPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              if (!carregando) pedir()
            }
          }}
        />
        <button
          type="button"
          className="btn-circle-olive"
          onClick={pedir}
          disabled={carregando}
          aria-label="Gerar look agora"
        >
          <IconArrowRight size={19} />
        </button>
      </div>

      <p className="inspiration-label">Ou escolha uma inspiração</p>
      <div className="inspiration-grid">
        {INSPIRACOES.map((insp) => {
          const ativo = inspiracaoAtiva === insp.id
          return (
            <button
              key={insp.id}
              type="button"
              className={`chip-inspiracao ${ativo ? 'ativo' : ''}`}
              onClick={() => selecionarInspiracao(insp)}
            >
              <span className="chip-icon">{insp.icone}</span>
              <span>{insp.rotulo}</span>
            </button>
          )
        })}
      </div>

      <label htmlFor="evento">Ocasião selecionada</label>
      <div className="eventos-pills-row" role="radiogroup" aria-label="Ocasião do compromisso">
        {eventos.map((ev) => {
          const ativo = evento === ev.chave
          return (
            <button
              key={ev.chave}
              type="button"
              role="radio"
              aria-checked={ativo}
              className={`evento-mini-pill ${ativo ? 'ativo' : ''}`}
              onClick={() => {
                if (eventoManual === ev.chave && (promptTexto.trim() || inspiracaoAtiva)) {
                  setEventoManual(null)
                  setEvento(inferirEventoDoPrompt(promptTexto, 'casual'))
                } else {
                  setEventoManual(ev.chave)
                  setEvento(ev.chave)
                  setInspiracaoAtiva(null)
                }
              }}
            >
              {ev.rotulo}
            </button>
          )
        })}
      </div>

      <label htmlFor="temperatura-manual">Clima (opcional)</label>
      <div className="temp-input-container">
        <span className="temp-icon">
          <IconThermometer size={18} />
        </span>
        <input
          id="temperatura-manual"
          type="number"
          inputMode="numeric"
          min={-10}
          max={48}
          placeholder="Inserir temperatura"
          value={temperaturaInput}
          onChange={(e) => setTemperaturaInput(e.target.value)}
        />
        <span className="temp-unit">°C</span>
      </div>

      {erro && (
        <div className="erro">
          {erro}
          {erro.toLowerCase().includes('peça') && (
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                className="secundario"
                onClick={() => navegar('/cadastrar')}
              >
                Ir para Cadastrar Peça
              </button>
            </div>
          )}
        </div>
      )}

      {carregando && (
        <p className="aviso" style={{ fontWeight: 600 }}>
          Montando os looks ideais com as peças do seu guarda-roupa…
        </p>
      )}

      <section className="hero-banner" style={{ minHeight: 148, marginTop: 8 }}>
        <div className="hero-banner-content">
          <h2>Looks que combinam com você</h2>
          <p>
            Ocasião: <strong>{rotuloEventoAtual}</strong>
            {temperaturaInput.trim() ? ` · ${temperaturaInput.trim()} °C` : ' · Clima automático'}
          </p>
        </div>

        <button
          type="button"
          className="btn-circle-white"
          onClick={pedir}
          disabled={carregando}
          aria-label="Gerar combinações de look"
        >
          <IconArrowRight size={19} />
        </button>
      </section>
    </>
  )
}

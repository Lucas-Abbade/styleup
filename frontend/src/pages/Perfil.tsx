import type { Session } from '@supabase/supabase-js'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconHanger,
  IconHeart,
  IconHelp,
  IconLogOut,
  IconPencil,
  IconSettings,
  IconShirt,
  IconSparkles,
  IconStyleBars,
} from '../components/Icons'
import LookStage from '../components/LookStage'
import { api, type LookFavorito, type Peca } from '../lib/api'
import { eFotoRecortada, enviarFoto, supabase, urlAssinada } from '../lib/supabase'

const TAMANHO_MAXIMO_FOTO = 12 * 1024 * 1024
const TAMANHO_PALCO = 240
const TAMANHO_SAIDA = 512

interface EstadoRecorte {
  url: string
  elemento: HTMLImageElement
  larguraNatural: number
  alturaNatural: number
}

function limitarOffset(
  x: number,
  y: number,
  largura: number,
  altura: number,
  palco: number,
) {
  const maxX = Math.max(0, (largura - palco) / 2)
  const maxY = Math.max(0, (altura - palco) / 2)
  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y)),
  }
}

function carregarImagem(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível abrir a imagem selecionada.'))
    img.src = url
  })
}

function normalizarUsername(bruto: string): string {
  return bruto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._]/g, '')
}

export default function Perfil({ sessao }: { sessao: Session }) {
  const navegar = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const abaFavoritos = searchParams.get('aba') === 'favoritos'
  const inputFotoRef = useRef<HTMLInputElement>(null)

  const meta = sessao.user.user_metadata ?? {}
  const nome =
    (meta.nome as string | undefined)?.trim() ||
    sessao.user.email?.split('@')[0] ||
    'Usuário StyleUp'
  const username =
    normalizarUsername(
      (meta.username as string | undefined) ||
        nome ||
        sessao.user.email?.split('@')[0] ||
        'usuario',
    ) || 'usuario'
  const bio = (meta.bio as string | undefined)?.trim() ?? ''
  const avatarPath = (meta.avatar_path as string | undefined) || null
  const inicial = nome.charAt(0).toUpperCase()

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [enviandoFoto, setEnviandoFoto] = useState(false)
  const [pecas, setPecas] = useState<Peca[]>([])
  const [favoritos, setFavoritos] = useState<LookFavorito[]>([])
  const [urlsImagens, setUrlsImagens] = useState<Record<string, string>>({})
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const [editandoPerfil, setEditandoPerfil] = useState(false)
  const [formNome, setFormNome] = useState(nome)
  const [formUsername, setFormUsername] = useState(username)
  const [formBio, setFormBio] = useState(bio)
  const [salvandoPerfil, setSalvandoPerfil] = useState(false)

  const [recorte, setRecorte] = useState<EstadoRecorte | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const arrastoRef = useRef<{
    pointerId: number
    inicioX: number
    inicioY: number
    baseX: number
    baseY: number
  } | null>(null)

  useEffect(() => {
    return () => {
      if (recorte) URL.revokeObjectURL(recorte.url)
    }
  }, [recorte])

  useEffect(() => {
    let ativo = true
    if (!avatarPath) {
      setAvatarUrl(null)
      return
    }
    urlAssinada(avatarPath).then((url) => {
      if (ativo) setAvatarUrl(url)
    })
    return () => {
      ativo = false
    }
  }, [avatarPath])

  useEffect(() => {
    let ativo = true
    setCarregando(true)
    Promise.all([
      api.listarPecas().catch(() => [] as Peca[]),
      api.listarFavoritos().catch(() => [] as LookFavorito[]),
    ])
      .then(async ([listaPecas, listaFavs]) => {
        if (!ativo) return
        setPecas(listaPecas)
        setFavoritos(listaFavs)

        const itensComFoto = new Map<string, string>()
        for (const p of listaPecas.slice(0, 4)) {
          if (p.imagem_path) itensComFoto.set(p.id, p.imagem_path)
        }
        for (const lk of listaFavs) {
          for (const p of lk.pecas) {
            if (p.imagem_path) itensComFoto.set(p.id, p.imagem_path)
          }
        }

        const pares = await Promise.all(
          Array.from(itensComFoto.entries()).map(
            async ([id, caminho]) => [id, await urlAssinada(caminho)] as const,
          ),
        )
        if (!ativo) return
        setUrlsImagens(Object.fromEntries(pares.filter(([, u]) => u)) as Record<string, string>)
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [])

  function abrirFavoritos() {
    setSearchParams({ aba: 'favoritos' })
  }

  function voltarPerfil() {
    setSearchParams({})
  }

  function abrirEdicaoPerfil() {
    setFormNome(nome)
    setFormUsername(username)
    setFormBio(bio)
    setErro(null)
    setEditandoPerfil(true)
  }

  function fecharRecorte() {
    setRecorte((atual) => {
      if (atual) URL.revokeObjectURL(atual.url)
      return null
    })
    arrastoRef.current = null
  }

  async function selecionarFoto(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!arquivo) return

    if (!arquivo.type.startsWith('image/')) {
      setErro('Selecione um arquivo de imagem válido.')
      return
    }
    if (arquivo.size > TAMANHO_MAXIMO_FOTO) {
      setErro('A foto deve ter no máximo 12 MB.')
      return
    }

    setErro(null)
    const urlObjeto = URL.createObjectURL(arquivo)
    try {
      const img = await carregarImagem(urlObjeto)
      fecharRecorte()
      setZoom(1)
      setOffset({ x: 0, y: 0 })
      setRecorte({
        url: urlObjeto,
        elemento: img,
        larguraNatural: img.naturalWidth || 1,
        alturaNatural: img.naturalHeight || 1,
      })
    } catch (e) {
      URL.revokeObjectURL(urlObjeto)
      setErro(e instanceof Error ? e.message : 'Falha ao carregar a imagem.')
    }
  }

  function alterarZoom(novoValor: number) {
    const z = Math.min(3, Math.max(1, novoValor))
    setZoom(z)
    if (!recorte) return
    const escala =
      Math.max(
        TAMANHO_PALCO / recorte.larguraNatural,
        TAMANHO_PALCO / recorte.alturaNatural,
      ) * z
    setOffset((atual) =>
      limitarOffset(
        atual.x,
        atual.y,
        recorte.larguraNatural * escala,
        recorte.alturaNatural * escala,
        TAMANHO_PALCO,
      ),
    )
  }

  function iniciarArrasto(e: React.PointerEvent<HTMLDivElement>) {
    if (!recorte) return
    e.currentTarget.setPointerCapture(e.pointerId)
    arrastoRef.current = {
      pointerId: e.pointerId,
      inicioX: e.clientX,
      inicioY: e.clientY,
      baseX: offset.x,
      baseY: offset.y,
    }
  }

  function moverArrasto(e: React.PointerEvent<HTMLDivElement>) {
    const drag = arrastoRef.current
    if (!drag || drag.pointerId !== e.pointerId || !recorte) return
    const escala =
      Math.max(
        TAMANHO_PALCO / recorte.larguraNatural,
        TAMANHO_PALCO / recorte.alturaNatural,
      ) * zoom
    setOffset(
      limitarOffset(
        drag.baseX + (e.clientX - drag.inicioX),
        drag.baseY + (e.clientY - drag.inicioY),
        recorte.larguraNatural * escala,
        recorte.alturaNatural * escala,
        TAMANHO_PALCO,
      ),
    )
  }

  function encerrarArrasto(e: React.PointerEvent<HTMLDivElement>) {
    if (arrastoRef.current?.pointerId === e.pointerId) {
      arrastoRef.current = null
    }
  }

  async function confirmarRecorte() {
    if (!recorte) return
    setErro(null)
    setEnviandoFoto(true)

    const escala =
      Math.max(
        TAMANHO_PALCO / recorte.larguraNatural,
        TAMANHO_PALCO / recorte.alturaNatural,
      ) * zoom
    const larguraExibida = recorte.larguraNatural * escala
    const alturaExibida = recorte.alturaNatural * escala
    const stageLeft = (TAMANHO_PALCO - larguraExibida) / 2 + offset.x
    const stageTop = (TAMANHO_PALCO - alturaExibida) / 2 + offset.y
    const fator = TAMANHO_SAIDA / TAMANHO_PALCO

    let previaLocal: string | null = null
    try {
      const canvas = document.createElement('canvas')
      canvas.width = TAMANHO_SAIDA
      canvas.height = TAMANHO_SAIDA
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Seu navegador não suporta redimensionamento de imagem.')

      ctx.drawImage(
        recorte.elemento,
        stageLeft * fator,
        stageTop * fator,
        larguraExibida * fator,
        alturaExibida * fator,
      )

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Falha ao gerar a imagem recortada.'))),
          'image/jpeg',
          0.9,
        )
      })

      const arquivoRedimensionado = new File([blob], 'avatar.jpg', { type: 'image/jpeg' })
      previaLocal = URL.createObjectURL(blob)
      setAvatarUrl(previaLocal)
      fecharRecorte()

      const novoCaminho = await enviarFoto(arquivoRedimensionado, sessao.user.id)
      const assinada = await urlAssinada(novoCaminho)
      const { error } = await supabase.auth.updateUser({
        data: { avatar_path: novoCaminho },
      })
      if (error) throw error

      if (avatarPath && avatarPath !== novoCaminho) {
        supabase.storage.from('pecas').remove([avatarPath]).catch(() => {})
      }
      setAvatarUrl(assinada)
    } catch (e) {
      setAvatarUrl(avatarPath ? await urlAssinada(avatarPath) : null)
      setErro(e instanceof Error ? e.message : 'Não foi possível atualizar a foto de perfil.')
    } finally {
      if (previaLocal) URL.revokeObjectURL(previaLocal)
      setEnviandoFoto(false)
    }
  }

  async function salvarPerfil(evento: React.FormEvent) {
    evento.preventDefault()
    const novoUsername = normalizarUsername(formUsername) || normalizarUsername(formNome) || 'usuario'
    setSalvandoPerfil(true)
    setErro(null)
    try {
      const { error } = await supabase.auth.updateUser({
        data: {
          nome: formNome.trim() || nome,
          username: novoUsername,
          bio: formBio.trim(),
        },
      })
      if (error) throw error
      setEditandoPerfil(false)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar o perfil.')
    } finally {
      setSalvandoPerfil(false)
    }
  }

  async function desfavoritar(lookId: string) {
    const anterior = favoritos
    setFavoritos((atual) => atual.filter((l) => l.id !== lookId))
    try {
      await api.removerFavorito(lookId)
    } catch {
      setFavoritos(anterior)
      setErro('Não foi possível remover o look dos favoritos.')
    }
  }

  async function sair() {
    await supabase.auth.signOut()
  }

  if (abaFavoritos) {
    return (
      <>
        <header className="top-nav-header">
          <button
            type="button"
            className="btn-icon-ghost"
            onClick={voltarPerfil}
            aria-label="Voltar ao perfil"
          >
            <IconChevronLeft size={20} />
          </button>
          <h1>Meus favoritos</h1>
          <div style={{ width: 40 }} aria-hidden="true" />
        </header>

        <p className="legenda">
          {favoritos.length}{' '}
          {favoritos.length === 1 ? 'look salvo por você' : 'looks salvos por você'}
        </p>

        {erro && <div className="erro">{erro}</div>}
        {carregando && <p className="aviso">Carregando seus looks favoritos…</p>}

        {!carregando && favoritos.length === 0 && (
          <section
            className="cartao"
            style={{ textAlign: 'center', padding: '28px 18px', marginTop: 12 }}
          >
            <div className="perfil-empty-icon">
              <IconHeart size={24} />
            </div>
            <h2 style={{ marginBottom: 6 }}>Nenhum look favoritado ainda</h2>
            <p className="legenda" style={{ marginBottom: 16 }}>
              Gere combinações no Gerador de Looks e toque em &ldquo;Gostei&rdquo; ou no
              coração para salvá-las aqui.
            </p>
            <button type="button" className="primario" onClick={() => navegar('/gerador')}>
              <IconSparkles size={17} />
              <span>Ir para o Gerador de Looks</span>
            </button>
          </section>
        )}

        <div className="favoritos-lista">
          {favoritos.map((look) => (
            <article key={look.id} className="cartao favorito-card">
              <div className="favorito-card-topo">
                <div className="look-badges-row" style={{ marginBottom: 0 }}>
                  <span className="badge-taupe">
                    {look.evento_rotulo} • Formalidade {look.formalidade_alvo}
                  </span>
                  {look.temperatura != null && (
                    <span className="badge-clima">{look.temperatura.toFixed(0)} °C</span>
                  )}
                </div>

                <button
                  type="button"
                  className="btn-icon-ghost favorito-remover-btn"
                  onClick={() => desfavoritar(look.id)}
                  aria-label="Remover look dos favoritos"
                >
                  <IconHeart size={18} active />
                </button>
              </div>

              <LookStage
                pecas={look.pecas}
                urls={urlsImagens}
                ariaLabel={`Composição visual do look ${look.evento_rotulo}`}
                lazy
                className="look-stage--favorito"
              />

              {look.explicacao && (
                <p className="explicacao" style={{ marginBottom: 10 }}>
                  {look.explicacao}
                </p>
              )}

              <div className="favorito-pecas-resumo">
                {look.pecas.map((peca) => (
                  <span key={peca.id} className="favorito-peca-chip">
                    <span className="amostra" style={{ background: peca.cor_hex }} />
                    {peca.rotulo}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </>
    )
  }

  const pecasPreview = pecas.slice(0, 4)

  return (
    <>
      <input
        ref={inputFotoRef}
        type="file"
        accept="image/*"
        onChange={selecionarFoto}
        hidden
      />

      <div className="perfil-top-bar">
        <button
          type="button"
          className="perfil-gear-btn"
          onClick={abrirEdicaoPerfil}
          aria-label="Editar perfil"
        >
          <IconSettings size={22} />
        </button>
      </div>

      <section className="perfil-identidade">
        <div className="perfil-avatar-wrap">
          <button
            type="button"
            className="perfil-avatar-btn"
            onClick={() => inputFotoRef.current?.click()}
            disabled={enviandoFoto}
            aria-label="Adicionar ou trocar foto de perfil"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt={`Foto de perfil de ${nome}`} />
            ) : (
              <span>{inicial}</span>
            )}
          </button>

          <button
            type="button"
            className="perfil-avatar-edit"
            onClick={() => inputFotoRef.current?.click()}
            disabled={enviandoFoto}
            aria-label="Alterar foto de perfil"
          >
            <IconPencil size={14} />
          </button>
        </div>

        <div className="perfil-dados">
          <h1>{nome}</h1>
          <span className="perfil-username">@{username}</span>
          {bio && <p className="perfil-bio">{bio}</p>}
        </div>
      </section>

      {erro && <div className="erro">{erro}</div>}

      <section className="perfil-contadores" aria-label="Indicadores do perfil">
        <button
          type="button"
          className="perfil-contador-item clicavel"
          onClick={abrirFavoritos}
        >
          <strong>{favoritos.length}</strong>
          <span>Looks salvos</span>
        </button>

        <div className="perfil-contador-item">
          <strong>0</strong>
          <span>Seguidores</span>
        </div>

        <div className="perfil-contador-item">
          <strong>0</strong>
          <span>Seguindo</span>
        </div>
      </section>

      <button
        type="button"
        className="perfil-wardrobe-card"
        onClick={() => navegar('/guarda-roupa')}
      >
        <div className="perfil-wardrobe-topo">
          <span className="perfil-wardrobe-titulo">
            <IconHanger size={21} />
            <span>Meu guarda-roupa</span>
          </span>
          <IconChevronRight size={18} />
        </div>

        {pecasPreview.length > 0 ? (
          <div className="perfil-wardrobe-preview">
            {pecasPreview.map((peca) => (
              <div key={peca.id} className="perfil-preview-thumb">
                {urlsImagens[peca.id] ? (
                  <img
                    src={urlsImagens[peca.id]}
                    alt={`${peca.rotulo ?? peca.categoria} ${peca.cor_nome}`}
                    className={eFotoRecortada(peca.imagem_path) ? 'img-recorte' : undefined}
                    loading="lazy"
                  />
                ) : (
                  <div className="perfil-preview-sem-foto">
                    <IconShirt size={20} />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <span className="perfil-wardrobe-vazio">
            {carregando
              ? 'Carregando suas peças…'
              : 'Nenhuma peça cadastrada ainda. Toque para abrir seu acervo.'}
          </span>
        )}
      </button>

      <nav className="perfil-menu-card" aria-label="Opções do perfil">
        <button type="button" className="perfil-menu-item" onClick={abrirFavoritos}>
          <IconHeart size={20} />
          <span>Meus favoritos</span>
          <IconChevronRight size={18} />
        </button>

        <button type="button" className="perfil-menu-item inativo">
          <IconStyleBars size={20} />
          <span>Meu estilo</span>
          <IconChevronRight size={18} />
        </button>

        <button type="button" className="perfil-menu-item inativo">
          <IconHelp size={20} />
          <span>Ajuda e suporte</span>
          <IconChevronRight size={18} />
        </button>

        <button type="button" className="perfil-menu-item" onClick={sair}>
          <IconLogOut size={20} />
          <span>Sair</span>
          <IconChevronRight size={18} />
        </button>
      </nav>

      {editandoPerfil && (
        <div
          className="modal-backdrop"
          onClick={() => setEditandoPerfil(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Editar perfil"
        >
          <form
            className="modal-sheet"
            onClick={(e) => e.stopPropagation()}
            onSubmit={salvarPerfil}
          >
            <div className="modal-sheet-header">
              <h2 style={{ margin: 0 }}>Editar perfil</h2>
              <button
                type="button"
                className="btn-icon-ghost"
                onClick={() => setEditandoPerfil(false)}
                aria-label="Fechar"
              >
                <IconClose size={18} />
              </button>
            </div>

            <button
              type="button"
              className="secundario"
              onClick={() => inputFotoRef.current?.click()}
              disabled={enviandoFoto}
              style={{ marginBottom: 4 }}
            >
              <IconPencil size={15} />
              <span>{enviandoFoto ? 'Enviando foto…' : 'Escolher foto de perfil'}</span>
            </button>

            <label htmlFor="perfil-nome">Nome</label>
            <input
              id="perfil-nome"
              value={formNome}
              onChange={(e) => setFormNome(e.target.value)}
              maxLength={60}
              required
            />

            <label htmlFor="perfil-username">Username (@)</label>
            <input
              id="perfil-username"
              value={formUsername}
              onChange={(e) => setFormUsername(normalizarUsername(e.target.value))}
              placeholder="seuusuario"
              maxLength={32}
              required
            />

            <label htmlFor="perfil-bio">Bio (opcional)</label>
            <input
              id="perfil-bio"
              value={formBio}
              onChange={(e) => setFormBio(e.target.value)}
              placeholder="Ex: amo moda, tecnologia e um bom look ✨"
              maxLength={100}
            />

            <button
              type="submit"
              className="primario"
              disabled={salvandoPerfil}
              style={{ marginTop: 18 }}
            >
              {salvandoPerfil ? 'Salvando…' : 'Salvar alterações'}
            </button>
          </form>
        </div>
      )}

      {recorte && (() => {
        const escala =
          Math.max(
            TAMANHO_PALCO / recorte.larguraNatural,
            TAMANHO_PALCO / recorte.alturaNatural,
          ) * zoom
        const larguraExibida = recorte.larguraNatural * escala
        const alturaExibida = recorte.alturaNatural * escala
        const stageLeft = (TAMANHO_PALCO - larguraExibida) / 2 + offset.x
        const stageTop = (TAMANHO_PALCO - alturaExibida) / 2 + offset.y

        return (
          <div
            className="modal-backdrop modal-backdrop-top"
            onClick={() => !enviandoFoto && fecharRecorte()}
            role="dialog"
            aria-modal="true"
            aria-label="Ajustar foto de perfil"
          >
            <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="modal-sheet-header">
                <h2 style={{ margin: 0 }}>Ajustar foto de perfil</h2>
                <button
                  type="button"
                  className="btn-icon-ghost"
                  onClick={fecharRecorte}
                  disabled={enviandoFoto}
                  aria-label="Cancelar ajuste"
                >
                  <IconClose size={18} />
                </button>
              </div>

              <p className="legenda" style={{ marginBottom: 14 }}>
                Arraste a imagem e ajuste o zoom para enquadrar sua foto.
              </p>

              <div className="avatar-crop-wrapper">
                <div
                  className="avatar-crop-stage"
                  style={{ width: TAMANHO_PALCO, height: TAMANHO_PALCO }}
                  onPointerDown={iniciarArrasto}
                  onPointerMove={moverArrasto}
                  onPointerUp={encerrarArrasto}
                  onPointerCancel={encerrarArrasto}
                  onWheel={(e) => alterarZoom(zoom - e.deltaY * 0.002)}
                >
                  <img
                    src={recorte.url}
                    alt="Prévia da foto de perfil"
                    draggable={false}
                    style={{
                      width: larguraExibida,
                      height: alturaExibida,
                      left: stageLeft,
                      top: stageTop,
                    }}
                  />
                  <div className="avatar-crop-mask" aria-hidden="true" />
                </div>
              </div>

              <div className="avatar-zoom-row">
                <label htmlFor="avatar-zoom" style={{ margin: 0 }}>
                  Zoom
                </label>
                <span>{Math.round(zoom * 100)}%</span>
              </div>
              <input
                id="avatar-zoom"
                className="avatar-zoom-slider"
                type="range"
                min={1}
                max={3}
                step={0.02}
                value={zoom}
                onChange={(e) => alterarZoom(Number(e.target.value))}
              />

              <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                <button
                  type="button"
                  className="secundario"
                  onClick={fecharRecorte}
                  disabled={enviandoFoto}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="primario"
                  onClick={confirmarRecorte}
                  disabled={enviandoFoto}
                >
                  {enviandoFoto ? 'Salvando…' : 'Aplicar foto'}
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </>
  )
}

import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'

import {
  IconHome,
  IconShirt,
  IconSparkles,
  IconUserCircle,
  IconUsers,
} from './components/Icons'
import { api, type TermoLGPD } from './lib/api'
import { supabase } from './lib/supabase'
import Cadastro from './pages/Cadastro'
import Comunidade from './pages/Comunidade'
import GuardaRoupa from './pages/GuardaRoupa'
import Home from './pages/Home'
import Login from './pages/Login'
import Perfil from './pages/Perfil'
import Recomendar from './pages/Recomendar'

export default function App() {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [termoPendente, setTermoPendente] = useState<TermoLGPD | null>(null)
  const [checandoTermo, setChecandoTermo] = useState(false)
  const [aceitouEssencial, setAceitouEssencial] = useState(true)
  const [aceitouLocalizacao, setAceitouLocalizacao] = useState(false)
  const [salvandoTermo, setSalvandoTermo] = useState(false)
  const [erroTermo, setErroTermo] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session)
      setCarregando(false)
    })
    const { data: inscricao } = supabase.auth.onAuthStateChange((_evento, nova) =>
      setSessao(nova),
    )
    return () => inscricao.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!sessao) {
      setTermoPendente(null)
      setChecandoTermo(false)
      return
    }
    let ativo = true
    setChecandoTermo(true)
    api
      .lerPerfil()
      .then(async (perfil) => {
        if (!ativo) return
        if (perfil.consentimento?.exigido && !perfil.consentimento.aceito) {
          const termo = await api.lerTermo()
          if (ativo) setTermoPendente(termo)
        } else {
          setTermoPendente(null)
        }
      })
      .catch(() => {
        if (ativo) setTermoPendente(null)
      })
      .finally(() => {
        if (ativo) setChecandoTermo(false)
      })
    return () => {
      ativo = false
    }
  }, [sessao?.user.id])

  async function confirmarTermo() {
    if (!termoPendente || !aceitouEssencial) return
    setSalvandoTermo(true)
    setErroTermo(null)
    try {
      await api.aceitarConsentimento(termoPendente.versao, aceitouLocalizacao)
      setTermoPendente(null)
    } catch (e) {
      setErroTermo(e instanceof Error ? e.message : 'Não foi possível registrar o consentimento.')
    } finally {
      setSalvandoTermo(false)
    }
  }

  if (carregando || checandoTermo) {
    return (
      <div className="app app-loading">
        <span>Carregando StyleUp…</span>
      </div>
    )
  }

  if (!sessao) return <Login />

  if (termoPendente) {
    return (
      <main className="app" style={{ paddingBottom: 32 }}>
        <section className="cartao" style={{ marginTop: 16 }}>
          <h1 style={{ fontSize: '1.5rem', marginBottom: 8 }}>{termoPendente.titulo}</h1>
          <p className="legenda" style={{ marginBottom: 16 }}>
            {termoPendente.resumo}
          </p>

          {termoPendente.secoes.map((secao) => (
            <div key={secao.titulo} style={{ marginBottom: 14 }}>
              <h2 style={{ fontSize: '1rem', marginBottom: 6 }}>{secao.titulo}</h2>
              <ul style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 4 }}>
                {secao.itens.map((item) => (
                  <li key={item} style={{ fontSize: '0.9rem' }}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div style={{ display: 'grid', gap: 10, marginTop: 18, marginBottom: 16 }}>
            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={aceitouEssencial}
                onChange={(e) => setAceitouEssencial(e.target.checked)}
              />
              <span style={{ fontSize: '0.9rem' }}>
                {termoPendente.finalidades.find((f) => f.obrigatoria)?.rotulo ??
                  'Concordo com o tratamento dos meus dados para usar o StyleUp.'}
              </span>
            </label>

            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={aceitouLocalizacao}
                onChange={(e) => setAceitouLocalizacao(e.target.checked)}
              />
              <span style={{ fontSize: '0.9rem' }}>
                {termoPendente.finalidades.find((f) => !f.obrigatoria)?.rotulo ??
                  'Permitir uso opcional da localização para previsão do tempo.'}
              </span>
            </label>
          </div>

          {erroTermo && <div className="erro">{erroTermo}</div>}

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="primario"
              disabled={!aceitouEssencial || salvandoTermo}
              onClick={confirmarTermo}
              style={{ flex: 1 }}
            >
              {salvandoTermo ? 'Salvando…' : 'Aceitar e continuar'}
            </button>
            <button
              type="button"
              className="secundario"
              onClick={() => supabase.auth.signOut()}
            >
              Sair
            </button>
          </div>
        </section>
      </main>
    )
  }

  return (
    <>
      <main className="app">
        <Routes>
          <Route path="/" element={<Home sessao={sessao} />} />
          <Route path="/guarda-roupa" element={<GuardaRoupa />} />
          <Route path="/gerador" element={<Recomendar />} />
          <Route path="/recomendar" element={<Navigate to="/gerador" replace />} />
          <Route path="/cadastrar" element={<Cadastro usuarioId={sessao.user.id} />} />
          <Route path="/comunidade" element={<Comunidade />} />
          <Route path="/perfil" element={<Perfil sessao={sessao} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <nav className="barra-inferior" aria-label="Navegação principal">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'ativo' : '')}>
          {({ isActive }) => (
            <>
              <span className="nav-icon-pill">
                <IconHome size={20} active={isActive} />
              </span>
              <span>Início</span>
            </>
          )}
        </NavLink>

        <NavLink
          to="/guarda-roupa"
          className={({ isActive }) => (isActive ? 'ativo' : '')}
        >
          {({ isActive }) => (
            <>
              <span className="nav-icon-pill">
                <IconShirt size={20} active={isActive} />
              </span>
              <span>Guarda-Roupa</span>
            </>
          )}
        </NavLink>

        <NavLink to="/gerador" className={({ isActive }) => (isActive ? 'ativo' : '')}>
          {({ isActive }) => (
            <>
              <span className="nav-icon-pill">
                <IconSparkles size={20} active={isActive} />
              </span>
              <span>Gerador</span>
            </>
          )}
        </NavLink>

        <NavLink
          to="/comunidade"
          className={({ isActive }) => (isActive ? 'ativo' : '')}
        >
          {({ isActive }) => (
            <>
              <span className="nav-icon-pill">
                <IconUsers size={20} active={isActive} />
              </span>
              <span>Comunidade</span>
            </>
          )}
        </NavLink>

        <NavLink to="/perfil" className={({ isActive }) => (isActive ? 'ativo' : '')}>
          {({ isActive }) => (
            <>
              <span className="nav-icon-pill">
                <IconUserCircle size={20} active={isActive} />
              </span>
              <span>Perfil</span>
            </>
          )}
        </NavLink>
      </nav>
    </>
  )
}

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

  if (carregando) {
    return (
      <div className="app app-loading">
        <span>Carregando StyleUp…</span>
      </div>
    )
  }

  if (!sessao) return <Login />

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

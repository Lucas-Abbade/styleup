import { useEffect, useRef, useState } from 'react'

import {
  IconChevronLeft,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMail,
  IconUser,
} from '../components/Icons'
import { supabase } from '../lib/supabase'

/**
 * Operações 6.1.1.1 e 6.1.1.2 do Documento de Visão.
 * Inclui a Splash Screen editorial (01 - Splash Screen) e as telas de login e cadastro.
 */
export default function Login() {
  const [etapa, setEtapa] = useState<'splash' | 'auth'>('splash')
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const splashRef = useRef<HTMLElement>(null)
  const authRef = useRef<HTMLElement>(null)

  useEffect(() => {
    // Impede foco via teclado no painel fora da tela sem depender da tipagem JSX de inert no React 18.
    splashRef.current?.toggleAttribute('inert', etapa !== 'splash')
    authRef.current?.toggleAttribute('inert', etapa !== 'auth')
  }, [etapa])

  function abrirAuth(novoModo: 'entrar' | 'criar') {
    setErro(null)
    setAviso(null)
    setMostrarSenha(false)
    setModo(novoModo)
    setEtapa('auth')
  }

  function voltarSplash() {
    setErro(null)
    setAviso(null)
    setMostrarSenha(false)
    setEtapa('splash')
  }

  function alternarModo() {
    setErro(null)
    setAviso(null)
    setMostrarSenha(false)
    setModo((atual) => (atual === 'entrar' ? 'criar' : 'entrar'))
  }

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault()
    setErro(null)
    setAviso(null)
    setEnviando(true)
    try {
      if (modo === 'criar') {
        const { error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { data: { nome } },
        })
        if (error) throw error
        setAviso('Conta criada. Confirme o e-mail e depois entre.')
        setMostrarSenha(false)
        setModo('entrar')
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: senha,
        })
        if (error) throw error
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Não foi possível concluir.'
      if (/failed to fetch|networkerror|fetch/i.test(msg)) {
        setErro(
          'Não foi possível conectar ao servidor do Supabase. Verifique se VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY em frontend/.env.local apontam para um projeto Supabase ativo.',
        )
      } else {
        setErro(msg)
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="auth-flow-viewport">
      <div className={`auth-flow-track${etapa === 'auth' ? ' is-auth' : ''}`}>
        <section
          ref={splashRef}
          className="splash-container"
          aria-hidden={etapa !== 'splash'}
        >
          <div aria-hidden="true" />

          <div className="splash-center">
            <h1 className="splash-title">Style Up</h1>
            <p className="splash-subtitle">SEU ESTILO, DO SEU JEITO</p>
          </div>

          <div className="splash-footer">
            <button
              type="button"
              className="btn-splash-glass"
              onClick={() => abrirAuth('criar')}
            >
              COMEÇAR
            </button>

            <button
              type="button"
              className="btn-splash-link"
              onClick={() => abrirAuth('entrar')}
            >
              Já tenho uma conta
            </button>
          </div>
        </section>

        <section
          ref={authRef}
          className="auth-screen"
          aria-hidden={etapa !== 'auth'}
        >
          <div className="auth-hero">
            <img
              src="/images/login.png"
              alt=""
              aria-hidden="true"
              className="auth-hero-img"
            />
            <div className="auth-hero-scrim" aria-hidden="true" />

            <button
              type="button"
              className="auth-back-btn"
              onClick={voltarSplash}
              aria-label="Voltar para a tela inicial"
            >
              <IconChevronLeft size={20} />
            </button>

            <div className="auth-brand">
              <h1 className="auth-brand-title">Style Up</h1>
              <p className="auth-brand-subtitle">SEU ESTILO, DO SEU JEITO</p>
            </div>
          </div>

          <div className="auth-sheet">
            <form key={modo} className="auth-form" onSubmit={enviar}>
              {modo === 'criar' && (
                <div>
                  <label className="sr-only" htmlFor="nome">
                    Nome
                  </label>
                  <div className="auth-input-group">
                    <IconUser size={20} className="auth-input-icon" />
                    <input
                      id="nome"
                      type="text"
                      placeholder="Nome"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      autoComplete="name"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="sr-only" htmlFor="email">
                  E-mail
                </label>
                <div className="auth-input-group">
                  <IconMail size={20} className="auth-input-icon" />
                  <input
                    id="email"
                    type="email"
                    placeholder="E-mail"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="sr-only" htmlFor="senha">
                  Senha
                </label>
                <div className="auth-input-group">
                  <IconLock size={20} className="auth-input-icon" />
                  <input
                    id="senha"
                    type={mostrarSenha ? 'text' : 'password'}
                    placeholder={modo === 'criar' ? 'Senha (mín. 8 caracteres)' : 'Senha'}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    autoComplete={modo === 'criar' ? 'new-password' : 'current-password'}
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setMostrarSenha((v) => !v)}
                    aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    aria-pressed={mostrarSenha}
                  >
                    {mostrarSenha ? <IconEye size={20} /> : <IconEyeOff size={20} />}
                  </button>
                </div>
              </div>

              {erro && (
                <div className="erro auth-feedback" role="alert">
                  {erro}
                </div>
              )}
              {aviso && (
                <p className="aviso auth-feedback" role="status">
                  {aviso}
                </p>
              )}

              <button className="auth-submit-btn" type="submit" disabled={enviando}>
                {enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}
              </button>
            </form>

            <div className="auth-switch">
              {modo === 'entrar' ? (
                <>
                  Não tem conta?{' '}
                  <button type="button" onClick={alternarModo}>
                    Cadastre-se.
                  </button>
                </>
              ) : (
                <>
                  Já tem conta?{' '}
                  <button type="button" onClick={alternarModo}>
                    Entrar.
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

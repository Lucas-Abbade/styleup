import { useState } from 'react'

import { IconChevronLeft } from '../components/Icons'
import { supabase } from '../lib/supabase'

/**
 * Operações 6.1.1.1 e 6.1.1.2 do Documento de Visão.
 * Inclui a Splash Screen editorial (01 - Splash Screen) e a folha de autenticação.
 */
export default function Login() {
  const [etapa, setEtapa] = useState<'splash' | 'auth'>('splash')
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function abrirAuth(novoModo: 'entrar' | 'criar') {
    setErro(null)
    setAviso(null)
    setModo(novoModo)
    setEtapa('auth')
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

  if (etapa === 'splash') {
    return (
      <main className="splash-container">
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
      </main>
    )
  }

  return (
    <main className="auth-screen">
      <div className="auth-top-bar">
        <button
          type="button"
          className="btn-icon-ghost"
          onClick={() => setEtapa('splash')}
          aria-label="Voltar para a tela inicial"
        >
          <IconChevronLeft size={20} />
        </button>
        <span className="auth-brand-pill">Style Up</span>
        <div style={{ width: 40 }} aria-hidden="true" />
      </div>

      <h1>{modo === 'criar' ? 'Criar sua conta' : 'Bem-vindo de volta'}</h1>
      <p className="legenda">
        {modo === 'criar'
          ? 'Fotografe suas peças uma vez e receba combinações pensadas para cada ocasião.'
          : 'Entre com sua conta para acessar seu guarda-roupa e o gerador de looks.'}
      </p>

      <form className="auth-card" onSubmit={enviar}>
        {modo === 'criar' && (
          <>
            <label htmlFor="nome">Nome</label>
            <input
              id="nome"
              placeholder="Como devemos te chamar?"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              autoComplete="name"
              required
            />
          </>
        )}

        <label htmlFor="email">E-mail</label>
        <input
          id="email"
          type="email"
          placeholder="seu@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />

        <label htmlFor="senha">Senha</label>
        <input
          id="senha"
          type="password"
          placeholder="Mínimo de 8 caracteres"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          autoComplete={modo === 'criar' ? 'new-password' : 'current-password'}
          minLength={8}
          required
        />

        {erro && <div className="erro">{erro}</div>}
        {aviso && <p className="aviso">{aviso}</p>}

        <button
          className="primario"
          type="submit"
          disabled={enviando}
          style={{ marginTop: 20 }}
        >
          {enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}
        </button>
      </form>

      <div className="auth-switch">
        <button
          type="button"
          onClick={() => {
            setErro(null)
            setAviso(null)
            setModo(modo === 'entrar' ? 'criar' : 'entrar')
          }}
        >
          {modo === 'entrar' ? 'Não tenho conta — Começar agora' : 'Já tenho uma conta — Entrar'}
        </button>
      </div>
    </main>
  )
}

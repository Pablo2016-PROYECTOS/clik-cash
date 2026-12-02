import { useState } from 'react'
import { supabase } from '../lib/supabase'

type Mode = 'login' | 'register' | 'forgot'

export default function Auth() {
  const [mode, setMode]         = useState<Mode>('login')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [sent, setSent]         = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    if (mode === 'register') {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) setError(error.message)
      else setSent(true)
    } else if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) setError(error.message)
      else setSent(true)
    }
    setLoading(false)
  }

  async function handleGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setError(error.message)
  }

  function changeMode(m: Mode) {
    setMode(m)
    setError(null)
  }

  /* ── Pantalla "revisa tu email" ── */
  if (sent) {
    return (
      <div className="min-h-dvh bg-paper flex items-center justify-center px-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-salvia flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">✉️</span>
          </div>
          <h2 className="font-archivo font-semibold text-ink text-xl mb-2">Revisa tu email</h2>
          <p className="text-muted text-sm">
            {mode === 'forgot'
              ? <>Enviamos un enlace a <strong>{email}</strong> para restablecer tu contraseña.</>
              : <>Enviamos un enlace de confirmación a <strong>{email}</strong>.</>
            }
          </p>
          <button
            onClick={() => { setSent(false); changeMode('login') }}
            className="mt-6 text-sm text-deep font-medium"
          >
            ← Volver
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-paper flex flex-col items-center justify-center px-6">
      {/* Logo */}
      <div className="mb-8 text-center">
        <div className="w-16 h-16 rounded-2xl bg-ink flex items-center justify-center mx-auto mb-3">
          <span className="font-archivo font-bold text-salvia text-2xl">CC</span>
        </div>
        <h1 className="font-archivo font-bold text-ink text-2xl">ClikCash</h1>
        <p className="text-muted text-sm mt-1">Un clic. Tu ganancia.</p>
      </div>

      {/* Tabs / back link */}
      {mode !== 'forgot' ? (
        <div className="flex bg-white border border-line rounded-xl p-1 mb-6 w-full max-w-sm">
          {(['login', 'register'] as const).map(m => (
            <button
              key={m}
              onClick={() => changeMode(m)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium font-archivo transition-colors no-select ${
                mode === m ? 'bg-ink text-white' : 'text-muted'
              }`}
            >
              {m === 'login' ? 'Entrar' : 'Crear cuenta'}
            </button>
          ))}
        </div>
      ) : (
        <div className="w-full max-w-sm mb-5">
          <button
            onClick={() => changeMode('login')}
            className="text-sm text-deep font-medium"
          >
            ← Volver al inicio de sesión
          </button>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-3">
        {mode === 'forgot' && (
          <p className="text-sm font-semibold text-ink">Restablecer contraseña</p>
        )}

        <div>
          <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="tu@email.com"
            className="w-full bg-white border border-line rounded-xl px-4 py-3 text-sm text-ink placeholder-muted outline-none focus:border-deep/50 shadow-card"
          />
        </div>

        {mode !== 'forgot' && (
          <div>
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">Contraseña</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full bg-white border border-line rounded-xl px-4 py-3 text-sm text-ink placeholder-muted outline-none focus:border-deep/50 shadow-card"
            />
          </div>
        )}

        {error && <p className="bg-err text-errDeep text-sm rounded-xl px-4 py-3">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-ink text-white font-archivo font-semibold py-3.5 rounded-xl disabled:opacity-60 mt-2 no-select"
        >
          {loading
            ? 'Cargando...'
            : mode === 'login'
            ? 'Entrar'
            : mode === 'register'
            ? 'Crear cuenta'
            : 'Enviar enlace'}
        </button>

        {mode === 'login' && (
          <button
            type="button"
            onClick={() => changeMode('forgot')}
            className="w-full text-center text-xs text-muted mt-1"
          >
            ¿Olvidaste tu contraseña?
          </button>
        )}
      </form>

      {/* Google OAuth */}
      {mode !== 'forgot' && (
        <div className="w-full max-w-sm mt-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px bg-line" />
            <span className="text-xs text-muted">o</span>
            <div className="flex-1 h-px bg-line" />
          </div>
          <button
            type="button"
            onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-3 bg-white border border-line rounded-xl py-3 text-sm font-medium text-ink shadow-card no-select"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 flex-shrink-0" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continuar con Google
          </button>
        </div>
      )}
    </div>
  )
}

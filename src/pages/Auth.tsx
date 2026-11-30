import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '../lib/supabase'

export default function Auth() {
  const { t } = useTranslation()
  const [mode, setMode]       = useState<'login' | 'register'>('login')
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [sent, setSent]       = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    if (mode === 'register') {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) setError(error.message)
      else setSent(true)
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
    }
    setLoading(false)
  }

  if (sent) {
    return (
      <div className="min-h-dvh bg-paper flex items-center justify-center px-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-salvia flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">✉️</span>
          </div>
          <h2 className="font-archivo font-semibold text-ink text-xl mb-2">Revisa tu email</h2>
          <p className="text-muted text-sm">Te hemos enviado un enlace de confirmación a <strong>{email}</strong></p>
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

      {/* Tabs */}
      <div className="flex bg-white border border-line rounded-xl p-1 mb-6 w-full max-w-sm">
        <button
          onClick={() => setMode('login')}
          className={`flex-1 py-2 rounded-lg text-sm font-medium font-archivo transition-colors ${
            mode === 'login' ? 'bg-ink text-white' : 'text-muted'
          }`}
        >
          Entrar
        </button>
        <button
          onClick={() => setMode('register')}
          className={`flex-1 py-2 rounded-lg text-sm font-medium font-archivo transition-colors ${
            mode === 'register' ? 'bg-ink text-white' : 'text-muted'
          }`}
        >
          Crear cuenta
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-3">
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

        {error && (
          <p className="bg-err text-errDeep text-sm rounded-xl px-4 py-3">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-ink text-white font-archivo font-semibold py-3.5 rounded-xl disabled:opacity-60 mt-2"
        >
          {loading ? 'Cargando...' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
        </button>
      </form>
    </div>
  )
}

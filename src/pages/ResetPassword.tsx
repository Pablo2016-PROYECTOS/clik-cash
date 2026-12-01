import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [done, setDone]         = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setLoading(true)
    setError(null)
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      setDone(true)
      setTimeout(() => navigate('/'), 2000)
    }
  }

  if (done) {
    return (
      <div className="min-h-dvh bg-paper flex items-center justify-center px-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-salvia flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">✅</span>
          </div>
          <h2 className="font-archivo font-semibold text-ink text-xl mb-2">Contraseña actualizada</h2>
          <p className="text-muted text-sm">Entrando a la app...</p>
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
      </div>

      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-3">
        <h2 className="font-archivo font-semibold text-ink text-lg text-center mb-2">Nueva contraseña</h2>

        <div>
          <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
            Nueva contraseña
          </label>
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

        <div>
          <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
            Confirmar contraseña
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            placeholder="Repite la contraseña"
            className="w-full bg-white border border-line rounded-xl px-4 py-3 text-sm text-ink placeholder-muted outline-none focus:border-deep/50 shadow-card"
          />
        </div>

        {error && <p className="bg-err text-errDeep text-sm rounded-xl px-4 py-3">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-ink text-white font-archivo font-semibold py-3.5 rounded-xl disabled:opacity-60 mt-2 no-select"
        >
          {loading ? 'Guardando...' : 'Guardar contraseña'}
        </button>
      </form>
    </div>
  )
}

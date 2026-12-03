import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'
import { useStore } from '../store/useStore'
import { PLATFORMS } from '../lib/platforms'
import { supabase } from '../lib/supabase'
import type { Currency } from '../types'

export default function Perfil() {
  const { t } = useTranslation()
  const { user, profile, items, updateProfile, removeItem, loadAll } = useStore()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [confirmClear, setConfirmClear] = useState(false)

  // Volver desde Stripe con pago completado
  const upgraded = searchParams.get('upgraded') === '1'
  useEffect(() => {
    if (upgraded) {
      // Recargar perfil desde Supabase para ver el plan actualizado por el webhook
      setTimeout(() => {
        loadAll()
        setSearchParams({}, { replace: true })
      }, 1500)
    }
  }, [upgraded]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleLanguage(lang: 'es' | 'en') {
    i18n.changeLanguage(lang)
    localStorage.setItem('clikcash_lang', lang)
    updateProfile({ language: lang })
  }

  async function handleClear() {
    await Promise.all(items.map(it => removeItem(it.id)))
    setConfirmClear(false)
  }

  function handleExport() {
    const data = { items, profile, exportedAt: new Date().toISOString() }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `clikcash-export-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  function handleExportCSV() {
    const headers = ['Nombre', 'Categoría', 'Plataforma', 'Estado', 'Precio compra', 'Precio venta est.', 'Precio venta real', 'Envío est.', 'Envío real', 'Notas', 'Añadido', 'Vendido el']
    const rows = items.map(it => [
      `"${it.name.replace(/"/g, '""')}"`,
      it.category,
      it.platform,
      it.status,
      it.buyPrice,
      it.sellPriceEst,
      it.sellPriceReal ?? '',
      it.shippingEst,
      it.shippingReal ?? '',
      `"${(it.notes ?? '').replace(/"/g, '""')}"`,
      new Date(it.createdAt).toLocaleDateString('es-ES'),
      it.soldAt ? new Date(it.soldAt).toLocaleDateString('es-ES') : '',
    ])
    const csv = [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `clikcash-export-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  async function handleLogout() {
    await supabase.auth.signOut()
  }

  const planLabels: Record<string, string> = {
    free:     `${t('planes.free')} — ${t('planes.freeDesc')}`,
    pro:      `${t('planes.pro')} — ${t('planes.proDesc')}`,
    business: `${t('planes.business')} — ${t('planes.businessDesc')}`,
  }

  return (
    <div className="p-4 pt-6 pb-6 flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-bold text-ink">{t('perfil.titulo')}</h1>
        {user?.email && (
          <p className="text-xs text-muted mt-0.5">{user.email}</p>
        )}
      </div>

      {/* Banner de pago completado */}
      {upgraded && (
        <div className="bg-salvia border border-salviaMedia rounded-xl px-4 py-3 text-sm text-deep font-medium">
          ✅ Pago recibido. Tu plan se actualizará en unos segundos.
        </div>
      )}

      {/* Idioma */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-3">{t('perfil.idioma')}</p>
        <div className="flex gap-2">
          {(['es', 'en'] as const).map(lang => (
            <button
              key={lang}
              onClick={() => handleLanguage(lang)}
              className={`flex-1 py-3 rounded-xl text-sm font-medium border transition-colors no-select ${
                profile.language === lang
                  ? 'bg-ink text-white border-ink'
                  : 'bg-white text-ink border-line shadow-card'
              }`}
            >
              {lang === 'es' ? '🇪🇸 Español' : '🇬🇧 English'}
            </button>
          ))}
        </div>
      </section>

      {/* Moneda */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-3">{t('perfil.moneda')}</p>
        <div className="flex gap-2">
          {(['EUR', 'USD', 'GBP'] as Currency[]).map(c => (
            <button
              key={c}
              onClick={() => updateProfile({ currency: c })}
              className={`flex-1 py-3 rounded-xl text-sm font-medium border transition-colors no-select ${
                profile.currency === c
                  ? 'bg-ink text-white border-ink'
                  : 'bg-white text-ink border-line shadow-card'
              }`}
            >
              {c === 'EUR' ? '€ EUR' : c === 'USD' ? '$ USD' : '£ GBP'}
            </button>
          ))}
        </div>
      </section>

      {/* Plan */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-3">{t('perfil.plan')}</p>
        <div className="bg-white border border-line rounded-xl p-4 shadow-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink capitalize">{t(`planes.${profile.plan}`)}</p>
              <p className="text-xs text-muted mt-0.5">{planLabels[profile.plan]}</p>
            </div>
            <span className="text-xs bg-salvia text-deep border border-salviaMedia px-2.5 py-1 rounded-full font-medium">
              {t('planes.actual')}
            </span>
          </div>
          {profile.plan === 'free' && (
            <>
              <div className={`mt-3 flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium ${
                profile.aiCredits <= 4
                  ? 'bg-warn/20 border border-warn text-ink'
                  : 'bg-salvia/40 border border-salviaMedia text-deep'
              }`}>
                <span>Créditos de IA disponibles</span>
                <span className="font-bold text-sm">{profile.aiCredits}</span>
              </div>
              <p className="text-xs text-muted mt-1 px-0.5">
                Cada análisis usa 1 crédito. Paga el success fee de una venta para ganar +15.
              </p>
              <button
                onClick={() => navigate('/planes')}
                className="w-full mt-3 bg-ink text-white font-semibold py-3 rounded-xl text-sm no-select"
              >
                {t('planes.mejorar')} →
              </button>
            </>
          )}
        </div>
      </section>

      {/* Comisiones */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-1">{t('perfil.comisiones')}</p>
        <p className="text-xs text-muted mb-3">{t('perfil.comisionesDesc')}</p>
        <div className="bg-white border border-line rounded-xl divide-y divide-line shadow-card">
          {PLATFORMS.map(p => (
            <div key={p.id} className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: p.color }} />
                <span className="text-sm text-ink">{p.nameEs}</span>
              </div>
              <span className="text-sm text-muted font-medium">
                {p.commissionRate}%{p.fixedFee > 0 ? ` + €${p.fixedFee.toFixed(2)}` : ''}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Acciones */}
      <section className="flex flex-col gap-2">
        <button
          onClick={handleExport}
          className="w-full bg-white border border-line text-ink font-medium py-3 rounded-xl text-sm shadow-card no-select"
        >
          📤 {t('perfil.exportar')} (JSON)
        </button>
        {profile.plan !== 'free' && (
          <button
            onClick={handleExportCSV}
            className="w-full bg-white border border-line text-ink font-medium py-3 rounded-xl text-sm shadow-card no-select"
          >
            📊 Exportar CSV
          </button>
        )}
        <button
          onClick={() => setConfirmClear(true)}
          className="w-full bg-white border border-err/60 text-errDeep font-medium py-3 rounded-xl text-sm no-select"
        >
          🗑 {t('perfil.borrar')}
        </button>
      </section>

      <button
        onClick={handleLogout}
        className="w-full bg-white border border-line text-muted font-medium py-3 rounded-xl text-sm shadow-card no-select"
      >
        Cerrar sesión
      </button>

      <p className="text-xs text-muted text-center">ClikCash v0.1.0</p>

      {/* Modal confirmar borrado */}
      {confirmClear && (
        <div
          className="fixed inset-0 bg-ink/50 flex items-center justify-center z-50 p-4"
          onClick={() => setConfirmClear(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 w-full max-w-sm border border-line shadow-modal"
            onClick={e => e.stopPropagation()}
          >
            <p className="text-ink font-medium mb-4">{t('perfil.borrarConfirm')}</p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmClear(false)}
                className="flex-1 bg-paper text-ink py-2.5 rounded-xl text-sm no-select border border-line"
              >
                {t('item.cancelar')}
              </button>
              <button
                onClick={handleClear}
                className="flex-1 bg-errDeep text-white font-semibold py-2.5 rounded-xl text-sm no-select"
              >
                {t('item.confirmar')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

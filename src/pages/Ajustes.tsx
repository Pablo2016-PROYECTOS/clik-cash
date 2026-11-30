import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'
import { useStore } from '../store/useStore'
import { PLATFORMS } from '../lib/platforms'
import { exportJSON, clearAll } from '../lib/storage'
import type { Currency } from '../types'

export default function Ajustes() {
  const { t } = useTranslation()
  const { profile, updateProfile, loadAll } = useStore()
  const [confirmClear, setConfirmClear] = useState(false)

  function handleLanguage(lang: 'es' | 'en') {
    i18n.changeLanguage(lang)
    localStorage.setItem('clikcash_lang', lang)
    updateProfile({ language: lang })
  }

  function handleClear() {
    clearAll()
    loadAll()
    setConfirmClear(false)
  }

  const planLabels: Record<string, string> = {
    free: `${t('plans.free')} — ${t('plans.freeDesc')}`,
    pro: `${t('plans.pro')} — ${t('plans.proDesc')}`,
    business: `${t('plans.business')} — ${t('plans.businessDesc')}`,
  }

  return (
    <div className="p-4 pt-6 pb-24 flex flex-col gap-6">
      <h1 className="text-lg font-bold text-white">{t('settings.title')}</h1>

      {/* Idioma */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-carbon-400 mb-3">{t('settings.language')}</p>
        <div className="flex gap-2">
          {(['es', 'en'] as const).map(lang => (
            <button
              key={lang}
              onClick={() => handleLanguage(lang)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-colors no-select ${
                profile.language === lang
                  ? 'bg-gold-500 text-carbon-900 border-gold-500'
                  : 'bg-carbon-800 text-white border-carbon-600 hover:border-carbon-400'
              }`}
            >
              {lang === 'es' ? '🇪🇸 Español' : '🇬🇧 English'}
            </button>
          ))}
        </div>
      </section>

      {/* Moneda */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-carbon-400 mb-3">{t('settings.currency')}</p>
        <div className="flex gap-2">
          {(['EUR', 'USD', 'GBP'] as Currency[]).map(c => (
            <button
              key={c}
              onClick={() => updateProfile({ currency: c })}
              className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-colors no-select ${
                profile.currency === c
                  ? 'bg-gold-500 text-carbon-900 border-gold-500'
                  : 'bg-carbon-800 text-white border-carbon-600 hover:border-carbon-400'
              }`}
            >
              {c === 'EUR' ? '€ EUR' : c === 'USD' ? '$ USD' : '£ GBP'}
            </button>
          ))}
        </div>
      </section>

      {/* Plan */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-carbon-400 mb-3">{t('settings.plan')}</p>
        <div className="bg-carbon-800 border border-carbon-600 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-white capitalize">{t(`plans.${profile.plan}`)}</p>
              <p className="text-xs text-carbon-400 mt-0.5">{planLabels[profile.plan]}</p>
            </div>
            <span className="text-xs bg-gold-500/20 text-gold-500 border border-gold-500/40 px-2 py-1 rounded-full">{t('plans.current')}</span>
          </div>
          {profile.plan === 'free' && (
            <button className="w-full mt-3 bg-gold-500 text-carbon-900 font-semibold py-2.5 rounded-xl text-sm hover:bg-gold-400 transition-colors no-select">
              {t('plans.upgrade')} → Pro
            </button>
          )}
        </div>
      </section>

      {/* Comisiones */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-carbon-400 mb-1">{t('settings.platformFees')}</p>
        <p className="text-xs text-carbon-400 mb-3">{t('settings.platformFeesDesc')}</p>
        <div className="bg-carbon-800 border border-carbon-600 rounded-xl divide-y divide-carbon-600">
          {PLATFORMS.map(p => (
            <div key={p.id} className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
                <span className="text-sm text-white">{p.nameEs}</span>
              </div>
              <span className="text-sm text-carbon-300">
                {p.commissionRate}%{p.fixedFee > 0 ? ` + €${p.fixedFee.toFixed(2)}` : ''}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Exportar */}
      <section className="flex flex-col gap-2">
        <button
          onClick={() => exportJSON()}
          className="w-full bg-carbon-800 border border-carbon-600 text-white font-medium py-3 rounded-xl text-sm hover:border-carbon-400 transition-colors no-select"
        >
          📤 {t('settings.exportData')}
        </button>
        <button
          onClick={() => setConfirmClear(true)}
          className="w-full bg-carbon-800 border border-loss/40 text-loss font-medium py-3 rounded-xl text-sm hover:border-loss transition-colors no-select"
        >
          🗑 {t('settings.clearData')}
        </button>
      </section>

      <p className="text-xs text-carbon-500 text-center">ClikCash v0.1.0</p>

      {/* Modal confirmar borrado */}
      {confirmClear && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setConfirmClear(false)}>
          <div className="bg-carbon-800 rounded-2xl p-6 w-full max-w-sm border border-carbon-600" onClick={e => e.stopPropagation()}>
            <p className="text-white font-medium mb-4">{t('settings.clearDataConfirm')}</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmClear(false)} className="flex-1 bg-carbon-700 text-white py-2.5 rounded-xl text-sm no-select">
                {t('item.cancel')}
              </button>
              <button onClick={handleClear} className="flex-1 bg-loss text-white font-semibold py-2.5 rounded-xl text-sm no-select">
                {t('item.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

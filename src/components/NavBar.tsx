import { NavLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'

export default function NavBar() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { profile } = useStore()
  const isBusiness = profile?.plan === 'business'

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-50">
      <div className="bg-ink border-t border-white/10 pb-safe">
        <div className="flex items-end justify-around px-2 pt-2 pb-1">
          <TabItem to="/" label={t('nav.inicio')} end><HomeIcon /></TabItem>
          <TabItem to="/articulos" label={t('nav.articulos')}><GridIcon /></TabItem>

          {/* Botón central Escanear */}
          <button
            onClick={() => navigate('/escanear')}
            className="relative -top-4 flex flex-col items-center gap-1 no-select"
            aria-label={t('nav.escanear')}
          >
            <span className="w-14 h-14 rounded-full bg-salvia flex items-center justify-center shadow-modal">
              <ScanIcon />
            </span>
            <span className="text-[10px] font-medium text-white/60">{t('nav.escanear')}</span>
          </button>

          {/* Business: muestra Radar. Resto: muestra Panel */}
          {isBusiness
            ? <TabItem to="/radar" label="Radar"><RadarIcon /></TabItem>
            : <TabItem to="/panel" label={t('nav.panel')}><ChartIcon /></TabItem>
          }
          <TabItem to="/perfil" label={t('nav.perfil')}><PersonIcon /></TabItem>
        </div>
      </div>
    </nav>
  )
}

function TabItem({ to, label, end, children }: { to: string; label: string; end?: boolean; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-col items-center gap-1 px-3 py-1 no-select transition-opacity ${
          isActive ? 'opacity-100' : 'opacity-40'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className={`w-6 h-6 ${isActive ? 'text-salvia' : 'text-white'}`}>{children}</span>
          <span className={`text-[10px] font-medium ${isActive ? 'text-salvia' : 'text-white/60'}`}>{label}</span>
        </>
      )}
    </NavLink>
  )
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  )
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
      <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
    </svg>
  )
}

function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7 text-ink">
      <path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <line x1="3" y1="12" x2="21" y2="12" />
    </svg>
  )
}

function RadarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
      <circle cx="12" cy="12" r="2" />
      <path d="M12 2a10 10 0 1 0 10 10" />
      <path d="M12 6a6 6 0 1 0 6 6" />
      <path d="M12 10a2 2 0 1 0 2 2" />
      <line x1="12" y1="12" x2="22" y2="2" />
    </svg>
  )
}

function ChartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
      <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  )
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}

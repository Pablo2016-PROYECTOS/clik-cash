import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { useStore } from './store/useStore'
import NavBar from './components/NavBar'
import ToastContainer from './components/Toast'
import Auth from './pages/Auth'
import Inicio from './pages/Inicio'
import Articulos from './pages/Articulos'
import Escanear from './pages/Escanear'
import Panel from './pages/Panel'
import Perfil from './pages/Perfil'
import Planes from './pages/Planes'
import ResetPassword from './pages/ResetPassword'
import DetalleItem from './pages/DetalleItem'
import Radar from './pages/Radar'

function AppShell() {
  const { user, authReady, setUser, setReady, loadAll } = useStore()
  const location = useLocation()
  const navigate  = useNavigate()

  useEffect(() => {
    // Estado inicial de sesión
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setReady(true)
    })

    // Escucha cambios de sesión (login / logout / token refresh / password recovery)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      // Redirigir a la pantalla de nueva contraseña cuando llega el enlace de recuperación
      if (event === 'PASSWORD_RECOVERY') {
        navigate('/reset-password', { replace: true })
      }
    })

    return () => subscription.unsubscribe()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Cargar datos cada vez que el usuario cambia
  useEffect(() => {
    if (user) loadAll()
  }, [user]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-paper flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-salvia border-t-deep rounded-full animate-spin" />
      </div>
    )
  }

  // /reset-password es accesible sin sesión (el token Supabase viene en el hash de la URL)
  if (!user && location.pathname !== '/reset-password') return <Auth />

  return (
    <div className="flex flex-col min-h-dvh bg-paper">
      <main className="flex-1 overflow-y-auto pb-24">
        <Routes>
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/"           element={<Inicio />} />
          <Route path="/articulos"  element={<Articulos />} />
          <Route path="/escanear"   element={<Escanear />} />
          <Route path="/panel"      element={<Panel />} />
          <Route path="/perfil"     element={<Perfil />} />
          <Route path="/planes"     element={<Planes />} />
          <Route path="/item/:id"   element={<DetalleItem />} />
          <Route path="/radar"      element={<Radar />} />
          {/* Redirecciones de rutas legacy */}
          <Route path="/inventario" element={<Navigate to="/articulos" replace />} />
          <Route path="/ajustes"    element={<Navigate to="/perfil"    replace />} />
          <Route path="/anadir"     element={<Navigate to="/escanear"  replace />} />
          <Route path="*"           element={<Navigate to="/"          replace />} />
        </Routes>
      </main>
      {user && <NavBar />}
      <ToastContainer />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}

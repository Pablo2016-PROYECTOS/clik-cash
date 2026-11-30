import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import NavBar from './components/NavBar'
import Inicio from './pages/Inicio'
import Articulos from './pages/Articulos'
import Escanear from './pages/Escanear'
import Panel from './pages/Panel'
import Perfil from './pages/Perfil'
import DetalleItem from './pages/DetalleItem'

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex flex-col min-h-dvh bg-paper">
        <main className="flex-1 overflow-y-auto pb-24">
          <Routes>
            <Route path="/"           element={<Inicio />} />
            <Route path="/articulos"  element={<Articulos />} />
            <Route path="/escanear"   element={<Escanear />} />
            <Route path="/panel"      element={<Panel />} />
            <Route path="/perfil"     element={<Perfil />} />
            <Route path="/item/:id"   element={<DetalleItem />} />
            {/* Redirecciones de rutas viejas */}
            <Route path="/inventario" element={<Navigate to="/articulos" replace />} />
            <Route path="/ajustes"    element={<Navigate to="/perfil" replace />} />
            <Route path="/anadir"     element={<Navigate to="/escanear" replace />} />
          </Routes>
        </main>
        <NavBar />
      </div>
    </BrowserRouter>
  )
}

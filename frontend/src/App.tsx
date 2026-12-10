import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import Home from './pages/Home'
import ProfileWizard from './pages/ProfileWizard'
import Recommendations from './pages/Recommendations'
import Twin from './pages/Twin'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="profil" element={<Navigate to="/profil/cheveux" replace />} />
          <Route path="profil/:step" element={<ProfileWizard />} />
          <Route path="jumeau" element={<Twin />} />
          <Route path="soins" element={<Recommendations />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

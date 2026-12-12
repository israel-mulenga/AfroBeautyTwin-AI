import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import SalonLayout from './components/SalonLayout'
import Site from './components/Site'
import Article from './pages/Article'
import Articles from './pages/Articles'
import Dashboard from './pages/Dashboard'
import Feedback from './pages/Feedback'
import Help from './pages/Help'
import Home from './pages/Home'
import HowItWorks from './pages/HowItWorks'
import Login from './pages/Login'
import ProfileWizard from './pages/ProfileWizard'
import Purchases from './pages/Purchases'
import SalonFeedback from './pages/SalonFeedback'
import SalonLogin from './pages/SalonLogin'
import SalonOrders from './pages/SalonOrders'
import Recommendations from './pages/Recommendations'
import ThreeTwins from './pages/ThreeTwins'
import Twin from './pages/Twin'
import Welcome from './pages/Welcome'
import WhatIf from './pages/WhatIf'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Site />}>
          <Route index element={<Home />} />
          <Route path="comment-ca-marche" element={<HowItWorks />} />
          <Route path="les-trois-jumeaux" element={<ThreeTwins />} />
          <Route path="inscription" element={<Welcome />} />
          <Route path="connexion" element={<Login />} />
          <Route path="et-si" element={<WhatIf />} />
          <Route path="aide" element={<Help />} />
          <Route element={<Layout />}>
            <Route path="profil" element={<Navigate to="/profil/cheveux" replace />} />
            <Route path="profil/:step" element={<ProfileWizard />} />
            <Route path="jumeau" element={<Twin />} />
            <Route path="soins" element={<Recommendations />} />
            <Route path="achats" element={<Purchases />} />
            <Route path="achats/:productId" element={<Feedback />} />
          </Route>
          <Route path="salon/connexion" element={<SalonLogin />} />
          <Route path="salon" element={<SalonLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="commandes" element={<SalonOrders />} />
            <Route path="avis" element={<SalonFeedback />} />
            <Route path="articles" element={<Articles />} />
            <Route path="articles/nouveau" element={<Article />} />
            <Route path="articles/:productId" element={<Article />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import Private from './components/Private'
import SalonLayout from './components/SalonLayout'
import Site from './components/Site'
import Article from './pages/Article'
import Articles from './pages/Articles'
import Dashboard from './pages/Dashboard'
import Feedback from './pages/Feedback'
import Home from './pages/Home'
import HowItWorks from './pages/HowItWorks'
import ProfileWizard from './pages/ProfileWizard'
import Purchases from './pages/Purchases'
import Recommendations from './pages/Recommendations'
import SignIn from './pages/SignIn'
import ThreeTwins from './pages/ThreeTwins'
import Twin from './pages/Twin'

export default function App() {
  return (
    // Sans transition : à la déconnexion, l'adresse change avant que la page ne se referme
    <BrowserRouter useTransitions={false}>
      <Routes>
        <Route element={<Site />}>
          <Route index element={<Home />} />
          <Route path="comment-ca-marche" element={<HowItWorks />} />
          <Route path="les-trois-jumeaux" element={<ThreeTwins />} />
          <Route path="inscription" element={<SignIn mode="inscription" />} />
          <Route path="connexion" element={<SignIn mode="connexion" />} />
          <Route path="salon/connexion" element={<SignIn mode="salon" />} />
          <Route element={<Private role="client" />}>
            <Route element={<Layout />}>
              <Route path="profil" element={<Navigate to="/profil/cheveux" replace />} />
              <Route path="profil/:step" element={<ProfileWizard />} />
              <Route path="jumeau" element={<Twin />} />
              <Route path="soins" element={<Recommendations />} />
              <Route path="achats" element={<Purchases />} />
              <Route path="achats/:productId" element={<Feedback />} />
            </Route>
          </Route>
          <Route path="salon" element={<Private role="salon" />}>
            <Route element={<SalonLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="articles" element={<Articles />} />
              <Route path="articles/nouveau" element={<Article />} />
              <Route path="articles/:productId" element={<Article />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

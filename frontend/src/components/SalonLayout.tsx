import { Outlet } from 'react-router'
import { fetchSalon } from '../lib/api'
import Loader from './Loader'
import SalonPanel from './SalonPanel'
import Split from './Split'

/** Pages du salon : son travail à gauche, son jumeau commercial à droite, relu à chaque commande. */
export default function SalonLayout() {
  return (
    <Loader load={fetchSalon} waiting="Le salon ouvre…" failure="Le salon n’a pas pu être chargé.">
      {(view) => (
        <Split label="Le jumeau du salon" panel={<SalonPanel view={view} />}>
          <Outlet context={view} />
        </Split>
      )}
    </Loader>
  )
}

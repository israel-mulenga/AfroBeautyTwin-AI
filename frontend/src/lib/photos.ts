import baume from '../assets/produits/baume-boite.webp'
import bocal from '../assets/produits/beurre-bocal.webp'
import bouteilles from '../assets/produits/bouteilles-blanches.webp'
import karite from '../assets/produits/creme-karite.webp'
import creme from '../assets/produits/creme-pot.webp'
import tubes from '../assets/produits/gel-tubes.webp'
import gel from '../assets/produits/gel-vert.webp'
import gommage from '../assets/produits/gommage-pot.webp'
import huiles from '../assets/produits/huiles-flacons.webp'
import lait from '../assets/produits/lait-pompe.webp'
import masque from '../assets/produits/masque-pot.webp'
import savons from '../assets/produits/savons.webp'
import serum from '../assets/produits/serum-flacon.webp'
import shampoing from '../assets/produits/shampoing-solide.webp'
import spray from '../assets/produits/spray-salon.webp'

// Photos libres de vrais produits sans marque. Certaines licences demandent de citer l'auteur : il
// s'affiche au survol. Sources dans le README.
export type Photo = { src: string; credit: string }

const KARITE: Photo = { src: karite, credit: 'Adoscam, CC BY-SA 4.0, retouchée' }
const LAIT: Photo = { src: lait, credit: 'rawpixel, CC0' }

/** Une photo par catégorie du catalogue, écrite comme dans l'API. */
export const PHOTOS: Record<string, Photo> = {
  'apres-shampoing': { src: bouteilles, credit: 'rawpixel, CC0' },
  baume: { src: baume, credit: 'rawpixel, CC0' },
  beurre: { src: bocal, credit: 'Dana Tentis, CC0' },
  coiffant: { src: tubes, credit: 'geehairimages, CC BY 2.0, retouchée' },
  'creme coiffante': { src: creme, credit: 'Relax Photos, CC BY 2.0, retouchée' },
  gel: { src: gel, credit: 'Darwin Bell, CC BY 2.0, retouchée' },
  gommage: { src: gommage, credit: 'rawpixel, CC0' },
  huile: { src: huiles, credit: 'rawpixel, CC0' },
  masque: { src: masque, credit: 'Shixart1985, CC BY 2.0, retouchée' },
  nettoyant: { src: savons, credit: 'rawpixel, CC0' },
  'pre-shampoing': { src: huiles, credit: 'rawpixel, CC0' },
  serum: { src: serum, credit: 'rawpixel, CC0' },
  shampoing: { src: shampoing, credit: 'Sangianense, CC BY-SA 4.0, retouchée' },
  'soin cheveux': KARITE,
  'soin peau': LAIT,
  'soin sans rincage': LAIT,
  spray: { src: spray, credit: 'aronbaker2, CC BY 2.0, retouchée' },
}

export const photoOf = (category: string): Photo => PHOTOS[category] ?? KARITE

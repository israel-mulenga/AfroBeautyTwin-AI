import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router'
import ArticlePanel from '../components/ArticlePanel'
import Board, { type BoardOption } from '../components/Board'
import Field from '../components/Field'
import ProductPhoto from '../components/ProductPhoto'
import Split from '../components/Split'
import StrandSample from '../components/StrandSample'
import { isMissingRoute, saveProduct, type SalonView } from '../lib/api'
import { CATEGORIES, EMPTY_DRAFT, POROSITIES, draftErrors, toDraft, toSheet, type Draft, type DraftErrors } from '../lib/article'
import type { Product } from '../lib/contract'
import { withAccents } from '../lib/french'
import { parseIngredients, termLabel } from '../lib/ingredients'
import { CURRENCY, GOAL_LABELS, type Goal } from '../lib/profile'
import { HAIR_DETAILS, HAIR_TYPES, type HairType } from '../lib/strands'
import type { SavedArticle } from './Articles'

const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((i) => i !== item) : [...list, item]

/** Les genres de soins, et ceux que l'API connaîtrait en plus. */
const categoryOptions = (products: Product[]): BoardOption<string>[] =>
  [...new Set([...CATEGORIES, ...products.map(({ category }) => category)])].map((category) => ({
    value: category,
    label: withAccents(category),
    drawing: <ProductPhoto category={category} className="w-full max-w-28 rounded-lg" />,
  }))

const hairOptions: BoardOption<HairType>[] = HAIR_TYPES.map((type) => ({
  value: type,
  label: type,
  detail: HAIR_DETAILS[type],
  drawing: <StrandSample type={type} className="h-20 w-auto" />,
}))

const evidenceOptions: BoardOption<string>[] = [
  ['inconnu', 'Je ne sais pas', 'Ce sera dit clairement.'],
  ['0', '0 sur 3', 'Aucune étude.'],
  ['1', '1 sur 3', 'Quelques indices.'],
  ['2', '2 sur 3', 'Des études sérieuses.'],
  ['3', '3 sur 3', 'Des études solides.'],
].map(([value, label, detail]) => ({ value, label, detail }))

/** Fiche d'un article, nouveau ou déjà en rayon. */
export default function Article() {
  const { productId } = useParams()
  const { products, canSaveProducts } = useOutletContext<SalonView>()
  const product = productId ? products.find(({ id }) => id === productId) : null
  if (product === undefined) return <Navigate to="/salon/articles" replace />
  return <ArticleForm key={productId} product={product} categories={categoryOptions(products)} canSave={canSaveProducts} />
}

type FormProps = { product: Product | null; categories: BoardOption<string>[]; canSave: boolean }

function ArticleForm({ product, categories, canSave }: FormProps) {
  // Seuls les champs touchés sont gardés : une commande passée pendant la saisie fait quand même baisser le stock
  const [changes, setChanges] = useState<Partial<Draft>>({})
  const draft: Draft = { ...(product ? toDraft(product) : EMPTY_DRAFT), ...changes }
  const change = (patch: Partial<Draft>) => setChanges((before) => ({ ...before, ...patch }))

  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState<'non' | 'en cours' | 'échec' | 'impossible'>('non')
  const errors: DraftErrors = submitted ? draftErrors(draft) : {}
  const form = useRef<HTMLFormElement>(null)
  const navigate = useNavigate()
  const title = product ? 'Modifier un article' : 'Placer un article'

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (Object.keys(draftErrors(draft)).length > 0) {
      setSubmitted(true)
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[data-invalide] input, [aria-invalid="true"]')?.focus(),
      )
      return
    }
    setSaving('en cours')
    try {
      const { stock, ...sheet } = toSheet(draft, product)
      // Stock non touché : on ne l'envoie pas, une commande a pu le faire baisser entre-temps
      const body = product && changes.stock === undefined ? sheet : { ...sheet, stock }
      const { id } = await saveProduct(product?.id ?? null, body)
      const saved: SavedArticle = { id, added: !product }
      navigate('/salon/articles', { state: { saved } })
    } catch (error) {
      console.error(error)
      setSaving(isMissingRoute(error) ? 'impossible' : 'échec')
    }
  }

  return (
    <Split label="Le jumeau de l’article" panel={<ArticlePanel draft={draft} />}>
      <form ref={form} onSubmit={submit} noValidate className="arrivee max-w-[760px] py-8 lg:py-4">
        <title>{`${title} | AfroBeautyTwin`}</title>
        <h1 className="text-4xl sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-[60ch] text-lg">
          Remplissez sa fiche : son jumeau se construit à mesure, et c’est lui que les jumeaux des personnes liront.
        </p>

        {!canSave && (
          <p role="status" className="mt-6 rounded-lg bg-karite px-4 py-3">
            <span className="font-bold">Cette fiche ne peut pas encore être enregistrée.</span> Le serveur du salon doit
            d’abord être mis à jour. Vous pouvez quand même l’essayer.
          </p>
        )}

        <div className="mt-9 grid grid-cols-[minmax(0,1fr)] gap-9">
          <Field
            id="nom"
            label="Son nom"
            value={draft.name}
            maxLength={80}
            error={errors.name}
            className="w-full max-w-md"
            onChange={(e) => change({ name: e.target.value })}
          />
          <Board
            legend="Quel genre de produit ?"
            options={categories}
            selected={draft.category ? [draft.category] : []}
            onToggle={(category) => change({ category })}
            error={errors.category}
            columns={`grid-cols-3 md:grid-cols-6 lg:grid-cols-3 2xl:grid-cols-6 ${
              categories.length % 3 === 2 ? '[&>:last-child]:col-span-2' : ''
            }`}
          />
          <div className="flex flex-wrap items-start gap-x-12 gap-y-9">
            <Field
              id="prix"
              label="Son prix"
              inputMode="decimal"
              value={draft.price}
              error={errors.price}
              unit={CURRENCY}
              className="w-32"
              onChange={(e) => change({ price: e.target.value })}
            />
            <Field
              id="stock"
              label="Combien en stock ?"
              inputMode="numeric"
              value={draft.stock}
              error={errors.stock}
              className="w-32"
              onChange={(e) => change({ stock: e.target.value })}
            />
          </div>

          <div>
            <Board
              legend="Pour quels cheveux ?"
              hint="Pour un soin du corps, cochez tous les types."
              options={hairOptions}
              selected={draft.hairTypes}
              onToggle={(type) => change({ hairTypes: toggle(draft.hairTypes, type) })}
              error={errors.hairTypes}
              columns="grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 2xl:grid-cols-6"
              multiple
            />
            <Check
              label="Tous les types de cheveux"
              checked={draft.hairTypes.length === HAIR_TYPES.length}
              onChange={(all) => change({ hairTypes: all ? [...HAIR_TYPES] : [] })}
            />
          </div>

          <Board
            legend="Pour quelle porosité ?"
            hint="Plusieurs choix possibles."
            options={POROSITIES.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))}
            selected={draft.porosities}
            onToggle={(porosity) => change({ porosities: toggle(draft.porosities, porosity) })}
            error={errors.porosities}
            columns="grid-cols-3"
            multiple
          />

          <fieldset>
            <legend className="titre text-xl">Qu’apporte-t-il ?</legend>
            <p className="mt-1 text-indigo-doux">Ne cochez que ce que son étiquette annonce.</p>
            <div className="mt-3 grid grid-cols-2 gap-x-6 sm:grid-cols-4">
              {(Object.keys(GOAL_LABELS) as Goal[]).map((goal) => (
                <Check
                  key={goal}
                  label={GOAL_LABELS[goal]}
                  checked={draft.goals.includes(goal)}
                  onChange={() => change({ goals: toggle(draft.goals, goal) })}
                />
              ))}
            </div>
          </fieldset>

          <Ingredients draft={draft} error={errors.label} onChange={change} />

          <Board
            legend="Quel niveau de preuve ?"
            hint="Sans étude à montrer, laissez « Je ne sais pas »."
            options={evidenceOptions}
            selected={[draft.evidence === null ? 'inconnu' : String(draft.evidence)]}
            onToggle={(level) => change({ evidence: level === 'inconnu' ? null : Number(level) })}
            columns="grid-cols-1 sm:grid-cols-5"
            rowOnMobile
          />
          <Check
            label="Fabriqué en Afrique"
            checked={draft.africanMaker}
            onChange={(africanMaker) => change({ africanMaker })}
          />
        </div>

        <p className="erreur mt-8" role="alert">
          {saving === 'échec' && 'L’article n’a pas pu être enregistré. Réessayez dans un instant.'}
          {saving === 'impossible' && 'Le serveur du salon ne sait pas encore enregistrer un article : sa mise à jour est nécessaire.'}
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <Link to="/salon/articles" className="lien">
            Retour
          </Link>
          <button className="bouton" disabled={!canSave || saving === 'en cours'}>
            {product ? 'Enregistrer' : 'Mettre en rayon'}
          </button>
        </div>
      </form>
    </Split>
  )
}

type IngredientsProps = { draft: Draft; error?: string; onChange: (patch: Partial<Draft>) => void }

/** Liste d'ingrédients, relue à voix haute avec les noms que les exclusions savent retrouver. */
function Ingredients({ draft: { label, labelMissing }, error, onChange }: IngredientsProps) {
  const read = labelMissing ? [] : parseIngredients(label)

  return (
    <div>
      <label htmlFor="ingredients" className="titre text-xl">
        Que contient-il ?
      </label>
      <p id="ingredients-aide" className="mt-1 text-indigo-doux">
        Recopiez la liste de l’étiquette, séparée par des virgules.
      </p>
      <textarea
        id="ingredients"
        className="champ mt-3 block w-full disabled:bg-trait/40"
        rows={4}
        value={labelMissing ? '' : label}
        disabled={labelMissing}
        aria-invalid={!!error}
        aria-describedby="ingredients-aide ingredients-erreur ingredients-lus"
        onChange={(e) => onChange({ label: e.target.value })}
      />
      <p id="ingredients-erreur" className="erreur" role="alert">
        {error}
      </p>
      <p id="ingredients-lus" className="mt-2 text-sm break-words text-indigo-doux">
        {read.length > 0 && `Nous lisons : ${read.map(termLabel).join(', ')}.`}
      </p>
      <Check
        label="Je n’ai pas la liste"
        detail="Les jumeaux préviendront qu’elle manque, sans supposer que tout va bien."
        checked={labelMissing}
        onChange={(missing) => onChange({ labelMissing: missing })}
      />
    </div>
  )
}

type CheckProps = { label: string; detail?: string; checked: boolean; onChange: (checked: boolean) => void }

function Check({ label, detail, checked, onChange }: CheckProps) {
  return (
    <label className="coche max-w-lg">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        <span className={detail ? 'block font-bold' : undefined}>{label}</span>
        {detail && <span className="block text-sm text-indigo-doux">{detail}</span>}
      </span>
    </label>
  )
}

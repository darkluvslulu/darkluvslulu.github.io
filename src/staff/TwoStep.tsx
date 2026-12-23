import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { giveCode, phones, removePhone, startPhone, type NewPhone, type Phone } from './secondStep'
import { ErrorNote, linkButton, quietButton } from './ui'

/** Asks for the code. With `phone`, it finishes setting that one up. */
export function CodeForm({ phone, button = 'Continue', onDone }: { phone?: string; button?: string; onDone: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const code = String(new FormData(e.currentTarget).get('code'))
    setBusy(true)
    const problem = await giveCode(code, phone)
    setBusy(false)
    setError(problem)
    if (!problem) onDone()
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-5">
      <TextField label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} error={error || undefined} required autoFocus />
      <button type="submit" disabled={busy} className={`${buttonClass()} w-full disabled:opacity-60`}>{busy ? 'Checking…' : button}</button>
    </form>
  )
}

export function AddPhone({ start = 'Set it up', onDone }: { start?: string; onDone: () => void }) {
  const [phone, setPhone] = useState<NewPhone>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const begin = async () => {
    setBusy(true)
    const made = await startPhone().catch(() => ({ error: 'Couldn’t reach the server. Check your connection and try again.' }))
    setBusy(false)
    if ('error' in made) setError(made.error)
    else { setError(''); setPhone(made) }
  }
  if (!phone) return <><ErrorNote className="mb-4">{error}</ErrorNote><button type="button" disabled={busy} onClick={() => void begin()} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'One moment…' : start}</button></>
  return (
    <div className="space-y-6">
      <ol className="list-decimal space-y-2 pl-5 text-sm text-fg-muted marker:text-fg-muted">
        <li>Open an authenticator app on your phone, like Google Authenticator, or your password manager.</li>
        <li>Add a new account and scan this picture.</li>
        <li>Type the 6 digits it shows.</li>
      </ol>
      <img src={phone.picture} alt="Code to scan with your authenticator app" width={184} height={184} className="rounded-control bg-white p-3" />
      <details className="text-sm text-fg-muted">
        <summary className="min-h-11 cursor-pointer content-center hover:text-fg md:min-h-8">Can’t scan it?</summary>
        <p className="mt-1">Type this key into the app instead. Don’t share it with anyone.</p>
        <code className="mt-2 block rounded-control bg-surface px-3 py-2 text-fg break-all select-all">{phone.secret}</code>
      </details>
      <CodeForm phone={phone.id} button="Turn on" onDone={onDone} />
    </div>
  )
}

const LATER = 'roze-two-step-later'
const REMIND_AFTER = 14 * 86_400_000

/** On an admin's Home page while two-step login is off. "Not now" hides it for two weeks. */
export function TwoStepReminder({ onOpen }: { onOpen: () => void }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (Date.now() - Number(localStorage.getItem(LATER)) < REMIND_AFTER) return
    let live = true
    phones().then((list) => { if (live) setShow(!list.length) }, () => undefined)
    return () => { live = false }
  }, [])
  if (!show) return null
  return (
    <div className="mt-7 flex flex-wrap items-center gap-x-4 rounded-card border border-edge bg-bg-2 px-4 py-1 text-sm md:px-5">
      <p className="min-w-0 flex-1 basis-full py-2 sm:basis-56 text-fg-muted">Your admin account opens with just your sign-in. Two-step login makes it much harder to steal.</p>
      <button type="button" onClick={onOpen} className={linkButton}>Set it up</button>
      <button type="button" onClick={() => { localStorage.setItem(LATER, String(Date.now())); setShow(false) }} className={quietButton}>Not now</button>
    </div>
  )
}

/** In Settings: which phones give codes. */
export function TwoStepSettings() {
  const [list, setList] = useState<Phone[]>()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(() => phones().then(setList, () => setError('Couldn’t load this. Refresh the page to try again.')), [])
  useEffect(() => { const first = setTimeout(() => void load()); return () => clearTimeout(first) }, [load])
  const last = list?.length === 1
  const remove = async (id: string) => {
    if (!window.confirm(last ? 'Turn off two-step login? Your password or Google account alone will then open your account.' : 'Remove this device? Its codes will stop working.')) return
    setError(await removePhone(id))
    await load()
  }
  return (
    <section className="mt-14">
      <h2 className="mb-3 text-xl">Two-step login</h2>
      <p className="mb-5 text-sm text-fg-muted">{list?.length ? 'On. You need a code from your authenticator app each time you sign in.' : 'Ask for a code from your phone when you sign in, so a stolen password isn’t enough.'}</p>
      <ErrorNote className="mb-4">{error}</ErrorNote>
      {!!list?.length && (
        <ul className="mb-4 divide-y divide-line border-y border-line">
          {list.map((p) => (
            <li key={p.id} className="flex min-h-12 items-center gap-4 text-sm">
              <span className="flex-1">Authenticator app <span className="text-fg-muted">added {new Date(p.added).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span></span>
              <button type="button" onClick={() => void remove(p.id)} className={quietButton}>{last ? 'Turn off' : 'Remove'}</button>
            </li>
          ))}
        </ul>
      )}
      {list && (adding || !list.length
        ? <><AddPhone start={list.length ? 'Show the code to scan' : 'Turn on'} onDone={() => { setAdding(false); void load() }} />{adding && <button type="button" onClick={() => setAdding(false)} className={`${quietButton} mt-3`}>Cancel</button>}</>
        : <button type="button" onClick={() => setAdding(true)} className={linkButton}>Add another device</button>)}
      {last && !adding && <p className="mt-2 text-xs text-fg-muted">Add a second device, so losing your phone doesn’t lock you out.</p>}
    </section>
  )
}

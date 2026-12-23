import { useState, type FormEvent } from 'react'
import { TextAreaField, TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { Avatar } from './Avatar'
import { type Application, type CeremonyRules, type Profile } from './client'
import { ago } from './text'
import type { Ceremony } from './useCeremony'
import { Dialog, ErrorNote, linkButton, Pane, quietButton } from './ui'

/** Where staff read what applicants wrote and vote on them. This is about SORA: nobody gets into the portal from here. */
export function CeremonyPanel({ store, me, profiles }: { store: Ceremony; me: Profile; profiles: Profile[] }) {
  const [editing, setEditing] = useState(false)
  const { rules, applications, open } = store
  if (!rules) return <Pane><p className="text-fg-muted">This needs the latest database script. An admin can run it in Supabase, then refresh.</p></Pane>
  const isAdmin = me.role === 'admin'
  const people = new Map(profiles.map((p) => [p.id, p]))
  const voters = profiles.filter((p) => p.active && p.role !== 'member').length
  const closed = applications.filter((a) => a.status === 'declined' && people.get(a.user_id)?.active === false)
  return (
    <Pane>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <p className="max-w-md text-sm text-fg-muted">People apply to SORA on the main site, then staff vote. {rules.votes_needed === 1 ? 'One yes gets' : `${rules.votes_needed} yes votes get`} someone accepted, as long as there are more yes votes than no.</p>
        {isAdmin && <button type="button" aria-haspopup="dialog" onClick={() => setEditing(true)} className={buttonClass('secondary')}>Questions and votes</button>}
      </div>
      {voters < rules.votes_needed && <p className="mt-4 text-sm text-[#e9c46a]">Only {voters} {voters === 1 ? 'person' : 'people'} can vote right now, so nobody can reach {rules.votes_needed}. {isAdmin ? 'Lower the number, make someone staff, or accept people yourself.' : 'An admin can change that.'}</p>}
      {open.length === 0 && <p className="mt-10 text-fg-muted">Nobody is waiting for a vote.</p>}
      <ul className="mt-8 space-y-6">
        {open.map((a) => { const p = people.get(a.user_id); return p && <Applicant key={a.user_id} application={a} person={p} store={store} rules={rules} me={me} people={people} /> })}
      </ul>
      {store.toInvite.length > 0 && <Invites store={store} people={people} isAdmin={isAdmin} />}
      {isAdmin && closed.length > 0 && <Others title="Turned down or removed" people={closed.flatMap((a) => people.get(a.user_id) ?? [])} action="Let them try again" onAction={(id) => store.close(id, true)} />}
      {editing && <Settings rules={rules} voters={voters} onSave={store.save} onClose={() => setEditing(false)} />}
    </Pane>
  )
}

interface ApplicantProps { application: Application; person: Profile; store: Ceremony; rules: CeremonyRules; me: Profile; people: ReadonlyMap<string, Profile> }

function Applicant({ application: a, person: p, store, rules, me, people }: ApplicantProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const votes = store.votes.filter((v) => v.user_id === a.user_id)
  const mine = votes.find((v) => v.voter_id === me.id)?.in_favour
  const run = async (what: () => Promise<string>) => {
    setBusy(true)
    setError(await what())
    setBusy(false)
  }
  const names = (yes: boolean) => votes.filter((v) => v.in_favour === yes).map((v) => (v.voter_id === me.id ? 'You' : people.get(v.voter_id)?.display_name ?? 'Former member')).join(', ')
  const choice = (yes: boolean, label: string) => (
    <button type="button" aria-pressed={mine === yes} disabled={busy} onClick={() => void run(() => store.vote(a.user_id, mine === yes ? null : yes))} className={`${buttonClass(mine === yes ? 'primary' : 'secondary')} disabled:opacity-60`}>{label}</button>
  )
  return (
    <li className="rounded-card border border-edge bg-bg-2 p-5 md:p-6">
      <div className="flex items-center gap-4">
        <Avatar profile={p} className="size-11 text-base" />
        <div className="min-w-0 flex-1"><h2 className="truncate text-lg">{p.display_name}</h2><p className="text-sm text-fg-muted">{a.discord} on Discord, {ago(a.created_at)}</p></div>
        <Tally yes={a.yes} needed={rules.votes_needed} />
      </div>
      <dl className="mt-6 space-y-5">
        {a.answers.map((x, i) => <div key={i}><dt className="text-sm text-fg-muted">{x.question}</dt><dd className="mt-1 max-w-prose break-words whitespace-pre-wrap">{x.answer}</dd></div>)}
      </dl>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        {choice(true, 'Yes')}
        {choice(false, 'No')}
        {me.role === 'admin' && <span className="ml-auto flex flex-wrap gap-x-5">
          <button type="button" disabled={busy} onClick={() => { if (window.confirm(`Accept ${p.display_name} into SORA now, without waiting for votes?`)) void run(() => store.accept(a.user_id)) }} className={linkButton}>Accept now</button>
          <button type="button" disabled={busy} onClick={() => { if (window.confirm(`Turn ${p.display_name} down? You can let them try again later.`)) void run(() => store.close(a.user_id, false)) }} className={`${quietButton} !text-[#f0a3ab]`}>Turn down</button>
        </span>}
      </div>
      {votes.length > 0 && <p className="mt-4 text-sm text-fg-muted">{[names(true) && `Yes: ${names(true)}`, names(false) && `No: ${names(false)}`].filter(Boolean).join('. ')}</p>}
      <ErrorNote className="mt-3">{error}</ErrorNote>
    </li>
  )
}

function Tally({ yes, needed }: { yes: number; needed: number }) {
  return (
    <span className="flex shrink-0 items-center gap-3 text-sm">
      <svg viewBox="0 0 36 36" aria-hidden="true" className="size-9 -rotate-90">
        <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-edge)" strokeWidth="2.5" />
        <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-accent)" strokeWidth="2.5" pathLength="100" strokeDasharray={`${Math.min(100, (yes / needed) * 100)} 100`} />
      </svg>
      {yes} of {needed}
    </span>
  )
}

/** Accepted people waiting for their Discord invite, which an admin sends by hand. */
function Invites({ store, people, isAdmin }: { store: Ceremony; people: ReadonlyMap<string, Profile>; isAdmin: boolean }) {
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')
  return (
    <section className="mt-12">
      <h2 className="text-base">Accepted, waiting for an invite</h2>
      <p className="mt-1 border-b border-line pb-3 text-sm text-fg-muted">{isAdmin ? 'Send each person a SORA invite on Discord, then tick it off here so they know to look.' : 'An admin sends these on Discord.'}</p>
      <ul className="divide-y divide-line">
        {store.toInvite.map((a) => {
          const p = people.get(a.user_id)
          return p && (
            <li key={a.user_id} className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm">
              <Avatar profile={p} className="size-8 text-xs" />
              <span className="min-w-0 flex-1"><span className="block truncate">{p.display_name}</span><span className="block truncate text-fg-muted">{a.discord}</span></span>
              {isAdmin && <>
                <button type="button" onClick={() => void navigator.clipboard.writeText(a.discord).then(() => setCopied(a.user_id), () => setError('Couldn’t copy. Select the name instead.'))} className={linkButton}>{copied === a.user_id ? 'Copied' : 'Copy username'}<span className="sr-only">: {p.display_name}</span></button>
                <button type="button" onClick={() => void store.invited(a.user_id).then(setError)} className={linkButton}>Invite sent<span className="sr-only">: {p.display_name}</span></button>
              </>}
            </li>
          )
        })}
      </ul>
      <ErrorNote className="mt-2">{error}</ErrorNote>
    </section>
  )
}

function Others({ title, people, action, onAction }: { title: string; people: Profile[]; action: string; onAction: (id: string) => Promise<string> }) {
  const [error, setError] = useState('')
  return (
    <section className="mt-12">
      <h2 className="border-b border-line pb-3 text-base">{title}</h2>
      <ul className="divide-y divide-line">
        {people.map((p) => (
          <li key={p.id} className="flex min-h-14 items-center gap-3 text-sm">
            <Avatar profile={p} className="size-8 text-xs" />
            <span className="min-w-0 flex-1 truncate">{p.display_name}</span>
            <button type="button" onClick={() => void onAction(p.id).then(setError)} className={linkButton}>{action}<span className="sr-only">: {p.display_name}</span></button>
          </li>
        ))}
      </ul>
      <ErrorNote className="mt-2">{error}</ErrorNote>
    </section>
  )
}

function Settings({ rules, voters, onSave, onClose }: { rules: CeremonyRules; voters: number; onSave: Ceremony['save']; onClose: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const questions = String(form.get('questions')).split('\n').map((q) => q.trim()).filter(Boolean)
    const votes = Number(form.get('votes'))
    if (questions.length < 1 || questions.length > 8 || questions.some((q) => q.length > 200)) return setError('Write between 1 and 8 questions, up to 200 characters each.')
    if (!Number.isInteger(votes) || votes < 1 || votes > 20) return setError('Choose between 1 and 20 votes.')
    setBusy(true)
    const failed = await onSave(questions, votes)
    setBusy(false)
    if (failed) setError(failed)
    else onClose()
  }
  return (
    <Dialog title="Questions and votes" onClose={onClose}>
      <form noValidate onSubmit={(e) => void submit(e)} className="space-y-5">
        <TextAreaField label="Questions" name="questions" rows={8} defaultValue={rules.questions.join('\n')} hint="One on each line. People who already answered keep the questions they had." />
        <TextField label="Yes votes needed" name="votes" type="number" min={1} max={20} defaultValue={rules.votes_needed} hint={`${voters} ${voters === 1 ? 'person' : 'people'} can vote right now: staff and admins.`} />
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
    </Dialog>
  )
}

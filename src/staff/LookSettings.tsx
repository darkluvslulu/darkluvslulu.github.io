import { useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { TextAreaField, TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { BANNERS, bannerStyle, hueOf, saveTheme, THEMES, useTheme, type Banner, type Theme } from './looks'
import { ProfileFace } from './ProfileCard'
import { twitchName } from './live'
import { explain, supabase, type Profile } from './client'

export function HueSlider({ label, value, onChange }: { label: string; value: number; onChange: (hue: number) => void }) {
  return (
    <label className="block text-sm font-medium">{label}
      <input type="range" min={0} max={359} value={value} onChange={(e) => onChange(Number(e.target.value))} className="hue-range mt-3 block w-full" style={{ color: `hsl(${value} 55% 60%)` }} />
    </label>
  )
}

export function ThemePicker() {
  const theme = useTheme()
  return (
    <fieldset className="mb-14">
      <legend className="mb-1 text-xl">Theme on this device</legend>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(THEMES) as Theme[]).map((key) => {
          const { name, swatch: [back, surface, accent] } = THEMES[key]
          return (
            <label key={key} className="group relative cursor-pointer text-center text-xs text-fg-muted has-checked:text-fg">
              <input type="radio" name="theme" checked={theme === key} onChange={() => saveTheme(key)} className="peer sr-only" />
              <span className="relative mb-2 block h-20 overflow-hidden rounded-xl border border-line group-has-checked:border-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" style={{ background: back }}>
                <span className="absolute inset-y-0 left-0 w-1/3" style={{ background: surface }} />
                <span className="absolute right-3 bottom-3 h-2 w-1/3 rounded-full" style={{ background: accent }} />
                {theme === key && <Check aria-hidden="true" className="absolute top-2 right-2 size-4" style={{ color: accent }} strokeWidth={2.5} />}
              </span>
              {name}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function ProfileEditor({ me, onChange }: { me: Profile; onChange: () => void }) {
  const [hue, setHue] = useState(() => hueOf(me))
  const [banner, setBanner] = useState<Banner>(() => (me.banner as Banner | null | undefined) ?? 'glow')
  const [name, setName] = useState(me.display_name)
  const [status, setStatus] = useState(me.status ?? '')
  const [bio, setBio] = useState(me.bio ?? '')
  const [twitch, setTwitch] = useState(me.twitch ?? '')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setNote('')
    const display_name = name.trim()
    if (!display_name) return setError('Enter a name.')
    const channel = twitchName(twitch)
    if (channel === undefined) return setError('That doesn’t look like a Twitch name. Use the name from your channel’s address.')
    setBusy(true)
    // Only what changed, so a new name also saves where the database is not up to date yet.
    const change = {
      ...(display_name !== me.display_name && { display_name }),
      ...(hue !== hueOf(me) && { hue }),
      ...(banner !== (me.banner ?? 'glow') && { banner }),
      ...(status.trim() !== (me.status ?? '') && { status: status.trim() }),
      ...(bio.trim() !== (me.bio ?? '') && { bio: bio.trim() }),
      ...(channel !== (me.twitch ?? null) && { twitch: channel }),
    }
    const failed = Object.keys(change).length ? (await supabase.from('profiles').update(change).eq('id', me.id)).error : null
    setBusy(false)
    setError(failed ? explain(failed) : '')
    if (failed) return
    setTwitch(channel ?? '')
    setNote('Saved.')
    onChange()
  }

  return (
    <form onSubmit={(e) => void save(e)} className="mb-14 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-5">
        <TextField label="Display name" name="display-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="nickname" required />
        <TextField label="Status" name="status" value={status} onChange={(e) => setStatus(e.target.value)} maxLength={60} placeholder="Coding 🔥" autoComplete="off" />
        <TextAreaField label="About you" name="bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} rows={3} />
        <div>
          <TextField label="Twitch name" name="twitch" value={twitch} onChange={(e) => setTwitch(e.target.value)} maxLength={80} autoComplete="off" autoCapitalize="none" spellCheck={false} />
          <p className="mt-2 text-xs text-fg-muted">Optional. When you go live, everyone here sees a LIVE badge and a link to your stream.</p>
        </div>
        <HueSlider label="Your colour" value={hue} onChange={setHue} />
        <fieldset>
          <legend className="text-sm font-medium">Banner</legend>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(Object.keys(BANNERS) as Banner[]).map((key) => (
              <label key={key} className="relative cursor-pointer text-center text-xs text-fg-muted has-checked:text-fg">
                <input type="radio" name="banner" checked={banner === key} onChange={() => setBanner(key)} className="peer sr-only" />
                <span className="mb-1.5 block rounded-xl border-2 border-transparent p-0.5 peer-checked:border-fg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"><span className="block h-11 rounded-lg" style={bannerStyle(hue, key)} /></span>
                {BANNERS[key]}
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-[#e8b4b4]">{error}</p>}
        <div className="flex items-center gap-4">
          <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Saving…' : 'Save profile'}</button>
          <p role="status" className="text-sm text-fg-muted">{note}</p>
        </div>
      </div>
      <div className="self-start overflow-hidden rounded-card border border-line bg-bg-2">
        <ProfileFace online profile={{ ...me, display_name: name || me.display_name, hue, banner, status, bio }} />
      </div>
    </form>
  )
}

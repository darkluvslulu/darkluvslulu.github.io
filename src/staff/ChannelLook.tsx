import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Palette } from 'lucide-react'
import { TextField } from '../components/ui/Field'
import { buttonClass } from '../lib/button'
import { HueSlider } from './LookSettings'
import { channelTint } from './looks'
import { explain, supabase, type Channel } from './client'

const IDEAS = ['🌹', '🌙', '📅', '🛡️', '🧪', '🎮', '🎬', '💬', '📣', '💡', '🎨', '🐛']

/** Admins choose a channel's emoji, colour and description. */
export function ChannelLook({ channel, onDone }: { channel: Channel; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" aria-label="Customise channel" title="Customise channel" aria-haspopup="dialog" onClick={() => setOpen(true)} className="grid size-11 shrink-0 place-items-center text-fg-muted hover:text-fg"><Palette aria-hidden="true" className="size-4" strokeWidth={1.5} /></button>
      {open && <LookDialog channel={channel} onClose={() => setOpen(false)} onDone={onDone} />}
    </>
  )
}

function LookDialog({ channel, onClose, onDone }: { channel: Channel; onClose: () => void; onDone: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [emoji, setEmoji] = useState(channel.emoji ?? '')
  const [hue, setHue] = useState(channel.hue ?? null)
  const [description, setDescription] = useState(channel.description)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { dialog.current?.showModal() }, [])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const icon = emoji.trim()
    if (/[a-z<>&\s]/i.test(icon) || [...icon].length > 12) return setError('Use a single emoji.')
    setBusy(true)
    const { error: failed } = await supabase.from('channels').update({ emoji: icon || null, hue, description: description.trim() }).eq('id', channel.id)
    setBusy(false)
    if (failed) return setError(explain(failed))
    onDone()
    dialog.current?.close()
  }
  return (
    <dialog ref={dialog} aria-label={`Customise ${channel.name}`} onClose={onClose} className="staff-dialog m-auto max-h-[92dvh] w-[min(26rem,94vw)] overflow-y-auto rounded-3xl border border-line bg-bg-2 p-0 text-fg backdrop:bg-black/70">
      <div className="p-6" style={channelTint(hue, 0.28)}>
        <p className="flex items-center gap-3 font-display text-xl"><span aria-hidden="true" className="text-2xl">{emoji || '#'}</span><span className="truncate">{channel.name}</span></p>
      </div>
      <form onSubmit={(e) => void save(e)} className="space-y-6 p-6 pt-2">
        <div>
          <TextField label="Emoji" name="channel-emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={16} autoComplete="off" />
          <div className="mt-2 flex flex-wrap gap-1">
            {IDEAS.map((i) => <button key={i} type="button" aria-label={`Use ${i}`} onClick={() => setEmoji(i)} className="grid size-10 place-items-center rounded-lg text-lg hover:bg-surface">{i}</button>)}
          </div>
        </div>
        <div>
          <label className="mb-3 flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={hue !== null} onChange={(e) => setHue(e.target.checked ? 280 : null)} className="size-5 accent-accent" /> Give it a colour</label>
          {hue !== null && <HueSlider label="Colour" value={hue} onChange={setHue} />}
        </div>
        <TextField label="Description" name="channel-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        {error && <p role="alert" className="text-sm text-[#e8b4b4]">{error}</p>}
        <div className="flex gap-4">
          <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 text-sm text-fg-muted hover:text-fg">Cancel</button>
        </div>
      </form>
    </dialog>
  )
}

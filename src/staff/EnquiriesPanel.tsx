import type { Enquiry } from './client'
import { ago } from './text'
import { ErrorNote, linkButton, Pane, quietButton } from './ui'
import type { Enquiries } from './useEnquiries'

const replyTo = (e: Enquiry) => `mailto:${encodeURIComponent(e.email)}?subject=${encodeURIComponent(`Re: ${e.subject}`)}`

export function EnquiriesPanel({ store }: { store: Enquiries }) {
  return (
    <Pane>
      <ErrorNote className="mb-4">{store.error}</ErrorNote>
      {store.enquiries?.length === 0 && <p className="text-fg-muted">No messages yet. When someone uses the contact form on the website, it appears here for admins only.</p>}
      <ul className="divide-y divide-line">
        {store.enquiries?.map((e) => (
          <li key={e.id} className={`py-5 first:pt-0 ${e.status === 'closed' ? 'opacity-60' : ''}`}>
            <h2 className="font-sans text-base font-medium tracking-normal [overflow-wrap:anywhere]">{e.subject}</h2>
            <p className="mt-1 text-xs text-fg-muted [overflow-wrap:anywhere]">{e.name}, {e.email}, {ago(e.created_at)}{e.status === 'closed' && ', done'}</p>
            <p className="mt-3 text-sm [overflow-wrap:anywhere] whitespace-pre-line">{e.message}</p>
            <div className="mt-1 flex flex-wrap gap-x-4">
              <a href={replyTo(e)} className={`${linkButton} inline-flex items-center`}>Reply by email</a>
              <button type="button" onClick={() => void store.settle(e)} className={quietButton}>{e.status === 'open' ? 'Mark as done' : 'Reopen'}</button>
              <button type="button" onClick={() => { if (window.confirm('Delete this message for good?')) void store.remove(e) }} className={quietButton}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </Pane>
  )
}

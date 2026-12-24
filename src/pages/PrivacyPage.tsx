import { Link } from 'react-router'
import { LegalPage } from '../components/layout/LegalPage'
import { site } from '../data/site'

const contactOpen = Boolean(site.contactEndpoint || site.contactEmail)

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="25 December 2026">
      <p>This policy explains how the ROZE Group website handles information. It covers this website only, not the individual ventures’ products, which will publish their own policies.</p>
      <h2>What this site collects</h2>
      <p>The website itself sets no cookies, runs no analytics and loads no third-party tracking scripts. Fonts are served from the same host as the site.</p>
      <p>The site is delivered by Cloudflare, with GitHub Pages as a backup. Either may log technical information such as IP addresses when pages are requested; see their own privacy statements for details.</p>
      <h2>Contact form</h2>
      <p>If you use the <Link to="/contact">contact form</Link>, the details you enter (name, email, subject and message) are used only to read and reply to your enquiry. Depending on configuration, they are either sent to the form’s delivery service or placed into a draft in your own email app — nothing is transmitted until you send it.</p>
      <h2>Accounts</h2>
      <p>Members sign in to a private area of this site. If you create an account, your email address, chosen display name, messages and any pictures, videos or voice messages you share are stored with Supabase, our database provider. If you sign in with Google, we ask Google only for your email address. Other members see your display name, profile picture, anything you add to your profile, whether you’re online and what you share in the channels, events and task board. Admins can also give you a role title and department, which other members see. We keep track of the last message you read in each channel, so we can show you what’s new; other members don’t see that. We keep a log of what admins do, such as giving or removing someone’s access or deleting a message, with the names of the people involved but not what a deleted message said. Only admins can read it, and it stays after an account is deleted. If you turn on two-step login, Supabase stores the key your authenticator app uses. If you report someone, admins see your name, what you wrote and a copy of the message you reported. Direct messages are shown only to the two people in them, but like everything stored here, they are not hidden from the administrators who run the database. Calls run through LiveKit, our call provider, which receives your audio, video and IP address but not your name or email; we don’t record calls. If you add your Twitch name, we ask Twitch whether that channel is live and show it to other members; the preview picture of a live stream, and Twitch’s own player when that member is in a call with you, load from Twitch, which receives your IP address and may set its own cookies. The portal can also show staff who is online in our Discord server: that list and its pictures load from Discord, which receives your IP address but isn’t told who you are here. If you turn on notifications, your browser’s own push service (run by Google, Mozilla, Microsoft or Apple) delivers them encrypted, so it can’t read them; turning them off or signing out stops them on that device. A sign-in token is kept in your browser until you sign out. None of this applies to visitors without an account.</p>
      <h2>Your rights</h2>
      <p>If you have an account, you can change your profile and delete your own messages yourself. To see what else we hold about you, or to have your whole account deleted, send a direct message to an admin in the staff area, or ask them on Discord if you’re waiting for approval or applied to SORA. If you apply to SORA, we store your email address, the name you pick, your Discord username and your answers. ROZE staff can see all of that except your email, and vote on it. They’re kept until your account is deleted. You see how many people said yes, but not who voted. Deleting an account removes its email address, profile, answers and direct messages. Messages in shared channels stay without a name, so ask for those to be deleted too if you want them gone; pictures and videos are deleted with their messages.{contactOpen && <> For anything else, use the <Link to="/contact">contact form</Link>.</>}</p>
      <h2>Changes</h2>
      <p>We will update this page if the way the site handles information changes, and revise the date above.</p>
    </LegalPage>
  )
}

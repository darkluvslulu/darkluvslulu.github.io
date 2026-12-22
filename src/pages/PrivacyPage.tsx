import { Link } from 'react-router'
import { LegalPage } from '../components/layout/LegalPage'

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="20 December 2026">
      <p>This policy explains how the ROZE Group website handles information. It covers this website only, not the individual ventures’ products, which will publish their own policies.</p>
      <h2>What this site collects</h2>
      <p>The website itself sets no cookies, runs no analytics and loads no third-party tracking scripts. Fonts are served from the same host as the site.</p>
      <p>The site is hosted on GitHub Pages. GitHub may log technical information such as IP addresses when pages are requested; see GitHub’s own privacy statement for details.</p>
      <h2>Contact form</h2>
      <p>If you use the <Link to="/contact">contact form</Link>, the details you enter (name, email, subject and message) are used only to read and reply to your enquiry. Depending on configuration, they are either sent to the form’s delivery service or placed into a draft in your own email app — nothing is transmitted until you send it.</p>
      <h2>Staff accounts</h2>
      <p>ROZE staff sign in to a private area of this site. Their email address, display name and messages are stored with Supabase, our database provider, and a sign-in token is kept in their browser until they sign out. None of this applies to other visitors.</p>
      <h2>Your rights</h2>
      <p>You can ask us to access, correct or delete information you have sent us by contacting us through the same channel you used.</p>
      <h2>Changes</h2>
      <p>We will update this page if the way the site handles information changes, and revise the date above.</p>
    </LegalPage>
  )
}

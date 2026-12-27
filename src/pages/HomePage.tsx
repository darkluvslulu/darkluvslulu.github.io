import { Page } from '../components/layout/Page'
import { Hero } from '../components/sections/Hero'
import { Introduction } from '../components/sections/Introduction'
import { Portfolio } from '../components/sections/Portfolio'
import { Philosophy } from '../components/sections/Philosophy'
import { LatestNews } from '../components/sections/LatestNews'
import { Closing } from '../components/sections/Closing'

export default function HomePage() {
  return (
    <Page>
      <Hero />
      <Introduction />
      <Portfolio />
      <Philosophy />
      <LatestNews title="Latest news" />
      <Closing />
    </Page>
  )
}

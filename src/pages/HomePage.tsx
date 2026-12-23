import { Page } from '../components/layout/Page'
import { Hero } from '../components/sections/Hero'
import { Introduction } from '../components/sections/Introduction'
import { Portfolio } from '../components/sections/Portfolio'
import { Platform } from '../components/sections/Platform'
import { Philosophy } from '../components/sections/Philosophy'
import { Closing } from '../components/sections/Closing'

export default function HomePage() {
  return (
    <Page>
      <Hero />
      <Introduction />
      <Portfolio />
      <Platform />
      <Philosophy />
      <Closing />
    </Page>
  )
}

import { Page } from '../components/layout/Page'
import { Hero } from '../components/sections/Hero'
import { Introduction } from '../components/sections/Introduction'
import { Portfolio } from '../components/sections/Portfolio'
import { Philosophy } from '../components/sections/Philosophy'
import { Closing } from '../components/sections/Closing'
import { Divider } from '../components/ui/Divider'

export default function HomePage() {
  return (
    <Page>
      <Hero />
      <Introduction />
      <Divider />
      <Portfolio />
      <Divider />
      <Philosophy />
      <Divider />
      <Closing />
    </Page>
  )
}

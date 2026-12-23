// Builds the site and publishes it to Cloudflare from this computer. `--dry-run` stops before publishing.
import { execSync } from 'node:child_process'

const run = (command) => execSync(command, { stdio: 'inherit', env: { VITE_SITE_URL: 'https://rozegroup.lol', ...process.env } })
run('npm run lint')
run('npm run build')
run(`npx wrangler deploy${process.argv.includes('--dry-run') ? ' --dry-run' : ''}`)

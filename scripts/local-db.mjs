// A real Postgres for local development, no account or Docker needed.
// Data lives in .localdb/ (git-ignored). Production uses Neon.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import EmbeddedPostgres from 'embedded-postgres'

const databaseDir = fileURLToPath(new URL('../.localdb', import.meta.url))
const pg = new EmbeddedPostgres({
  databaseDir,
  user: 'postgres',
  password: 'postgres',
  port: 54331,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  onLog: () => {},
})

const isNew = !existsSync(`${databaseDir}/PG_VERSION`)
if (isNew) await pg.initialise()
await pg.start()
if (isNew) {
  await pg.createDatabase('turing')
  await pg.createDatabase('turing_test')
}
console.log('Postgres ready on localhost:54331')

const stop = async () => {
  await pg.stop()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
setInterval(() => {}, 1 << 30)

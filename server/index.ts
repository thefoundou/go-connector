import { existsSync } from 'node:fs'
import { createApp } from './app.ts'
import { Katago, findKatago } from './katago.ts'

// Not `node --env-file-if-exists`: with --watch that crashes when .env is missing.
if (existsSync('.env')) process.loadEnvFile('.env')

const katago = findKatago(process.env)
const port = Number(process.env.PORT || 8787)
createApp({
  ogsOrigin: (process.env.OGS_ORIGIN || 'https://online-go.com').replace(/\/$/, ''),
  ogsClientId: process.env.OGS_CLIENT_ID || '',
  engine: katago && new Katago(katago),
}).listen(port, () => {
  console.log(`Go Connector server on http://localhost:${port}`)
  console.log(katago ? `KataGo: ${katago.command[0]}${katago.humanModel ? '' : ' (no human-style network)'}` : 'KataGo: not found, so only the built-in computer player is offered')
})

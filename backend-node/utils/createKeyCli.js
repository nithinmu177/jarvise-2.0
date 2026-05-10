require('dotenv').config()

const { initApiKeyStore, createApiKey } = require('./apiKey')

async function main() {
  const role = process.argv[2] || 'master'
  const label = process.argv[3] || `${role}-cli`
  const expiresInDays = process.argv[4] ? Number(process.argv[4]) : undefined

  await initApiKeyStore()
  const key = await createApiKey({ role, label, expiresInDays })

  console.log(JSON.stringify({
    apiKey: key.apiKey,
    id: key.id,
    role: key.role,
    label: key.label,
    expiresAt: key.expiresAt,
  }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

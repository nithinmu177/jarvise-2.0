require('dotenv').config()

const express = require('express')
const cors = require('cors')
const morgan = require('morgan')

const jarvisRoutes = require('./routes/jarvis')
const keyRoutes = require('./routes/keys')
const { errorHandler, notFoundHandler } = require('./middleware/error')
const { initApiKeyStore } = require('./utils/apiKey')
const { initMemoryStore } = require('./services/memory')
const logger = require('./services/logger')

const app = express()
const port = Number(process.env.PORT || 8080)

app.disable('x-powered-by')
app.use(cors())
app.use(express.json({ limit: '1mb' }))
app.use(morgan('combined', { stream: logger.stream }))

app.get('/health', (_req, res) => {
  res.json({
    status: 'online',
    name: 'JARVIS',
    ai: 'ollama',
    version: '1.0.0',
    time: new Date().toISOString(),
  })
})

app.use('/jarvis', jarvisRoutes)
app.use('/keys', keyRoutes)
app.use(notFoundHandler)
app.use(errorHandler)

async function start() {
  await initApiKeyStore()
  await initMemoryStore()

  app.listen(port, () => {
    logger.info(`JARVIS backend online at http://localhost:${port}`)
    logger.info('Local AI target:', process.env.OLLAMA_URL || 'http://localhost:11434/api/generate')
  })
}

start().catch((error) => {
  logger.error('Fatal startup error', error)
  process.exit(1)
})

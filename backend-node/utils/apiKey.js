const crypto = require('crypto')
const { getMongoDb } = require('./mongo')
const logger = require('../services/logger')

const keys = new Map()
let mongoReady = false

function hashKey(apiKey) {
  return crypto.createHash('sha256').update(apiKey).digest('hex')
}

function generateApiKey() {
  return `jarvis_${crypto.randomBytes(32).toString('hex')}`
}

function rolePermissions(role) {
  if (role === 'master') {
    return { webSearch: true, memory: true, commands: true, keyManagement: true }
  }
  if (role === 'device') {
    return { webSearch: true, memory: true, commands: true, keyManagement: false }
  }
  return { webSearch: true, memory: false, commands: false, keyManagement: false }
}

function publicRecord(record) {
  const { keyHash, apiKey, ...safe } = record
  return safe
}

async function initApiKeyStore() {
  try {
    const db = await getMongoDb()
    if (db) {
      await db.collection('api_keys').createIndex({ keyHash: 1 }, { unique: true })
      mongoReady = true
      logger.info('MongoDB API key store enabled.')
    }
  } catch (error) {
    logger.warn('Mongo key store unavailable. Falling back to in-memory:', error.message)
  }

  const bootstrap = process.env.MASTER_BOOTSTRAP_KEY
  if (bootstrap) {
    await upsertBootstrapKey(bootstrap)
    logger.info('Bootstrap master key loaded from environment.')
  } else if (!mongoReady && keys.size === 0) {
    const record = await createApiKey({ label: 'development-master', role: 'master', expiresInDays: 3650 })
    logger.warn(`Development master API key created: ${record.apiKey}`)
    logger.warn('Set MASTER_BOOTSTRAP_KEY in .env for stable production access.')
  }
}

async function upsertBootstrapKey(apiKey) {
  const record = {
    id: 'bootstrap-master',
    label: 'bootstrap-master',
    role: 'master',
    keyHash: hashKey(apiKey),
    permissions: rolePermissions('master'),
    createdAt: new Date(),
    expiresAt: null,
    revoked: false,
  }

  if (mongoReady) {
    const db = await getMongoDb()
    await db.collection('api_keys').updateOne({ id: record.id }, { $set: record }, { upsert: true })
  } else {
    keys.set(record.keyHash, record)
  }
}

async function createApiKey({ label = 'unnamed', role = 'guest', expiresInDays, permissions = {} }) {
  const apiKey = generateApiKey()
  const record = {
    id: crypto.randomUUID(),
    label,
    role,
    keyHash: hashKey(apiKey),
    permissions: { ...rolePermissions(role), ...permissions },
    createdAt: new Date(),
    expiresAt: expiresInDays ? new Date(Date.now() + Number(expiresInDays) * 86400000) : null,
    revoked: false,
  }

  if (mongoReady) {
    const db = await getMongoDb()
    await db.collection('api_keys').insertOne(record)
  } else {
    keys.set(record.keyHash, record)
  }

  return { ...record, apiKey }
}

async function findApiKey(apiKey) {
  const keyHash = hashKey(apiKey)

  if (mongoReady) {
    const db = await getMongoDb()
    return db.collection('api_keys').findOne({ keyHash })
  }

  return keys.get(keyHash)
}

async function listApiKeys() {
  if (mongoReady) {
    const db = await getMongoDb()
    const records = await db.collection('api_keys').find({}).sort({ createdAt: -1 }).toArray()
    return records.map(publicRecord)
  }

  return Array.from(keys.values()).map(publicRecord)
}

async function revokeApiKey(id) {
  if (mongoReady) {
    const db = await getMongoDb()
    await db.collection('api_keys').updateOne({ id }, { $set: { revoked: true } })
    return
  }

  for (const [hash, record] of keys.entries()) {
    if (record.id === id) keys.set(hash, { ...record, revoked: true })
  }
}

module.exports = {
  initApiKeyStore,
  createApiKey,
  findApiKey,
  listApiKeys,
  revokeApiKey,
  generateApiKey,
  hashKey,
}

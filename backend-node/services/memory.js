const { getMongoDb } = require('../utils/mongo')
const logger = require('./logger')

const inMemoryConversations = []
let mongoReady = false

async function initMemoryStore() {
  try {
    const db = await getMongoDb()
    if (db) {
      await db.collection('memory').createIndex({ apiKeyId: 1, createdAt: -1 })
      mongoReady = true
      logger.info('MongoDB memory enabled.')
    } else {
      logger.info('In-memory conversation memory enabled.')
    }
  } catch (error) {
    logger.warn('Mongo memory unavailable. Falling back to in-memory:', error.message)
  }
}

function responseToText(response) {
  if (typeof response === 'string') return response
  return JSON.stringify(response)
}

async function saveConversation(record) {
  const item = {
    ...record,
    responseText: responseToText(record.response),
    createdAt: new Date(),
  }

  if (mongoReady) {
    const db = await getMongoDb()
    await db.collection('memory').insertOne(item)
    return
  }

  inMemoryConversations.push(item)
  if (inMemoryConversations.length > 1000) inMemoryConversations.shift()
}

async function retrieveMemory(apiKeyId, query) {
  const limit = Number(process.env.MEMORY_LIMIT || 20)

  if (mongoReady) {
    const db = await getMongoDb()
    return db.collection('memory')
      .find({ apiKeyId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray()
  }

  return inMemoryConversations
    .filter((item) => item.apiKeyId === apiKeyId)
    .slice(-limit)
    .reverse()
}

module.exports = { initMemoryStore, saveConversation, retrieveMemory }

const { MongoClient } = require('mongodb')

let client = null
let db = null

async function getMongoDb() {
  if (!process.env.MONGO_URI) return null
  if (db) return db

  client = new MongoClient(process.env.MONGO_URI)
  await client.connect()
  db = client.db(process.env.MONGO_DB_NAME || 'jarvis')
  return db
}

module.exports = { getMongoDb }

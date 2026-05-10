const { findApiKey } = require('../utils/apiKey')
const { HttpError } = require('./error')

function roleRank(role) {
  return { guest: 1, device: 2, master: 3 }[role] || 0
}

async function authenticateApiKey(req, _res, next) {
  try {
    const rawKey = req.header('x-api-key')
    if (!rawKey) throw new HttpError(401, 'Missing x-api-key header.')

    const keyRecord = await findApiKey(rawKey)
    if (!keyRecord) throw new HttpError(401, 'Invalid API key.')
    if (keyRecord.revoked) throw new HttpError(401, 'API key revoked.')
    if (keyRecord.expiresAt && new Date(keyRecord.expiresAt).getTime() < Date.now()) {
      throw new HttpError(401, 'API key expired.')
    }

    req.apiKey = keyRecord
    next()
  } catch (error) {
    next(error)
  }
}

function requireRole(minRole) {
  return (req, _res, next) => {
    if (roleRank(req.apiKey?.role) < roleRank(minRole)) {
      return next(new HttpError(403, `Requires ${minRole} access.`))
    }
    next()
  }
}

module.exports = { authenticateApiKey, requireRole }

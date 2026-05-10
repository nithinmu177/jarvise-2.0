const { HttpError } = require('./error')

const buckets = new Map()

function roleLimit(role) {
  if (role === 'master') return Number(process.env.RATE_LIMIT_MASTER || 120)
  if (role === 'device') return Number(process.env.RATE_LIMIT_DEVICE || 60)
  return Number(process.env.RATE_LIMIT_GUEST || 20)
}

function rateLimit(req, _res, next) {
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000)
  const now = Date.now()
  const key = req.apiKey?.id || req.ip
  const limit = roleLimit(req.apiKey?.role)
  const bucket = buckets.get(key) || { resetAt: now + windowMs, count: 0 }

  if (now > bucket.resetAt) {
    bucket.resetAt = now + windowMs
    bucket.count = 0
  }

  bucket.count += 1
  buckets.set(key, bucket)

  if (bucket.count > limit) {
    return next(new HttpError(429, 'Rate limit exceeded.'))
  }

  next()
}

module.exports = { rateLimit }

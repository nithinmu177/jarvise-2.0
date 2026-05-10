const { HttpError } = require('./error')

const roles = new Set(['master', 'device', 'guest'])

function validateJarvisRequest(req, _res, next) {
  const maxChars = Number(process.env.MAX_MESSAGE_CHARS || 4000)
  const message = req.body?.message

  if (typeof message !== 'string' || message.trim().length === 0) {
    return next(new HttpError(400, 'Body must include a non-empty message string.'))
  }
  if (message.length > maxChars) {
    return next(new HttpError(413, `Message too long. Max ${maxChars} characters.`))
  }
  if (req.body.model && !['llama3', 'mistral', 'phi3'].includes(req.body.model)) {
    return next(new HttpError(400, 'Unsupported model. Use llama3, mistral, or phi3.'))
  }

  req.body.message = message.trim()
  next()
}

function validateKeyCreateRequest(req, _res, next) {
  const { role = 'guest', expiresInDays } = req.body || {}
  if (!roles.has(role)) return next(new HttpError(400, 'Role must be master, device, or guest.'))
  if (expiresInDays !== undefined && (!Number.isFinite(Number(expiresInDays)) || Number(expiresInDays) <= 0)) {
    return next(new HttpError(400, 'expiresInDays must be a positive number.'))
  }
  next()
}

module.exports = { validateJarvisRequest, validateKeyCreateRequest }

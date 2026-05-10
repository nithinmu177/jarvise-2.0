const express = require('express')

const { authenticateApiKey, requireRole } = require('../middleware/auth')
const { rateLimit } = require('../middleware/rateLimit')
const { createApiKey, listApiKeys, revokeApiKey } = require('../utils/apiKey')
const { validateKeyCreateRequest } = require('../middleware/validate')

const router = express.Router()

router.post('/', authenticateApiKey, rateLimit, requireRole('master'), validateKeyCreateRequest, async (req, res, next) => {
  try {
    const keyRecord = await createApiKey({
      label: req.body.label,
      role: req.body.role,
      expiresInDays: req.body.expiresInDays,
      permissions: req.body.permissions,
    })

    res.status(201).json({
      ok: true,
      apiKey: keyRecord.apiKey,
      record: {
        id: keyRecord.id,
        label: keyRecord.label,
        role: keyRecord.role,
        expiresAt: keyRecord.expiresAt,
        permissions: keyRecord.permissions,
      },
    })
  } catch (error) {
    next(error)
  }
})

router.get('/', authenticateApiKey, rateLimit, requireRole('master'), async (_req, res, next) => {
  try {
    res.json({ ok: true, keys: await listApiKeys() })
  } catch (error) {
    next(error)
  }
})

router.delete('/:id', authenticateApiKey, rateLimit, requireRole('master'), async (req, res, next) => {
  try {
    await revokeApiKey(req.params.id)
    res.json({ ok: true, revoked: req.params.id })
  } catch (error) {
    next(error)
  }
})

module.exports = router

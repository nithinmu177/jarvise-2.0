const express = require('express')

const { authenticateApiKey } = require('../middleware/auth')
const { rateLimit } = require('../middleware/rateLimit')
const { validateJarvisRequest } = require('../middleware/validate')
const { detectEmotion } = require('../services/emotion')
const { buildPersonalityPrompt } = require('../services/personality')
const { generateAIResponse } = require('../services/ai')
const { searchWeb } = require('../services/search')
const { extractPages } = require('../services/scraper')
const { retrieveMemory, saveConversation } = require('../services/memory')
const { detectCommand } = require('../services/commands')
const { buildRagPrompt } = require('../services/rag')
const logger = require('../services/logger')

const router = express.Router()

router.post('/', authenticateApiKey, rateLimit, validateJarvisRequest, async (req, res, next) => {
  try {
    const startedAt = Date.now()
    const { message, model, search = true } = req.body
    const command = detectCommand(message)

    if (command) {
      await saveConversation({
        apiKeyId: req.apiKey.id,
        role: req.apiKey.role,
        message,
        emotion: 'neutral',
        response: command,
        type: 'command',
      })

      return res.json({
        ok: true,
        type: 'command',
        command,
        meta: {
          role: req.apiKey.role,
          latencyMs: Date.now() - startedAt,
        },
      })
    }

    const emotion = detectEmotion(message)
    const memory = await retrieveMemory(req.apiKey.id, message)

    let searchResults = []
    let extractedContent = []
    if (search && req.apiKey.permissions.webSearch) {
      searchResults = await searchWeb(message)
      extractedContent = await extractPages(searchResults)
    }

    const personalityPrompt = buildPersonalityPrompt(emotion)
    const prompt = buildRagPrompt({
      personalityPrompt,
      userMessage: message,
      emotion,
      memory,
      searchResults,
      extractedContent,
    })

    const response = await generateAIResponse(prompt, {
      model,
      role: req.apiKey.role,
    })

    await saveConversation({
      apiKeyId: req.apiKey.id,
      role: req.apiKey.role,
      message,
      emotion,
      response,
      type: 'chat',
    })

    res.json({
      ok: true,
      type: 'response',
      emotion,
      response,
      sources: searchResults.map(({ title, link, snippet }) => ({ title, link, snippet })),
      meta: {
        role: req.apiKey.role,
        model: model || process.env.OLLAMA_DEFAULT_MODEL || 'llama3',
        latencyMs: Date.now() - startedAt,
      },
    })
  } catch (error) {
    logger.error('Jarvis route failed', error)
    next(error)
  }
})

module.exports = router

const axios = require('axios')
const { HttpError } = require('../middleware/error')

const allowedModels = new Set(['llama3', 'mistral', 'phi3'])

async function generateAIResponse(prompt, options = {}) {
  const model = options.model || process.env.OLLAMA_DEFAULT_MODEL || 'llama3'
  if (!allowedModels.has(model)) throw new HttpError(400, 'Unsupported model.')

  const url = process.env.OLLAMA_URL || 'http://localhost:11434/api/generate'
  const timeout = Number(process.env.OLLAMA_TIMEOUT_MS || 120000)

  try {
    const { data } = await axios.post(url, {
      model,
      prompt,
      stream: false,
      options: {
        temperature: options.role === 'guest' ? 0.4 : 0.65,
        num_predict: options.role === 'guest' ? 350 : 900,
      },
    }, { timeout })

    return (data.response || '').trim() || 'I processed that, but Ollama returned an empty response.'
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      throw new HttpError(503, 'Ollama is not running. Start it with: ollama serve')
    }
    throw error
  }
}

module.exports = { generateAIResponse }

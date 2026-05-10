const axios = require('axios')
const logger = require('./logger')

function normalizeLimit() {
  return Math.max(1, Math.min(5, Number(process.env.SEARCH_RESULT_LIMIT || 5)))
}

async function searchWithSerper(query) {
  const { data } = await axios.post('https://google.serper.dev/search', {
    q: query,
    num: normalizeLimit(),
  }, {
    headers: { 'X-API-KEY': process.env.SERPER_API_KEY },
    timeout: 12000,
  })

  return (data.organic || []).slice(0, normalizeLimit()).map((item) => ({
    title: item.title,
    link: item.link,
    snippet: item.snippet || '',
  }))
}

async function searchWithSerpApi(query) {
  const { data } = await axios.get('https://serpapi.com/search.json', {
    params: {
      q: query,
      engine: 'google',
      api_key: process.env.SERPAPI_API_KEY,
      num: normalizeLimit(),
    },
    timeout: 12000,
  })

  return (data.organic_results || []).slice(0, normalizeLimit()).map((item) => ({
    title: item.title,
    link: item.link,
    snippet: item.snippet || '',
  }))
}

async function searchWeb(query) {
  try {
    if (process.env.SERPER_API_KEY) return await searchWithSerper(query)
    if (process.env.SERPAPI_API_KEY) return await searchWithSerpApi(query)
    logger.warn('No search API key configured. Web search skipped.')
    return []
  } catch (error) {
    logger.warn('Web search failed:', error.message)
    return []
  }
}

module.exports = { searchWeb }

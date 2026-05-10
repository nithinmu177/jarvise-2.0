const axios = require('axios')
const cheerio = require('cheerio')
const logger = require('./logger')

function cleanText(text) {
  return text.replace(/\s+/g, ' ').trim()
}

async function extractPage(result) {
  try {
    const { data } = await axios.get(result.link, {
      timeout: 10000,
      maxContentLength: 1_000_000,
      headers: {
        'User-Agent': 'Mozilla/5.0 JARVIS research assistant',
      },
    })

    const $ = cheerio.load(data)
    $('script, style, nav, footer, header, noscript, svg').remove()
    const paragraphs = $('p')
      .map((_i, element) => cleanText($(element).text()))
      .get()
      .filter((text) => text.length > 60)

    const limit = Number(process.env.SCRAPE_CHAR_LIMIT || 12000)
    return {
      title: result.title,
      link: result.link,
      content: paragraphs.join('\n').slice(0, limit),
    }
  } catch (error) {
    logger.warn(`Failed to extract ${result.link}: ${error.message}`)
    return {
      title: result.title,
      link: result.link,
      content: result.snippet || '',
    }
  }
}

async function extractPages(results) {
  const selected = results.slice(0, 5)
  return Promise.all(selected.map(extractPage))
}

module.exports = { extractPages }

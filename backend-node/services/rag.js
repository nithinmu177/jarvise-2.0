function formatMemory(memory) {
  if (!memory.length) return 'No relevant memory found.'
  return memory.map((item, index) => `${index + 1}. User: ${item.message}\nAssistant: ${item.responseText}`).join('\n')
}

function formatSources(extractedContent) {
  if (!extractedContent.length) return 'No web content was available.'
  return extractedContent.map((page, index) => [
    `SOURCE ${index + 1}: ${page.title}`,
    `URL: ${page.link}`,
    `CONTENT: ${page.content}`,
  ].join('\n')).join('\n\n')
}

function buildRagPrompt({ personalityPrompt, userMessage, emotion, memory, searchResults, extractedContent }) {
  return [
    personalityPrompt,
    '',
    '--- USER MESSAGE ---',
    userMessage,
    '',
    '--- EMOTION ---',
    emotion,
    '',
    '--- MEMORY ---',
    formatMemory(memory),
    '',
    '--- WEB RESULTS ---',
    searchResults.map((result, index) => `${index + 1}. ${result.title} - ${result.link}`).join('\n') || 'No search results.',
    '',
    '--- EXTRACTED WEB CONTENT ---',
    formatSources(extractedContent),
    '',
    '--- RESPONSE RULES ---',
    'Answer clearly and conversationally.',
    'If web content was used, mention the most relevant sources by title.',
    'Keep the response useful, concise, and emotionally appropriate.',
  ].join('\n')
}

module.exports = { buildRagPrompt }

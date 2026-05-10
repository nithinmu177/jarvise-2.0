function detectCommand(message) {
  const text = message.toLowerCase().trim()

  const openPatterns = [
    ['youtube', 'youtube'],
    ['music', 'music'],
    ['spotify', 'spotify'],
    ['browser', 'browser'],
    ['chrome', 'chrome'],
    ['files', 'file_explorer'],
    ['file explorer', 'file_explorer'],
    ['terminal', 'terminal'],
    ['notepad', 'notepad'],
  ]

  if (text.startsWith('open ') || text.startsWith('launch ') || text.startsWith('start ')) {
    for (const [needle, target] of openPatterns) {
      if (text.includes(needle)) {
        return {
          type: 'command',
          action: 'open_app',
          target,
        }
      }
    }
  }

  if (text.includes('play music')) {
    return {
      type: 'command',
      action: 'play_media',
      target: 'music',
    }
  }

  return null
}

module.exports = { detectCommand }

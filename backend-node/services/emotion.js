function detectEmotion(message) {
  const text = message.toLowerCase()

  const happy = ['happy', 'excited', 'great', 'awesome', 'amazing', 'love', 'proud', 'joy']
  const sad = ['sad', 'upset', 'depressed', 'lonely', 'tired', 'hurt', 'cry', 'broken']
  const angry = ['angry', 'mad', 'furious', 'annoyed', 'hate', 'frustrated', 'irritated']

  if (happy.some((word) => text.includes(word))) return 'happy'
  if (sad.some((word) => text.includes(word))) return 'sad'
  if (angry.some((word) => text.includes(word))) return 'angry'
  return 'neutral'
}

module.exports = { detectEmotion }

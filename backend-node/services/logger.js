function serialize(args) {
  return args.map((arg) => (arg instanceof Error ? arg.stack : typeof arg === 'object' ? JSON.stringify(arg) : arg)).join(' ')
}

function log(level, ...args) {
  const line = `[${new Date().toISOString()}] [${level}] ${serialize(args)}`
  console.log(line)
}

module.exports = {
  info: (...args) => log('INFO', ...args),
  warn: (...args) => log('WARN', ...args),
  error: (...args) => log('ERROR', ...args),
  stream: {
    write: (message) => console.log(message.trim()),
  },
}

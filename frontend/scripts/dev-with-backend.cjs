const { spawn } = require('child_process')
const net = require('net')
const path = require('path')

const rootDir = path.resolve(__dirname, '..', '..')
const frontendDir = path.resolve(rootDir, 'frontend')
const backendDir = path.resolve(rootDir, 'backend')
const backendPython = path.resolve(backendDir, 'venv', 'Scripts', 'python.exe')
const viteBin = path.resolve(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js')

const BACKEND_PORT = Number(process.env.JARVIES_BACKEND_PORT || process.env.PORT || 8000)
const FRONTEND_PORT = Number(process.env.JARVIES_FRONTEND_PORT || 5173)
const OLLAMA_PORT = Number(process.env.OLLAMA_PORT || 11434)

const children = new Set()

function log(message) {
  console.log(`[Jarvies dev] ${message}`)
}

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port })
    socket.setTimeout(500)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
    socket.once('error', () => resolve(false))
  })
}

function spawnManaged(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: rootDir,
    stdio: 'inherit',
    windowsHide: false,
    ...options,
  })

  children.add(child)
  child.once('exit', () => children.delete(child))
  child.once('error', (error) => {
    children.delete(child)
    log(`${command} failed to start: ${error.message}`)
  })

  return child
}

async function waitForPort(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await isPortOpen(port)) {
      return true
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return isPortOpen(port)
}

async function ensureOllama() {
  if (await isPortOpen(OLLAMA_PORT)) {
    log(`Ollama already running on port ${OLLAMA_PORT}.`)
    return
  }

  log('Starting Ollama with `ollama serve`...')
  spawnManaged('ollama', ['serve'], { cwd: rootDir })
  if (!(await waitForPort(OLLAMA_PORT, 10000))) {
    log(`Ollama has not opened port ${OLLAMA_PORT} yet. Frontend will still start.`)
  }
}

async function ensureBackend() {
  if (await isPortOpen(BACKEND_PORT)) {
    log(`Backend already running on port ${BACKEND_PORT}.`)
    return
  }

  const command = require('fs').existsSync(backendPython) ? backendPython : 'python'
  log(`Starting backend on port ${BACKEND_PORT}...`)
  spawnManaged(command, ['main.py'], {
    cwd: backendDir,
    env: {
      ...process.env,
      JARVIES_ROOT: rootDir,
    },
  })
  if (!(await waitForPort(BACKEND_PORT, 15000))) {
    log(`Backend has not opened port ${BACKEND_PORT} yet. Check the backend console output.`)
  }
}

function startFrontend() {
  log(`Starting frontend on port ${FRONTEND_PORT}...`)
  const args = [
    viteBin,
    '--host',
    '127.0.0.1',
    '--port',
    String(FRONTEND_PORT),
    ...process.argv.slice(2),
  ]
  spawnManaged(process.execPath, args, { cwd: frontendDir })
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill()
    }
  }
}

process.once('SIGINT', () => {
  shutdown()
  process.exit(130)
})

process.once('SIGTERM', () => {
  shutdown()
  process.exit(143)
})

async function main() {
  await ensureOllama()
  await ensureBackend()
  startFrontend()
}

main().catch((error) => {
  console.error(error)
  shutdown()
  process.exit(1)
})

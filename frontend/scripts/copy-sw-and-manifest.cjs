/*
  Ensures PWA files are present in dist/ root.
  We intentionally avoid workbox-build (which caused node_modules resolution errors).
*/

const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const dist = path.resolve(root, 'dist')

function copyIfExists(from, to) {
  if (!fs.existsSync(from)) {
    console.warn(`[copy] Missing source: ${from}`)
    return
  }
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.copyFileSync(from, to)
  console.log(`[copy] ${path.relative(root, from)} -> ${path.relative(root, to)}`)
}

copyIfExists(path.join(root, 'sw.js'), path.join(dist, 'sw.js'))
copyIfExists(path.join(root, 'manifest.json'), path.join(dist, 'manifest.json'))

// Icons are referenced by /pwa-icon-192.png and /pwa-icon-512.png at root.
// Copy them only if they exist; otherwise the browser can still install but icons may be missing.
copyIfExists(path.join(root, 'pwa-icon-192.png'), path.join(dist, 'pwa-icon-192.png'))
copyIfExists(path.join(root, 'pwa-icon-512.png'), path.join(dist, 'pwa-icon-512.png'))


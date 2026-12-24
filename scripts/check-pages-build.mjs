// Checks a build meant for a sub-path: installable PWA, no root-relative file,
// and no secret key shipped to the browser.
// Usage: BASE_PATH=/MediaRank/ node scripts/check-pages-build.mjs [dist]
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const base = process.env.BASE_PATH ?? '/'
const dist = process.argv[2] ?? 'dist'
const problems = []
const check = (ok, message) => ok || problems.push(message)
const read = (file) => readFileSync(join(dist, file), 'utf8')
const inDist = (url) => url.startsWith(base) && existsSync(join(dist, url.slice(base.length)))

const html = read('index.html')
for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  check(inDist(url), `index.html: ${url} is not a file under ${base}`)
}
check(existsSync(join(dist, '404.html')) && read('404.html') === html, '404.html must copy index.html')
check(existsSync(join(dist, 'sw.js')), 'no service worker')

const manifest = JSON.parse(read('manifest.webmanifest'))
for (const key of ['id', 'start_url', 'scope']) {
  check(manifest[key] === base, `manifest ${key} is ${manifest[key]}, expected ${base}`)
}
for (const size of ['192x192', '512x512']) {
  check(manifest.icons.some((icon) => icon.sizes === size), `no ${size} icon`)
}
for (const icon of manifest.icons) {
  check(existsSync(join(dist, icon.src)), `missing icon ${icon.src}`)
}

for (const file of readdirSync(dist, { recursive: true })) {
  if (!/\.(js|html|json|css|map|webmanifest)$/.test(file)) continue
  const text = read(file)
  check(!/sb_secret_[\w-]{10,}|sbp_[A-Za-z0-9]{30,}/.test(text), `${file}: secret Supabase key`)
  for (const [, payload] of text.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)) {
    const { role } = JSON.parse(Buffer.from(payload, 'base64url').toString())
    check(role === 'anon', `${file}: key with role ${role}`)
  }
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`Build OK for ${base}`)

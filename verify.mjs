import puppeteer from 'puppeteer'

const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--window-size=1600,1000'] })
const page = await browser.newPage()
await page.setViewport({ width: 1600, height: 1000 })

const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2', timeout: 30000 })
await new Promise((r) => setTimeout(r, 1500))
await page.screenshot({ path: 'shot-1-initial.png' })

// Click "Run Simulation"
const clicked = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => /Run Simulation/i.test(b.textContent || ''))
  if (btn) { btn.click(); return true }
  return false
})
console.log('Run clicked:', clicked)

// Let agents stream
await new Promise((r) => setTimeout(r, 11000))
await page.screenshot({ path: 'shot-2-analyzing.png' })

// Try to apply critic fix
const applied = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => /Apply Critic/i.test(b.textContent || ''))
  if (btn) { btn.click(); return true }
  return false
})
console.log('Apply-fix clicked:', applied)
await new Promise((r) => setTimeout(r, 6000))
await page.screenshot({ path: 'shot-3-mitigated.png' })

// Sample some rendered text to confirm content
const sample = await page.evaluate(() => ({
  threat: document.body.innerText.includes('Threat Level'),
  atRisk: document.body.innerText.includes('At Risk'),
  agents: [...document.querySelectorAll('*')].some((e) => /Pathfinder|Sentinel|Adversary/.test(e.textContent || '')),
  zonesText: document.body.innerText.slice(0, 0),
}))

console.log('Sanity:', JSON.stringify(sample))
console.log('Console errors:', errors.length ? errors : 'NONE')
await browser.close()

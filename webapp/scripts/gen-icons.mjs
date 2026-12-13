// Regenerates every app icon in public/ from the glyph below. Edit the glyph here, never the PNGs.
// Usage (from webapp/): node scripts/gen-icons.mjs   — needs `playwright` resolvable (e.g. `npx -p playwright node ...`)
// and ImageMagick (`convert`) for favicon.ico.
import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"

const { chromium } = createRequire(import.meta.url)("playwright")

const GREEN = "#2b8a3e"
const GLYPH = `
  <path d="M144 362c-4-136 84-226 248-240 6 170-86 246-248 240z" fill="#fff"/>
  <path d="M172 334c46-60 100-112 172-160" fill="none" stroke="${GREEN}" stroke-width="14" stroke-linecap="round"/>
  <path d="M146 360l-32 32" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round"/>`

// rounded: transparent corners (purpose "any", favicons). Full bleed: maskable + apple-touch (the OS applies the mask).
// scale shrinks the glyph around the centre so it stays inside the maskable safe zone (80% circle).
const svg = ({ rounded, scale = 1 }) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${GREEN}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${GLYPH}
  </g>
</svg>
`

const out = "public/icons"
mkdirSync(out, { recursive: true })
writeFileSync(`${out}/icon.svg`, svg({ rounded: true }))

const targets = [
	["icon-192.png", 192, { rounded: true }],
	["icon-512.png", 512, { rounded: true }],
	["maskable-192.png", 192, { rounded: false, scale: 0.8 }],
	["maskable-512.png", 512, { rounded: false, scale: 0.8 }],
	["apple-touch-icon.png", 180, { rounded: false, scale: 0.9 }],
	["favicon-16.png", 16, { rounded: true }],
	["favicon-32.png", 32, { rounded: true }],
	["favicon-48.png", 48, { rounded: true }],
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, size, opts] of targets) {
	await page.setViewportSize({ width: size, height: size })
	const body = svg(opts).replace("<svg ", `<svg width="${size}" height="${size}" `)
	await page.setContent(`<html><body style="margin:0;background:transparent">${body}</body></html>`)
	await page.screenshot({ path: `${out}/${name}`, omitBackground: true })
}
await browser.close()

execFileSync("convert", [16, 32, 48].map((s) => `${out}/favicon-${s}.png`).concat("public/favicon.ico"))
for (const s of [16, 48]) execFileSync("rm", [`${out}/favicon-${s}.png`])
console.log("icons written to", out)

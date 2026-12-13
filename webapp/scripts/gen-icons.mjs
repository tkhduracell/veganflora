// Regenerates every app icon in public/ from scripts/icon-source.jpg (2048x2048, motif centred).
// Replace the source image to change the icon; never edit the PNGs.
// Usage (from webapp/): node scripts/gen-icons.mjs   — needs ImageMagick (`convert`).
import { execFileSync } from "node:child_process"
import { mkdirSync, rmSync } from "node:fs"

const SRC = "scripts/icon-source.jpg"
const BG = "#F4F0E5" // the source's cream; JPEG noise around it is flattened to this exact colour
const OUT = "public/icons"
mkdirSync(OUT, { recursive: true })

const convert = (...args) => execFileSync("convert", args.map(String))

// crop: centred square taken from the 2048 source. The motif is ~1360px tall, so 2048 keeps it inside the
// maskable safe zone (80% circle) and smaller crops make it fill more of the tile where no mask is applied.
// rounded: transparent rounded corners, for purpose "any" and favicons.
const icon = (name, size, { crop = 2048, rounded = false } = {}) => {
	const file = `${OUT}/${name}`
	convert(
		SRC,
		"-fuzz",
		"4%",
		"-fill",
		BG,
		"-opaque",
		BG,
		"-gravity",
		"center",
		"-crop",
		`${crop}x${crop}+0+0`,
		"+repage",
		"-filter",
		"Lanczos",
		"-resize",
		`${size}x${size}`,
		"-strip",
		file,
	)
	if (rounded) {
		const r = Math.round(size * 0.22)
		convert(
			file,
			"(",
			"-size",
			`${size}x${size}`,
			"xc:none",
			"-fill",
			"white",
			"-draw",
			`roundrectangle 0,0,${size - 1},${size - 1},${r},${r}`,
			")",
			"-alpha",
			"set",
			"-compose",
			"DstIn",
			"-composite",
			file,
		)
	}
	return file
}

icon("maskable-192.png", 192)
icon("maskable-512.png", 512)
icon("apple-touch-icon.png", 180) // iOS applies its own mask and ignores transparency
icon("icon-192.png", 192, { crop: 1700, rounded: true })
icon("icon-512.png", 512, { crop: 1700, rounded: true })
icon("favicon-32.png", 32, { crop: 1500, rounded: true })
const tiny = [16, 48].map((s) => icon(`favicon-${s}.png`, s, { crop: 1500, rounded: true }))

convert(`${OUT}/favicon-16.png`, `${OUT}/favicon-32.png`, `${OUT}/favicon-48.png`, "public/favicon.ico")
for (const f of tiny) rmSync(f)
console.log("icons written to", OUT)

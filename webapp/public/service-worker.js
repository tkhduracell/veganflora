// Offline app shell for Veganflora. Data offline is handled by Firestore's persistent cache, not here.
// The build version arrives as ?v=<git describe> (see src/main.ts), so every deploy installs a fresh
// worker and drops the previous caches.
const VERSION = new URL(self.location).searchParams.get("v") || "dev"
const CACHE = `veganflora-${VERSION}`
const SHELL = ["/", "/manifest.webmanifest", "/favicon.ico", "/icons/icon-192.png", "/splash/splash.webp"]
// Vue CLI emits content-hashed files under these folders, so a cached copy never goes stale.
const HASHED = /^\/(js|css|img|fonts)\//

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(SHELL))
			.then(() => self.skipWaiting()),
	)
})

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((k) => k.startsWith("veganflora-") && k !== CACHE).map((k) => caches.delete(k))),
			)
			.then(() => self.clients.claim()),
	)
})

self.addEventListener("fetch", (event) => {
	const { request } = event
	if (request.method !== "GET") return
	const url = new URL(request.url)
	// Firestore, Auth, Functions, Storage and other origins go straight to the network.
	if (url.origin !== self.location.origin || url.pathname.startsWith("/__/")) return

	if (request.mode === "navigate") {
		// Network first so a deploy shows up at once; the cached shell when offline (SPA, so any route is "/").
		event.respondWith(
			fetch(request)
				.then((response) => {
					if (response.ok) {
						const copy = response.clone()
						caches.open(CACHE).then((cache) => cache.put("/", copy))
					}
					return response
				})
				.catch(() => caches.match("/")),
		)
		return
	}

	if (HASHED.test(url.pathname) || /^\/(icons|splash)\//.test(url.pathname)) {
		event.respondWith(
			caches.match(request).then(
				(hit) =>
					hit ||
					fetch(request).then((response) => {
						if (response.ok) {
							const copy = response.clone()
							caches.open(CACHE).then((cache) => cache.put(request, copy))
						}
						return response
					}),
			),
		)
	}
})

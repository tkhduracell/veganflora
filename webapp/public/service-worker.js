// Offline app shell for Veganflora. Data offline is handled by Firestore's persistent cache, not here.
// The build stamps the version over __BUILD_VERSION__ (vue.config.js), so every deploy changes this
// file's bytes: the browser installs the new worker, which drops the previous cache.
const CACHE = "veganflora-__BUILD_VERSION__"
const SHELL = ["/manifest.webmanifest", "/favicon.ico", "/icons/icon-192.png", "/splash/splash.webp"]
// Content-hashed Vue CLI output (immutable header in firebase.json), plus icons and splash, which only
// change with a deploy (and a deploy changes CACHE). Served cache-first.
const CACHE_FIRST = /^\/(js|css|img|fonts|icons|splash)\//

const isHtml = (response) => (response.headers.get("Content-Type") || "").includes("text/html")

// Puts a good response in the cache. `wanted` rejects the SPA fallback: Firebase rewrites any unknown path
// to index.html with 200, which must never be stored as a script or as some other path.
const store = (event, key, wanted) => (response) => {
	if (response.ok && wanted(response)) {
		const copy = response.clone()
		event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)))
	}
	return response
}

// The bundles index.html loads; caching them at install is what makes the first visit work offline.
const bundlesOf = (html) => [...html.matchAll(/(?:src|href)="(\/(?:js|css)\/[^"]+)"/g)].map((m) => m[1])

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches.open(CACHE).then(async (cache) => {
			const index = await fetch("/", { cache: "reload" })
			if (!index.ok) throw new Error(`index.html: ${index.status}`)
			const html = await index.clone().text()
			await cache.put("/", index)
			const urls = [...SHELL, ...bundlesOf(html)]
			await cache.addAll(urls.map((url) => new Request(url, { cache: "reload" })))
			await self.skipWaiting()
		}),
	)
})

self.addEventListener("activate", (event) => {
	event.waitUntil(
		Promise.all([
			self.registration.navigationPreload?.enable(),
			caches
				.keys()
				.then((keys) =>
					Promise.all(keys.filter((k) => k.startsWith("veganflora-") && k !== CACHE).map((k) => caches.delete(k))),
				),
		]).then(() => self.clients.claim()),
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
		// Only HTML is stored as "/": opening an icon or the manifest in a tab is a navigation too.
		event.respondWith(
			Promise.resolve(event.preloadResponse)
				.then((preloaded) => preloaded || fetch(request))
				.then(store(event, "/", isHtml))
				.catch(() => caches.match("/", { cacheName: CACHE })),
		)
		return
	}

	if (CACHE_FIRST.test(url.pathname)) {
		event.respondWith(
			caches
				.match(request, { cacheName: CACHE })
				.then((hit) => hit || fetch(request).then(store(event, request, (r) => !isHtml(r)))),
		)
	}
})

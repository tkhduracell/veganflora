// Offline app shell for Veganflora. Data offline is handled by Firestore's persistent cache, not here.
// The build stamps the git version over __BUILD_VERSION__ (vue.config.js), so every deploy changes this
// file's bytes: the browser installs the new worker, which drops the previous cache.
const CACHE = "veganflora-__BUILD_VERSION__"
const SHELL = ["/", "/manifest.webmanifest", "/favicon.ico", "/icons/icon-192.png"]
// Content-hashed Vue CLI output (keep in step with the immutable header in firebase.json), plus icons and
// splash, which only change with a deploy. Served cache-first.
const CACHE_FIRST = /^\/(js|css|img|fonts|icons|splash)\//

const store = (key) => (response) => {
	if (response.ok) {
		const copy = response.clone()
		caches.open(CACHE).then((cache) => cache.put(key, copy))
	}
	return response
}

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
		event.respondWith(
			Promise.resolve(event.preloadResponse)
				.then((preloaded) => preloaded || fetch(request))
				.then(store("/"))
				.catch(() => caches.match("/", { cacheName: CACHE })),
		)
		return
	}

	if (CACHE_FIRST.test(url.pathname)) {
		event.respondWith(
			caches.match(request, { cacheName: CACHE }).then((hit) => hit || fetch(request).then(store(request))),
		)
	}
})

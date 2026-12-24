// Keeps the whole game on the device, so that it opens without internet.
// FILES is filled in by site_page.py: every file with the fingerprint (SHA-256) of its content.
// A new version downloads only the files that changed, checks them, and is used the next time the
// game is opened. A download that is cut or mixed up changes nothing: the old version stays.
const FILES = {
	"app.json": "99b4bac47c8b5cc2847a85f37a8880bab835170fb581fda0ec931109cff3b6ce",
	"boot.js": "a0e8e31007a101374690bb98099f389568259cf1d8ae229a1dff93f90098a130",
	"index.apple-touch-icon.png": "ed5df06cdc54b3f0f5643ee811e51151334e7d37ee420b7a1090a66b0efa362a",
	"index.audio.position.worklet.js": "9563a71ccf01e408b2ca37f5a0c9945a49f03c24971c3c7b88bc0c8f047a74a9",
	"index.audio.worklet.js": "5b476a9c9ce642c0ee4256436d1bc31d9c38f868aca0f9a8e2a57c18d2dec2a3",
	"index.html": "b85ea70b8b332a72cd2f3b8368a02947409d21d208bf1bc7d62cb296ea204a0e",
	"index.icon-192.png": "970ffed5d33048c5b15657b9c425091215efbc04cfd066281d8c2446c1141844",
	"index.icon.png": "942cf65193b0504f01f8c955b588b5f3c113a6d392813b0ae509aecb78326666",
	"index.js": "c430d0e8fbfdbb756b1809ef7b5bb5a3131325ed100bd23c8ff9f353129bbd16",
	"index.pck": "ca09b398ba720202dafb2096e70eaedf7854843f1049455625fbe5a6c5745695",
	"index.wasm": "ff9a6dd128625680e56144c68144397c3ae8118f7b4af23ade85e5adee4446e0",
	"shell.js": "5fc22a249fbd27802a3b64d837e8683fae50e52b13bcb4e05b68f1b6f33a8690"
};
const STORE = "sky-machines-files";
const ASIDE = "sky-machines-aside"; // what the page has just downloaded, see shell.js

const keyOf = (name) => `${name}?v=${FILES[name]}`;

async function printOf(response) {
	const digest = await crypto.subtle.digest("SHA-256", await response.clone().arrayBuffer());
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function keep(store, name) {
	const key = keyOf(name);
	if (await store.match(key)) return;
	// the page has just loaded most files, so they are not downloaded twice
	let response = await (await caches.open(ASIDE)).match(name) || await fetch(name, { cache: "force-cache" }).catch(() => null);
	if (!response || !response.ok || await printOf(response) !== FILES[name]) response = await fetch(key, { cache: "no-cache" });
	if (!response.ok) throw new Error(`${name}: ${response.status}`);
	if (await printOf(response) !== FILES[name]) throw new Error(`${name} is not the expected version yet`);
	await store.put(key, response);
}

self.addEventListener("install", (event) => {
	event.waitUntil((async () => {
		const store = await caches.open(STORE);
		// one after the other: all of them at once is too much memory for a telephone that is just starting the game
		for (const name of Object.keys(FILES)) await keep(store, name);
		await caches.delete(ASIDE);
		await self.skipWaiting();
	})());
});

self.addEventListener("activate", (event) => {
	event.waitUntil((async () => {
		const wanted = new Set(Object.keys(FILES).map((name) => new URL(keyOf(name), self.location).href));
		const store = await caches.open(STORE);
		for (const request of await store.keys()) if (!wanted.has(request.url)) await store.delete(request);
	})());
});

function restored(event, work) {
	try { event.waitUntil(work); } catch { /* the page is already gone */ }
}

self.addEventListener("fetch", (event) => {
	const url = new URL(event.request.url);
	const folder = new URL("./", self.location);
	if (event.request.method !== "GET" || url.origin !== folder.origin || !url.pathname.startsWith(folder.pathname)) return;
	const name = url.pathname.slice(folder.pathname.length) || "index.html";
	if (!Object.hasOwn(FILES, name)) return;
	event.respondWith((async () => {
		const store = await caches.open(STORE);
		const kept = await store.match(keyOf(name));
		if (kept) return kept;
		// the other games at this web address may have cleared the files: keep this one again
		restored(event, keep(store, name).catch(() => {}));
		return fetch(event.request);
	})());
});

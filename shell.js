// Loaded before the game: catches Chrome's offer to install the game as an app, keeps the game on the device for playing
// without internet (offline_worker.js), and notices when a new version has been stored. The game reads this through
// src/ui/web_app.gd. The same way as in Elf Hockey.
// The two big files are put aside while the page loads them, so that they are not downloaded a second time to be kept.
(() => {
	const worker = navigator.serviceWorker;
	if (!worker || worker.controller || !window.caches) return;
	const real = window.fetch;
	window.fetch = async (what, how) => {
		const response = await real(what, how);
		const name = String(what && what.url || what).split("?")[0].split("/").pop();
		if (response.ok && /^index\.(wasm|pck)$/.test(name)) {
			const copy = response.clone();
			caches.open("sky-machines-aside").then((store) => store.put(name, copy)).catch(() => {});
		}
		return response;
	};
})();

// The engine first builds every 3D shader for all kinds of lamps, and only then the one it draws with. The game has suns
// alone; without the lamps each of those is built much faster, and the start with it. A lamp in the game (OmniLight3D,
// SpotLight3D, AreaLight3D) would stay dark on the web: take its word out here first.
(() => {
	const gl = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
	if (!gl) return;
	const give = gl.shaderSource;
	const none = ["LIGHT_OMNI", "LIGHT_SPOT", "LIGHT_AREA", "LIGHTMAP"].map((lamp) => `#define DISABLE_${lamp}\n`).join("");
	gl.shaderSource = function (shader, text) {
		// the first line has to stay the first: #version
		if (text.includes("DISABLE_LIGHT_AREA")) text = text.replace("\n", "\n" + none);
		give.call(this, shader, text);
	};
})();

// After every picture the engine asks the graphics card whether SCISSOR_TEST is on, and the browser then waits until the
// card has done everything before it. It was the engine itself that switched it on or off, so the answer is remembered.
(() => {
	const gl = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
	if (!gl) return;
	const { enable, disable, getParameter } = gl;
	const SCISSOR_TEST = 0x0C11;
	const cuts = new WeakMap(); // for each canvas, once it was switched
	gl.enable = function (what) {
		if (what === SCISSOR_TEST) cuts.set(this, true);
		enable.call(this, what);
	};
	gl.disable = function (what) {
		if (what === SCISSOR_TEST) cuts.set(this, false);
		disable.call(this, what);
	};
	gl.getParameter = function (what) {
		return what === SCISSOR_TEST && cuts.has(this) ? cuts.get(this) : getParameter.call(this, what);
	};
})();

window.skyMachines = (() => {
	let offer = null;
	let fresh = false;
	let done = false;
	let waited = false;
	addEventListener("beforeinstallprompt", (event) => {
		event.preventDefault(); // the button in the game asks, instead of a banner over it
		offer = event;
	});
	addEventListener("appinstalled", () => { offer = null; done = true; });
	setTimeout(() => { waited = true; }, 5000); // Chrome makes its offer soon after the start, or not at all
	const worker = navigator.serviceWorker;
	if (worker) {
		// a page that already had a stored version gets the new one with a reload
		if (worker.controller) worker.addEventListener("controllerchange", () => { fresh = true; });
		worker.register("worker.js").catch(() => {});
		// looks for a new version when coming back to the app; without internet nothing happens
		document.addEventListener("visibilitychange", () => {
			if (!document.hidden) worker.getRegistration().then((r) => r && r.update()).catch(() => {});
		});
	}
	const asApp = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches
		// the page itself takes the whole screen at the first tap: that is no app yet
		|| (matchMedia("(display-mode: fullscreen)").matches && !document.fullscreenElement);
	const apple = /iPhone|iPad|iPod/.test(navigator.userAgent)
		|| (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
	// The browser may throw away what a page stored when the device is full: ask it to keep the stars.
	if (("onbeforeinstallprompt" in window || apple) && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
	return {
		// "ready": install() opens the browser's own question; "apple": only the Share menu can; "menu": the browser
		// can install but makes no offer now (it was closed before, or the game is installed): its own menu still can;
		// "": nothing to offer
		state: () => {
			if (offer) return "ready"; // first of all, as in Elf Hockey: also when the browser fills the whole screen
			if (asApp() || done) return "";
			if (apple) return "apple";
			return waited && "onbeforeinstallprompt" in window ? "menu" : "";
		},
		install: () => {
			if (!offer) return;
			const asked = offer;
			offer = null; // each offer can be used once
			asked.prompt();
		},
		fresh: () => fresh,
		reload: () => location.reload(),
	};
})();

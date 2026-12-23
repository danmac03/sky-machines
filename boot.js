(function () {
	const config = {"args":[],"canvasResizePolicy":2,"emscriptenPoolSize":8,"ensureCrossOriginIsolationHeaders":false,"executable":"index","experimentalVK":false,"fileSizes":{"index.pck":2747200,"index.wasm":32012415},"focusCanvas":true,"gdextensionLibs":[],"godotPoolSize":4};
	const french = /^fr/i.test(navigator.language || "");
	const part = (id) => document.getElementById(id);
	document.documentElement.lang = french ? "fr" : "en";
	part("name").textContent = french ? "Les machines du ciel" : "Sky Machines";
	const trouble = (error) => {
		console.error(error);
		part("trouble").style.display = "block";
		part("trouble").textContent = french ? "Oups! Le jeu n'a pas pu s'ouvrir." : "Oops! The game could not open.";
	};
	// the game asks for the whole screen at the first tap; then it is held on its side (an iPhone allows neither)
	document.addEventListener("fullscreenchange", () => {
		if (document.fullscreenElement && screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(() => {});
	});
	const missing = Engine.getMissingFeatures({ threads: false });
	if (missing.length) { trouble(missing.join(" ")); return; }
	new Engine(config).startGame({
		onProgress: (now, all) => { if (all > 0) part("done").style.transform = `translateX(${Math.min(now / all, 1) * 100 - 100}%)`; },
	}).then(() => {
		part("loading").classList.add("over");
		setTimeout(() => part("loading").remove(), 600);
	}, trouble);
}());

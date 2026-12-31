// The app makes this page as tall as what it holds, and scrolls the panel when the rail has less room. The menu must not
// scroll away from the tree, and the page cannot ask the app how much of it is in sight: it makes itself longer for a
// moment, with nothing in the added part, and reads what is left in sight.
// under this width the app draws its phone layout, where the page round the panel scrolls
const PHONE = 960;
const px = (n) => n + "px";

export function roomOf(root, seat) {
	const body = document.body, foot = parseFloat(getComputedStyle(root).getPropertyValue("--space-4")) || 16;
	let known = 0, cut = false, asked = 0, timer = 0, last = 0, eye = null, gone = false;
	const phone = () => (outerWidth || screen.width) < PHONE;
	function done(high) {
		const was = asked;
		asked = 0;
		body.style.minHeight = "";
		if (!high) return;
		cut = high < was - 1;
		known = Math.floor(high) - foot;
		seat();
	}
	// The app follows a changed height a few frames later, so nothing is read before the page has the height it asked for.
// What is in sight can be a frame behind: two readings must agree.
	const grown = () => innerHeight >= asked - 1;
	function read(before) {
		if (eye) eye.disconnect();
		eye = new IntersectionObserver((l) => {
			eye.disconnect();
			eye = null;
			const high = l[l.length - 1].intersectionRect.height;
			if (gone || !grown()) return;
			if (high === before) done(high);
			else timer = setTimeout(read, 50, high);
		});
		eye.observe(body);
	}
	function wait() {
		clearTimeout(timer);
		if (asked && grown()) timer = setTimeout(read, 50);
	}
	addEventListener("resize", wait);
	function measure(high) {
		if (gone || phone()) return;
		const goal = Math.ceil(high + foot);
		if (goal <= asked) return;
		asked = goal;
		last = performance.now();
		body.style.minHeight = px(goal);
		wait();
	}
	return {
		phone,
		within(high) {
			if (phone()) return high;
			if (!cut && high > known) measure(high);
			return cut ? known : Math.max(known, high);
		},
		hand: () => Math.min(760, Math.max(440, Math.round((outerHeight || screen.height) * 0.68))),
		again(high, sure) {
			if (performance.now() - last > 300 && (sure || (cut && known < high))) measure(high);
		},
		end() {
			gone = true;
			removeEventListener("resize", wait);
			clearTimeout(timer);
			if (eye) eye.disconnect();
			body.style.minHeight = "";
		},
	};
}

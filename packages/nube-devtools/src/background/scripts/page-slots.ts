/**
 * Injected into the inspected page's MAIN world to point at the places the
 * page offers as slots.
 *
 * Each function is serialized by `executeScript` without its scope, so none
 * of them may reference anything declared outside its own body.
 */

/** A slot on the page; `pick` narrows a repeatable slot to one instance. */
export type NubeSDKSlotTarget = { slot: string; pick: string | null };

/**
 * Draws an overlay over the elements of `targets`, or clears it when the
 * list is empty. A slot is found by the placeholder the page leaves for it
 * and by the host the SDK mounts; an empty placeholder has no height, so it
 * is drawn as a line. Drawn in the colors of the "Show slots" labels.
 */
export const highlightSlots = (
	targets: NubeSDKSlotTarget[],
	title: string,
): boolean => {
	// Shared with the components overlay, so one always replaces the other.
	const OVERLAY_ID = "nube-devtools-highlight";
	const MAX_BOXES = 60;
	const MIN_HEIGHT = 3;

	document.getElementById(OVERLAY_ID)?.remove();
	// Stops the scroll tracking of the overlay being replaced.
	const page = window as { __nubeDevtoolsHighlight?: AbortController };
	page.__nubeDevtoolsHighlight?.abort();
	page.__nubeDevtoolsHighlight = undefined;
	if (targets.length === 0) return true;

	const picked: Element[] = [];
	for (const { slot, pick } of targets) {
		let matches: NodeListOf<Element>;
		try {
			const name = CSS.escape(slot);
			matches = document.querySelectorAll(
				`[data-nubesdk-slot="${name}"], [data-slot="${name}"]`,
			);
		} catch {
			continue;
		}

		for (const element of matches) {
			if (picked.length >= MAX_BOXES) break;
			if (
				pick !== null &&
				element
					.closest("[data-nubesdk-slot-pick]")
					?.getAttribute("data-nubesdk-slot-pick") !== pick
			) {
				continue;
			}
			if (element.getClientRects().length === 0) continue;
			if (picked.some((outlined) => outlined.contains(element))) continue;
			picked.push(element);
		}
	}

	if (picked.length === 0) return false;

	const overlay = document.createElement("div");
	overlay.id = OVERLAY_ID;
	overlay.style.position = "fixed";
	overlay.style.inset = "0";
	overlay.style.pointerEvents = "none";
	overlay.style.zIndex = "2147483647";

	// The colors of the "Show slots" labels.
	const BLUE = "#2196f3";
	const DARK_BLUE = "#1565c0";
	const LIGHT_BLUE = "#e3f2fd";

	const boxes = picked.map((element, index) => {
		const box = document.createElement("div");
		box.style.position = "absolute";
		box.style.boxSizing = "border-box";
		overlay.appendChild(box);

		// One label is enough to say what is outlined.
		if (index !== 0) return { element, box, label: null };

		const label = document.createElement("div");
		label.style.position = "absolute";
		label.style.left = "0";
		label.style.backgroundColor = LIGHT_BLUE;
		label.style.color = DARK_BLUE;
		label.style.border = `1px solid ${BLUE}`;
		label.style.padding = "4px 8px";
		label.style.borderRadius = "4px";
		label.style.boxShadow = "0 2px 8px rgba(21, 101, 192, 0.35)";
		label.style.whiteSpace = "nowrap";
		label.style.fontFamily = "monospace";
		label.style.fontSize = "12px";
		label.style.lineHeight = "1.3";

		const name = document.createElement("strong");
		name.textContent = title;
		label.appendChild(name);

		const rect = element.getBoundingClientRect();
		const size =
			rect.height < MIN_HEIGHT
				? "empty"
				: `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
		const count = picked.length > 1 ? ` · ${picked.length} places` : "";
		label.append(` ${size}${count}`);

		box.appendChild(label);
		return { element, box, label };
	});

	const place = () => {
		for (const { element, box, label } of boxes) {
			const rect = element.getBoundingClientRect();
			const isEmpty = rect.height < MIN_HEIGHT;

			box.style.top = `${rect.top}px`;
			box.style.left = `${rect.left}px`;
			box.style.width = `${rect.width}px`;
			box.style.height = `${Math.max(rect.height, MIN_HEIGHT)}px`;
			box.style.border = isEmpty ? "none" : `1px dashed ${BLUE}`;
			box.style.backgroundColor = isEmpty ? BLUE : "rgba(33, 150, 243, 0.15)";

			if (!label) continue;
			// Below the element, unless that falls off the viewport.
			const above = rect.bottom + 32 > window.innerHeight && rect.top > 32;
			label.style.top = above ? "" : "calc(100% + 4px)";
			label.style.bottom = above ? "calc(100% + 4px)" : "";
		}
	};
	place();

	// The boxes are fixed to the viewport, so they follow the page as it
	// scrolls (the panel scrolls it to a slot) until the overlay is replaced
	// or cleared, here or by the components overlay.
	const tracking = new AbortController();
	page.__nubeDevtoolsHighlight = tracking;
	window.addEventListener("scroll", place, {
		capture: true,
		signal: tracking.signal,
	});

	document.body.appendChild(overlay);
	return true;
};

/** Scrolls the first place of `targets` that is on the page into view. */
export const scrollToSlot = (targets: NubeSDKSlotTarget[]): boolean => {
	for (const { slot, pick } of targets) {
		let matches: NodeListOf<Element>;
		try {
			const name = CSS.escape(slot);
			matches = document.querySelectorAll(
				`[data-nubesdk-slot="${name}"], [data-slot="${name}"]`,
			);
		} catch {
			continue;
		}

		for (const element of matches) {
			if (
				pick !== null &&
				element
					.closest("[data-nubesdk-slot-pick]")
					?.getAttribute("data-nubesdk-slot-pick") !== pick
			) {
				continue;
			}
			if (element.getClientRects().length === 0) continue;
			element.scrollIntoView({ behavior: "smooth", block: "center" });
			return true;
		}
	}
	return false;
};

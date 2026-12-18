/** Points at the page's slots on the inspected page, from the panel. */
import {
	type NubeSDKSlotTarget,
	highlightSlots,
	scrollToSlot,
} from "@/background/scripts";

export type { NubeSDKSlotTarget as SlotTarget };

function inspectedTabId(): number | null {
	const tabId = chrome.devtools?.inspectedWindow?.tabId;
	return typeof tabId === "number" ? tabId : null;
}

/** Outlines `targets` on the page; an empty list clears the outline. */
export async function highlightPageSlots(
	targets: NubeSDKSlotTarget[],
	title = "",
): Promise<void> {
	const tabId = inspectedTabId();
	if (tabId === null) return;

	try {
		await chrome.scripting.executeScript({
			target: { tabId },
			world: "MAIN",
			func: highlightSlots,
			args: [targets, title],
		});
	} catch {
		// Nothing to outline on a page that cannot be scripted.
	}
}

/** Scrolls the page to the first of `targets` it has. */
export async function scrollToPageSlot(
	targets: NubeSDKSlotTarget[],
): Promise<boolean> {
	const tabId = inspectedTabId();
	if (tabId === null) return false;

	try {
		const results = await chrome.scripting.executeScript({
			target: { tabId },
			world: "MAIN",
			func: scrollToSlot,
			args: [targets],
		});
		return results?.[0]?.result === true;
	} catch {
		return false;
	}
}

/** Selects the first of `targets` the page has in the Elements panel. */
export function inspectPageSlot(
	targets: NubeSDKSlotTarget[],
): Promise<boolean> {
	// The names come from the page, so they go in as a JSON literal, never as
	// code.
	const expression = `(() => {
		for (const { slot, pick } of ${JSON.stringify(targets)}) {
			const name = CSS.escape(slot);
			const matches = document.querySelectorAll(
				'[data-nubesdk-slot="' + name + '"], [data-slot="' + name + '"]',
			);
			for (const el of matches) {
				if (
					pick !== null &&
					el.closest("[data-nubesdk-slot-pick]")?.getAttribute("data-nubesdk-slot-pick") !== pick
				) continue;
				if (el.getClientRects().length === 0) continue;
				inspect(el);
				return true;
			}
		}
		return false;
	})()`;

	return new Promise((resolve) => {
		chrome.devtools.inspectedWindow.eval(expression, (result, exception) => {
			resolve(!exception && result === true);
		});
	});
}

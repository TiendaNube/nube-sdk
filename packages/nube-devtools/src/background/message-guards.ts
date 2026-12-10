import type { NubeSDKState } from "./types";

/**
 * Checks on what reaches the service worker's `onMessage`. The content script
 * shares that channel with the extension's own pages but runs inside every
 * web page's process, so a message from it is only as trustworthy as that
 * page.
 */

/**
 * Whether the message comes from one of the extension's own pages (the
 * devtools panel, the popup), not from the content script: a content script's
 * `origin` is its page's.
 */
export function isFromExtensionPage(
	sender: chrome.runtime.MessageSender,
	extensionId: string,
): boolean {
	return (
		sender.id === extensionId &&
		sender.origin === `chrome-extension://${extensionId}`
	);
}

export function isPlainObject(
	value: unknown,
): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isTabId(value: unknown): value is number {
	return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export type ReplayEventPayload = {
	tabId: number;
	appId: string;
	event: string;
	state: NubeSDKState;
};

/** The replay request when it has the shape the panel sends, else `null`. */
export function parseReplayEventPayload(
	payload: unknown,
): ReplayEventPayload | null {
	if (
		!isPlainObject(payload) ||
		!isTabId(payload.tabId) ||
		typeof payload.appId !== "string" ||
		typeof payload.event !== "string" ||
		!isPlainObject(payload.state)
	) {
		return null;
	}
	return {
		tabId: payload.tabId,
		appId: payload.appId,
		event: payload.event,
		state: payload.state as NubeSDKState,
	};
}

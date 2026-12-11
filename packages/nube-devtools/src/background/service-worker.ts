import { APPLY_SETTINGS_ACTION } from "../utils/settings";
import {
	isFromExtensionPage,
	isPlainObject,
	isTabId,
	parseReplayEventPayload,
} from "./message-guards";
import {
	handleDevToolsEvents,
	handleDevToolsResendEvent,
	handleDevToolsVerifyNubeSdkStatus,
} from "./nube-dev-tools";
import { applySettings, ensureSettingsRules } from "./settings-rules";

chrome.scripting
	.registerContentScripts([
		{
			id: "nube-devtools-extension-flag",
			matches: ["http://*/*", "https://*/*"],
			js: ["inject-extension-flag.js"],
			runAt: "document_start",
			world: "MAIN",
		},
	])
	.catch(() => {
		// Already registered (e.g. service worker restart) — safe to ignore.
	});

// Registered on its own so an existing registration of the flag script (the
// call above rejects as a whole when any id already exists) cannot keep it
// from being added.
chrome.scripting
	.registerContentScripts([
		{
			id: "nube-devtools-performance-monitor",
			matches: ["http://*/*", "https://*/*"],
			js: ["inject-performance-monitor.js"],
			runAt: "document_start",
			world: "MAIN",
		},
	])
	.catch(() => {
		// Already registered (e.g. service worker restart) — safe to ignore.
	});

// Hands the Auto-Slots tab's overrides to the auto-slots engine; on its own
// for the same reason as the performance monitor above.
chrome.scripting
	.registerContentScripts([
		{
			id: "nube-devtools-auto-slot-overrides",
			matches: ["http://*/*", "https://*/*"],
			js: ["inject-auto-slot-overrides.js"],
			runAt: "document_start",
			world: "MAIN",
		},
	])
	.catch(() => {
		// Already registered (e.g. service worker restart) — safe to ignore.
	});

// Own call for the same reason. A no-op unless the Components page's "Show
// slots" toggle is on.
chrome.scripting
	.registerContentScripts([
		{
			id: "nube-devtools-show-slots",
			matches: ["http://*/*", "https://*/*"],
			js: ["inject-show-slots.js"],
			runAt: "document_start",
			world: "MAIN",
		},
	])
	.catch(() => {
		// Already registered (e.g. service worker restart) — safe to ignore.
	});

chrome.runtime.onInstalled.addListener(ensureSettingsRules);
chrome.runtime.onStartup.addListener(ensureSettingsRules);
ensureSettingsRules();

function updateExtensionBadge(connected: boolean) {
	if (connected) {
		chrome.action.setBadgeText({ text: "1" });
		chrome.action.setBadgeBackgroundColor({ color: "#166534" });
		chrome.action.setBadgeTextColor({ color: "#ffffff" });
	} else {
		chrome.action.setBadgeText({ text: "" });
	}
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
	// `onMessage` only delivers the extension's own messages; checked anyway so
	// the listener does not depend on it.
	if (sender.id !== chrome.runtime.id || !isPlainObject(message)) {
		return false;
	}
	const payload: unknown = message.payload;

	if (message.action === "nube-devtools-app-server-status") {
		updateExtensionBadge(isPlainObject(payload) && payload.connected === true);
		return false;
	}

	if (message.action === "nube-devtools-monitor-events") {
		if (sender.tab?.id !== undefined) {
			handleDevToolsEvents({
				tabId: sender.tab.id,
			});
		}
		return true;
	}

	// Everything below acts on a tab named in the payload or changes the
	// network rules: for the extension's own pages only, never the content
	// script.
	if (!isFromExtensionPage(sender, chrome.runtime.id)) {
		return false;
	}

	if (message.action === "nube-devtools-check-nube-status") {
		if (!isPlainObject(payload) || !isTabId(payload.tabId)) {
			return false;
		}
		handleDevToolsVerifyNubeSdkStatus({
			sendResponse,
			tabId: payload.tabId,
		});
		return true;
	}

	if (message.action === APPLY_SETTINGS_ACTION) {
		applySettings(payload).then(
			(settings) => sendResponse({ settings }),
			(error) => sendResponse({ error: String(error) }),
		);
		return true;
	}

	if (message.action === "nube-devtools-replay-event") {
		const request = parseReplayEventPayload(payload);
		if (!request) {
			sendResponse({ status: false });
			return false;
		}
		handleDevToolsResendEvent(sendResponse, request);
		return true;
	}

	return false;
});

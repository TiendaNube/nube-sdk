import { SAVE_SETTINGS_ACTION } from "../utils/settings";
import {
	handleDevToolsEvents,
	handleDevToolsResendEvent,
	handleDevToolsVerifyNubeSdkStatus,
} from "./nube-dev-tools";
import { saveSettings, syncSettingsRules } from "./settings-rules";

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

// Wrapped: the listeners receive event details, which are not settings.
chrome.runtime.onInstalled.addListener(() => syncSettingsRules());
chrome.runtime.onStartup.addListener(() => syncSettingsRules());
syncSettingsRules();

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
	if (message.action === "nube-devtools-app-server-status") {
		updateExtensionBadge(message.payload?.connected === true);
		return false;
	}

	if (message.action === "nube-devtools-check-nube-status") {
		handleDevToolsVerifyNubeSdkStatus({
			sendResponse,
			tabId: message.payload.tabId,
		});
		return true;
	}

	if (message.action === "nube-devtools-monitor-events") {
		if (sender.tab?.id !== undefined) {
			handleDevToolsEvents({
				tabId: sender.tab.id,
			});
		}
		return true;
	}

	if (message.action === SAVE_SETTINGS_ACTION) {
		saveSettings(message.payload).then(
			(settings) => sendResponse({ settings }),
			(error) => sendResponse({ error: String(error) }),
		);
		return true;
	}

	if (message.action === "nube-devtools-replay-event") {
		handleDevToolsResendEvent(sendResponse, message.payload);
		return true;
	}
});

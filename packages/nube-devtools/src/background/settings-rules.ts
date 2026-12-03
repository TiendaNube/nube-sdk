import {
	DEFAULT_SETTINGS,
	type DevToolsSettings,
	isValidSdkUrl,
	normalizeSettings,
} from "../utils/settings";

export const DEVTOOLS_HEADER_NAME = "X-Nube-Devtools";
export const AUTO_SLOTS_HEADER_NAME = "X-Nube-AutoSlots";
const HEADER_VALUE = "true";

// Rule 1 sends X-Nube-Devtools on every page load, whatever the settings, and
// X-Nube-AutoSlots when that setting is on.
const HEADERS_RULE_ID = 1;
const SDK_URL_REDIRECT_RULE_ID = 2;
const SDK_URL_TARGET_RULE_ID = 3;
const SETTINGS_RULE_IDS = [
	HEADERS_RULE_ID,
	SDK_URL_REDIRECT_RULE_ID,
	SDK_URL_TARGET_RULE_ID,
];

/** The vanilla-adapter bundles stores load from the SDK CDN, in any version or variant. */
export const SDK_ADAPTER_URL_REGEX =
	"^https://nsk-cdn-static\\.tiendanube\\.com/vanilla-adapter-[^/]+\\.min\\.js$";

function escapeRegex(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The network rules that apply the settings. */
export function buildSettingsRules(
	settings: DevToolsSettings,
): chrome.declarativeNetRequest.Rule[] {
	const { HeaderOperation, ResourceType, RuleActionType } =
		chrome.declarativeNetRequest;
	const requestHeaders: chrome.declarativeNetRequest.ModifyHeaderInfo[] = [
		{
			header: DEVTOOLS_HEADER_NAME,
			operation: HeaderOperation.SET,
			value: HEADER_VALUE,
		},
	];
	if (settings.forceSdkAutoSlots) {
		requestHeaders.push({
			header: AUTO_SLOTS_HEADER_NAME,
			operation: HeaderOperation.SET,
			value: HEADER_VALUE,
		});
	}

	const rules: chrome.declarativeNetRequest.Rule[] = [
		{
			id: HEADERS_RULE_ID,
			priority: 1,
			action: {
				type: RuleActionType.MODIFY_HEADERS,
				requestHeaders,
			},
			condition: {
				urlFilter: "*",
				resourceTypes: [ResourceType.MAIN_FRAME],
			},
		},
	];

	if (settings.forceSdkFromUrl && isValidSdkUrl(settings.sdkUrl)) {
		rules.push({
			id: SDK_URL_REDIRECT_RULE_ID,
			priority: 1,
			action: {
				type: RuleActionType.REDIRECT,
				redirect: { url: settings.sdkUrl },
			},
			condition: {
				regexFilter: SDK_ADAPTER_URL_REGEX,
				resourceTypes: [ResourceType.SCRIPT],
			},
		});
		// The URL can itself be an adapter on the SDK CDN (e.g. an unstable
		// build): letting it through keeps the redirect from looping.
		rules.push({
			id: SDK_URL_TARGET_RULE_ID,
			priority: 2,
			action: { type: RuleActionType.ALLOW },
			condition: {
				regexFilter: `^${escapeRegex(settings.sdkUrl)}$`,
				resourceTypes: [ResourceType.SCRIPT],
			},
		});
	}

	return rules;
}

/**
 * Replaces the settings rules with the ones for `settings`. Rejects when
 * Chrome refuses them, leaving the previous rules in place.
 */
async function syncSettingsRules(settings: DevToolsSettings) {
	await chrome.declarativeNetRequest.updateDynamicRules({
		removeRuleIds: SETTINGS_RULE_IDS,
		addRules: buildSettingsRules(settings),
	});
}

/**
 * Adds the default rules when there are none yet (first install). The service
 * worker cannot read the settings, which live in the panel's `localStorage`,
 * so it keeps the rules the panel last applied: Chrome persists them.
 */
export async function ensureSettingsRules() {
	try {
		const rules = await chrome.declarativeNetRequest.getDynamicRules();
		if (!rules.some((rule) => rule.id === HEADERS_RULE_ID)) {
			await syncSettingsRules(DEFAULT_SETTINGS);
		}
	} catch (error) {
		console.error(
			"[NubeSDK DevTools] failed to read the settings rules",
			error,
		);
	}
}

/**
 * Applies the settings the panel sends. Resolves once the rules are in place,
 * and rejects when they could not be, so the panel does not save them.
 */
export async function applySettings(value: unknown): Promise<DevToolsSettings> {
	const settings = normalizeSettings(value);
	await syncSettingsRules(settings);
	return settings;
}

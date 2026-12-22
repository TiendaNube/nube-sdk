/**
 * Usage analytics for the extension, sent to Google Analytics 4 through the
 * Measurement Protocol: Manifest V3 forbids remote code, so gtag.js is not an
 * option. Only which features are used is reported, never page, store or app
 * data.
 *
 * The property comes from `VITE_GA_MEASUREMENT_ID` and `VITE_GA_API_SECRET`
 * at build time (see `.env.example`). Without both, nothing is sent.
 */

/** Every event the extension reports, and the parameters each one takes. */
export type AnalyticsEvents = {
	panel_open: undefined;
	tab_view: { tab: string };
	apps_refresh: undefined;
	app_block_toggle: { enabled: boolean };
	local_mode_start: { mode: "new" | "existing"; script_count: number };
	local_mode_stop: undefined;
	components_refresh: undefined;
	components_show_slots_toggle: { enabled: boolean };
	component_scroll_to: undefined;
	component_inspect: undefined;
	events_clear: undefined;
	events_filter_add: { field: string };
	event_replay: undefined;
	logs_clear: undefined;
	logs_export: undefined;
	log_copy: undefined;
	performance_clear: undefined;
	performance_export: undefined;
	api_calls_clear: undefined;
	storage_entry_save: { storage: string };
	storage_entry_remove: { storage: string };
	state_refresh: undefined;
	auto_slots_save: { enabled: boolean };
	auto_slots_export: undefined;
	auto_slots_copy: undefined;
	auto_slots_import: undefined;
	svg_convert: undefined;
	svg_copy: undefined;
	svg_download: undefined;
	setting_change: { setting: string; enabled: boolean };
};

export type AnalyticsEventName = keyof AnalyticsEvents;

type TrackArgs<Name extends AnalyticsEventName> =
	AnalyticsEvents[Name] extends undefined
		? [name: Name]
		: [name: Name, params: AnalyticsEvents[Name]];

type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

export type AnalyticsOptions = {
	measurementId?: string;
	apiSecret?: string;
	/** Parameters sent with every event. */
	commonParams?: Record<string, string | number | boolean>;
	/** Kept across panel opens: holds the client and the session. */
	storage?: KeyValueStorage;
	/** Kept while the panel is open: holds what was already reported. */
	sessionStorage?: KeyValueStorage;
	fetch?: typeof fetch;
	now?: () => number;
};

export const CLIENT_ID_KEY = "nube-devtools-analytics-client-id";
export const SESSION_KEY = "nube-devtools-analytics-session-id";
const LAST_TAB_KEY = "nube-devtools-analytics-last-tab";
const PANEL_OPEN_KEY = "nube-devtools-analytics-panel-open";

const ENDPOINT = "https://www.google-analytics.com/mp/collect";
/** GA4 ends a session after 30 minutes without events. */
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
/** GA4 only counts a user as active when events carry an engagement time. */
const ENGAGEMENT_TIME_MSEC = 100;

function readSession(raw: string | null): { id: string; lastActive: number } {
	try {
		const session = JSON.parse(raw ?? "null");
		if (
			typeof session?.id === "string" &&
			typeof session?.lastActive === "number"
		) {
			return session;
		}
	} catch {
		// Falls through to a session that has already expired.
	}
	return { id: "", lastActive: Number.NEGATIVE_INFINITY };
}

export function createAnalytics({
	measurementId,
	apiSecret,
	commonParams = {},
	storage = globalThis.localStorage,
	sessionStorage = globalThis.sessionStorage,
	fetch: send = globalThis.fetch,
	now = Date.now,
}: AnalyticsOptions) {
	const enabled = Boolean(measurementId && apiSecret);

	const getClientId = () => {
		let clientId = storage.getItem(CLIENT_ID_KEY);
		if (!clientId) {
			clientId = crypto.randomUUID();
			storage.setItem(CLIENT_ID_KEY, clientId);
		}
		return clientId;
	};

	const getSessionId = () => {
		const timestamp = now();
		const session = readSession(storage.getItem(SESSION_KEY));
		const id =
			timestamp - session.lastActive > SESSION_TIMEOUT_MS
				? // Milliseconds, as in Google's guide for extensions.
					String(timestamp)
				: session.id;
		storage.setItem(SESSION_KEY, JSON.stringify({ id, lastActive: timestamp }));
		return id;
	};

	/** Reports a feature being used. Never throws and never blocks the UI. */
	function track<Name extends AnalyticsEventName>(...args: TrackArgs<Name>) {
		if (!enabled) return;
		const [name, params] = args;

		try {
			const body = JSON.stringify({
				client_id: getClientId(),
				events: [
					{
						name,
						params: {
							session_id: getSessionId(),
							engagement_time_msec: ENGAGEMENT_TIME_MSEC,
							...commonParams,
							...params,
						},
					},
				],
			});
			const url = `${ENDPOINT}?measurement_id=${encodeURIComponent(
				measurementId as string,
			)}&api_secret=${encodeURIComponent(apiSecret as string)}`;

			void send(url, { method: "POST", body, keepalive: true }).catch(() => {});
		} catch {
			// Analytics must never break the extension.
		}
	}

	/**
	 * Reports the tab being shown and, the first time, the panel being opened.
	 * The panel reloads itself on every page navigation, so both are skipped
	 * when that reload brings back what was already reported.
	 */
	function trackTabView(tab: string) {
		if (!enabled) return;

		try {
			if (!sessionStorage.getItem(PANEL_OPEN_KEY)) {
				sessionStorage.setItem(PANEL_OPEN_KEY, "true");
				track("panel_open");
			}
			if (sessionStorage.getItem(LAST_TAB_KEY) === tab) return;
			sessionStorage.setItem(LAST_TAB_KEY, tab);
		} catch {
			// Without storage the view is still worth reporting.
		}
		track("tab_view", { tab });
	}

	return { enabled, track, trackTabView };
}

const extensionVersion = () => {
	try {
		return chrome.runtime.getManifest().version;
	} catch {
		return "unknown";
	}
};

const analytics = createAnalytics({
	measurementId: import.meta.env.VITE_GA_MEASUREMENT_ID,
	apiSecret: import.meta.env.VITE_GA_API_SECRET,
	commonParams: {
		extension_version: extensionVersion(),
		// The local mode form is shown in both the panel and the popup.
		surface: globalThis.location?.pathname.includes("popup")
			? "popup"
			: "panel",
	},
});

export const { track, trackTabView } = analytics;

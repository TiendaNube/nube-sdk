import { describe, expect, it, vi } from "vitest";
import { CLIENT_ID_KEY, SESSION_KEY, createAnalytics } from "./analytics";

function memoryStorage() {
	const items = new Map<string, string>();
	return {
		getItem: (key: string) => items.get(key) ?? null,
		setItem: (key: string, value: string) => void items.set(key, value),
	};
}

function setup(options: Parameters<typeof createAnalytics>[0] = {}) {
	const send = vi.fn(
		async (_url: string, _init?: RequestInit) => new Response(),
	);
	let time = 1_700_000_000_000;
	const storage = memoryStorage();
	const analytics = createAnalytics({
		measurementId: "G-TEST",
		apiSecret: "secret",
		storage,
		sessionStorage: memoryStorage(),
		fetch: send as unknown as typeof fetch,
		now: () => time,
		...options,
	});
	const sent = () =>
		send.mock.calls.map(([url, init]) => ({
			url,
			body: JSON.parse(String(init?.body)),
		}));
	return {
		...analytics,
		send,
		sent,
		storage,
		advance: (ms: number) => {
			time += ms;
		},
	};
}

describe("createAnalytics", () => {
	it("sends nothing without a measurement id or an api secret", () => {
		const noId = setup({ measurementId: undefined });
		const noSecret = setup({ apiSecret: "" });

		noId.track("events_clear");
		noId.trackTabView("events");
		noSecret.track("events_clear");

		expect(noId.enabled).toBe(false);
		expect(noId.send).not.toHaveBeenCalled();
		expect(noSecret.send).not.toHaveBeenCalled();
	});

	it("posts the event to the configured property", () => {
		const { track, sent, storage } = setup({
			commonParams: { extension_version: "1.2.3" },
		});

		track("setting_change", { setting: "forceSdkAutoSlots", enabled: true });

		const [{ url, body }] = sent();
		expect(url).toBe(
			"https://www.google-analytics.com/mp/collect?measurement_id=G-TEST&api_secret=secret",
		);
		expect(body.client_id).toBe(storage.getItem(CLIENT_ID_KEY));
		expect(body.events).toEqual([
			{
				name: "setting_change",
				params: {
					session_id: "1700000000000",
					engagement_time_msec: 100,
					extension_version: "1.2.3",
					setting: "forceSdkAutoSlots",
					enabled: true,
				},
			},
		]);
	});

	it("keeps the client id across events", () => {
		const { track, sent } = setup();

		track("events_clear");
		track("logs_clear");

		const [first, second] = sent();
		expect(first.body.client_id).toBeTruthy();
		expect(second.body.client_id).toBe(first.body.client_id);
	});

	it("starts a new session after 30 minutes without events", () => {
		const { track, sent, advance } = setup();
		const sessionOf = (index: number) =>
			sent()[index].body.events[0].params.session_id;

		track("events_clear");
		advance(29 * 60 * 1000);
		track("events_clear");
		advance(31 * 60 * 1000);
		track("events_clear");

		expect(sessionOf(1)).toBe(sessionOf(0));
		expect(sessionOf(2)).not.toBe(sessionOf(0));
	});

	it("recovers from an unreadable stored session", () => {
		const { track, sent, storage } = setup();
		storage.setItem(SESSION_KEY, "not json");

		track("events_clear");

		expect(sent()[0].body.events[0].params.session_id).toBe("1700000000000");
	});

	it("does not throw when the request fails", async () => {
		const send = vi.fn(async () => {
			throw new Error("offline");
		});
		const { track } = setup({ fetch: send as unknown as typeof fetch });

		expect(() => track("events_clear")).not.toThrow();
		await Promise.resolve();
	});

	it("reports the panel open once and each tab change once", () => {
		const { trackTabView, sent } = setup();
		const names = () =>
			sent().map(({ body }) => {
				const [{ name, params }] = body.events;
				return name === "tab_view" ? `tab_view:${params.tab}` : name;
			});

		trackTabView("apps");
		// The panel reloading itself on a page navigation.
		trackTabView("apps");
		trackTabView("events");

		expect(names()).toEqual(["panel_open", "tab_view:apps", "tab_view:events"]);
	});
});

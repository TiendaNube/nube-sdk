import { describe, expect, it } from "vitest";
import {
	isFromExtensionPage,
	isTabId,
	parseReplayEventPayload,
} from "./message-guards";

const ID = "abcdefghijklmnopabcdefghijklmnop";

describe("isFromExtensionPage", () => {
	it("accepts the extension's own pages", () => {
		expect(
			isFromExtensionPage({ id: ID, origin: `chrome-extension://${ID}` }, ID),
		).toBe(true);
	});

	it("rejects the content script, whose origin is the page's", () => {
		expect(
			isFromExtensionPage(
				{ id: ID, origin: "https://store.example", tab: { id: 7 } as never },
				ID,
			),
		).toBe(false);
	});

	it("rejects a sender without an origin", () => {
		expect(isFromExtensionPage({ id: ID }, ID)).toBe(false);
	});

	it("rejects another extension", () => {
		const other = "ponmlkjihgfedcbaponmlkjihgfedcba";
		expect(
			isFromExtensionPage(
				{ id: other, origin: `chrome-extension://${other}` },
				ID,
			),
		).toBe(false);
		expect(
			isFromExtensionPage(
				{ id: other, origin: `chrome-extension://${ID}` },
				ID,
			),
		).toBe(false);
	});
});

describe("isTabId", () => {
	it("accepts non-negative integers only", () => {
		expect(isTabId(0)).toBe(true);
		expect(isTabId(42)).toBe(true);
		for (const value of [-1, 1.5, Number.NaN, "42", null, undefined, {}]) {
			expect(isTabId(value)).toBe(false);
		}
	});
});

describe("parseReplayEventPayload", () => {
	const valid = {
		tabId: 3,
		appId: "app",
		event: "cart:update",
		state: { cart: {} },
	};

	it("returns the request the panel sends", () => {
		expect(parseReplayEventPayload(valid)).toEqual(valid);
	});

	it("drops fields the handler does not use", () => {
		expect(parseReplayEventPayload({ ...valid, extra: 1 })).toEqual(valid);
	});

	it("rejects anything else", () => {
		for (const payload of [
			null,
			undefined,
			"x",
			[],
			{ ...valid, tabId: "3" },
			{ ...valid, appId: 1 },
			{ ...valid, event: null },
			{ ...valid, state: [] },
			{ ...valid, state: "x" },
		]) {
			expect(parseReplayEventPayload(payload)).toBeNull();
		}
	});
});

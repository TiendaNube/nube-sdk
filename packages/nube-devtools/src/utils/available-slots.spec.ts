import { describe, expect, it } from "vitest";
import {
	filterAvailableSlots,
	flattenSlotGroups,
	groupAvailableSlots,
	parseAvailableSlots,
} from "./available-slots";

const STATIC_SLOT = { slotId: "before_main_content", pick: null };
const REPEATABLE_SLOT = { slotId: "product_grid_item_image_top", pick: "42" };
const DYNAMIC_SLOT = {
	type: "before_dynamic_section",
	sectionType: "product-list",
	sectionId: "abc123",
	sectionIndex: 2,
	slotId: "before_dynamic_section_product-list_abc123_2",
};

describe("parseAvailableSlots", () => {
	it("reads a page without the list as not available", () => {
		expect(parseAvailableSlots(undefined)).toBeNull();
		expect(parseAvailableSlots(null)).toBeNull();
	});

	it("reads a global that is not the SDK's object as not available", () => {
		expect(parseAvailableSlots("static")).toBeNull();
		expect(parseAvailableSlots(42)).toBeNull();
		expect(parseAvailableSlots([])).toBeNull();
		expect(parseAvailableSlots({})).toBeNull();
		expect(parseAvailableSlots({ static: "x", dynamic: {} })).toBeNull();
	});

	it("reads an empty list as available, with no slots", () => {
		expect(parseAvailableSlots({ static: [], dynamic: [] })).toEqual({
			static: [],
			dynamic: [],
			ignored: 0,
		});
	});

	it("reads a list with only one group", () => {
		expect(parseAvailableSlots({ static: [STATIC_SLOT] })).toEqual({
			static: [{ ...STATIC_SLOT, isRepeatable: false }],
			dynamic: [],
			ignored: 0,
		});
	});

	it("reads static and dynamic slots", () => {
		expect(
			parseAvailableSlots({
				static: [
					{ ...STATIC_SLOT, isRepeatable: false },
					{ ...REPEATABLE_SLOT, isRepeatable: true },
				],
				dynamic: [DYNAMIC_SLOT],
			}),
		).toEqual({
			static: [
				{ ...STATIC_SLOT, isRepeatable: false },
				{ ...REPEATABLE_SLOT, isRepeatable: true },
			],
			dynamic: [DYNAMIC_SLOT],
			ignored: 0,
		});
	});

	it("derives repeatable from the pick when the flag is missing", () => {
		const slots = parseAvailableSlots({
			static: [STATIC_SLOT, REPEATABLE_SLOT, { slotId: "after_header" }],
		});
		expect(slots?.static.map((slot) => slot.isRepeatable)).toEqual([
			false,
			true,
			false,
		]);
		expect(slots?.static[2].pick).toBeNull();
	});

	it("keeps only known fields", () => {
		const slots = parseAvailableSlots({
			static: [{ ...STATIC_SLOT, html: "<img onerror=alert(1)>" }],
			dynamic: [{ ...DYNAMIC_SLOT, extra: true }],
			other: 1,
		});
		expect(slots).toEqual({
			static: [{ ...STATIC_SLOT, isRepeatable: false }],
			dynamic: [DYNAMIC_SLOT],
			ignored: 0,
		});
	});

	it("leaves out malformed entries and counts them", () => {
		const slots = parseAvailableSlots({
			static: [
				STATIC_SLOT,
				null,
				"after_header",
				{ pick: null },
				{ slotId: "" },
				{ slotId: 7, pick: null },
				{ slotId: "a", pick: 42 },
				{ slotId: "a", pick: { id: 1 } },
				{ slotId: "a", pick: null, isRepeatable: "yes" },
				{ slotId: "x".repeat(301), pick: null },
			],
			dynamic: [
				DYNAMIC_SLOT,
				{ ...DYNAMIC_SLOT, slotId: undefined },
				{ ...DYNAMIC_SLOT, type: 1 },
				{ ...DYNAMIC_SLOT, sectionType: null },
				{ ...DYNAMIC_SLOT, sectionId: ["a"] },
				{ ...DYNAMIC_SLOT, sectionIndex: "2" },
				{ ...DYNAMIC_SLOT, sectionIndex: Number.NaN },
			],
		});
		expect(slots?.static).toEqual([{ ...STATIC_SLOT, isRepeatable: false }]);
		expect(slots?.dynamic).toEqual([DYNAMIC_SLOT]);
		expect(slots?.ignored).toBe(15);
	});

	it("caps how many slots it reads", () => {
		const slots = parseAvailableSlots({
			static: Array.from({ length: 1200 }, (_, index) => ({
				slotId: `slot_${index}`,
				pick: null,
			})),
			dynamic: [],
		});
		expect(slots?.static).toHaveLength(1000);
		expect(slots?.ignored).toBe(200);
	});
});

describe("filterAvailableSlots", () => {
	const slots = {
		static: [
			{ ...STATIC_SLOT, isRepeatable: false },
			{ ...REPEATABLE_SLOT, isRepeatable: true },
		],
		dynamic: [DYNAMIC_SLOT],
		ignored: 1,
	};

	it("returns every slot for an empty search", () => {
		expect(filterAvailableSlots(slots, "  ")).toBe(slots);
	});

	it("matches the slot name, ignoring case", () => {
		const filtered = filterAvailableSlots(slots, "MAIN_content");
		expect(filtered.static).toEqual([slots.static[0]]);
		expect(filtered.dynamic).toEqual([]);
		expect(filtered.ignored).toBe(1);
	});

	it("matches the pick and the section", () => {
		expect(filterAvailableSlots(slots, "42").static).toEqual([slots.static[1]]);
		expect(filterAvailableSlots(slots, "abc123").dynamic).toEqual([
			DYNAMIC_SLOT,
		]);
	});
});

describe("groupAvailableSlots", () => {
	const after = {
		...DYNAMIC_SLOT,
		type: "after_dynamic_section",
		slotId: "after_dynamic_section_product-list_abc123_2",
	};
	const first = {
		...DYNAMIC_SLOT,
		sectionId: "first",
		sectionIndex: 0,
		slotId: "before_dynamic_section_banner_first_0",
	};
	const groups = groupAvailableSlots({
		static: [
			{ slotId: "corner_top_left", pick: null, isRepeatable: false },
			{ ...STATIC_SLOT, isRepeatable: false },
			{ ...REPEATABLE_SLOT, isRepeatable: true },
			{ ...REPEATABLE_SLOT, pick: "43", isRepeatable: true },
			{ ...REPEATABLE_SLOT, isRepeatable: true },
		],
		dynamic: [DYNAMIC_SLOT, after, first],
		ignored: 0,
	});

	it("separates the floating slots from the ones the page places", () => {
		expect(groups.floating.map((slot) => slot.slotId)).toEqual([
			"corner_top_left",
		]);
		expect(groups.page.map((slot) => slot.slotId)).toEqual([
			STATIC_SLOT.slotId,
			REPEATABLE_SLOT.slotId,
		]);
	});

	it("collapses a repeatable slot into one entry with its picks", () => {
		expect(groups.page[1]).toMatchObject({
			isRepeatable: true,
			picks: ["42", "43"],
		});
		expect(groups.page[0]).toMatchObject({ isRepeatable: false, picks: [] });
	});

	it("groups the dynamic slots by section, in the page's order", () => {
		expect(groups.sections.map((section) => section.id)).toEqual([
			"first",
			"abc123",
		]);
		expect(
			groups.sections[1].slots.map((slot) => slot.section?.position),
		).toEqual(["before", "after"]);
	});

	it("marks the first and the last section of each type", () => {
		const section = (sectionIndex: number) => ({
			...DYNAMIC_SLOT,
			sectionId: `s${sectionIndex}`,
			sectionIndex,
			slotId: `before_dynamic_section_product-list_${sectionIndex}`,
		});
		const { sections } = groupAvailableSlots({
			static: [],
			dynamic: [section(2), section(0), section(1)],
			ignored: 0,
		});
		expect(sections.map((s) => s.slots[0].section?.order)).toEqual([
			"first",
			null,
			"last",
		]);
		expect(groups.sections[0].slots[0].section?.order).toBe("first");
	});

	it("gives every entry its own key", () => {
		const keys = flattenSlotGroups(groups).map((slot) => slot.key);
		expect(new Set(keys).size).toBe(keys.length);
		expect(keys).toHaveLength(6);
	});
});

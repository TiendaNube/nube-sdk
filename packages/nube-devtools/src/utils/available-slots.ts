/**
 * The slots a page offers to apps, as the SDK publishes them on the page's
 * `window`. Any script on the page can write that global, so nothing about its
 * shape is assumed: the list is rebuilt from known fields only.
 */

/** Written by the SDK as slots mount and unmount. */
export const AVAILABLE_SLOTS_GLOBAL = "__NUBE_SDK_AVAILABLE_SLOTS__";

/** Evaluated in the inspected page; `undefined` when the page has no list. */
export const AVAILABLE_SLOTS_EXPRESSION = `window.${AVAILABLE_SLOTS_GLOBAL}`;

/** Longest list and text shown, whatever the page holds. */
const MAX_SLOTS = 1000;
const MAX_TEXT_LENGTH = 300;

export type AvailableStaticSlot = {
	slotId: string;
	/** What tells apart the instances of a repeatable slot; null otherwise. */
	pick: string | null;
	isRepeatable: boolean;
};

export type AvailableDynamicSlot = {
	slotId: string;
	/** Whether the slot sits before or after its section. */
	type: string;
	sectionType: string;
	sectionId: string;
	sectionIndex: number;
};

export type AvailableSlots = {
	static: AvailableStaticSlot[];
	dynamic: AvailableDynamicSlot[];
	/** Entries left out for not having the expected shape. */
	ignored: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string =>
	typeof value === "string" && value.length <= MAX_TEXT_LENGTH;

const isName = (value: unknown): value is string =>
	isText(value) && value.trim() !== "";

function parseStaticSlot(raw: unknown): AvailableStaticSlot | null {
	if (!isRecord(raw)) return null;
	const { slotId, isRepeatable } = raw;
	const pick = raw.pick ?? null;

	if (!isName(slotId)) return null;
	if (pick !== null && !isText(pick)) return null;
	if (isRepeatable !== undefined && typeof isRepeatable !== "boolean") {
		return null;
	}

	return { slotId, pick, isRepeatable: isRepeatable ?? pick !== null };
}

function parseDynamicSlot(raw: unknown): AvailableDynamicSlot | null {
	if (!isRecord(raw)) return null;
	const { slotId, type, sectionType, sectionId, sectionIndex } = raw;

	if (!isName(slotId)) return null;
	if (!isText(type) || !isText(sectionType) || !isText(sectionId)) return null;
	if (typeof sectionIndex !== "number" || !Number.isFinite(sectionIndex)) {
		return null;
	}

	return { slotId, type, sectionType, sectionId, sectionIndex };
}

function parseBucket<T>(
	raw: unknown,
	parse: (entry: unknown) => T | null,
): { slots: T[]; ignored: number } {
	if (!Array.isArray(raw)) return { slots: [], ignored: 0 };

	const slots: T[] = [];
	for (const entry of raw.slice(0, MAX_SLOTS)) {
		const slot = parse(entry);
		if (slot) slots.push(slot);
	}
	return { slots, ignored: raw.length - slots.length };
}

/**
 * The page's slot list, or null when the page does not publish one: the
 * global is missing (an older SDK) or is not the object the SDK writes. A
 * list missing one of the two groups is read as having none of that kind.
 */
export function parseAvailableSlots(raw: unknown): AvailableSlots | null {
	if (!isRecord(raw)) return null;
	if (!Array.isArray(raw.static) && !Array.isArray(raw.dynamic)) return null;

	const staticSlots = parseBucket(raw.static, parseStaticSlot);
	const dynamicSlots = parseBucket(raw.dynamic, parseDynamicSlot);

	return {
		static: staticSlots.slots,
		dynamic: dynamicSlots.slots,
		ignored: staticSlots.ignored + dynamicSlots.ignored,
	};
}

/** The slots whose name, pick or section contains `search`. */
export function filterAvailableSlots(
	slots: AvailableSlots,
	search: string,
): AvailableSlots {
	const term = search.trim().toLowerCase();
	if (!term) return slots;

	const matches = (...values: (string | null)[]) =>
		values.some((value) => value?.toLowerCase().includes(term));

	return {
		...slots,
		static: slots.static.filter((slot) => matches(slot.slotId, slot.pick)),
		dynamic: slots.dynamic.filter((slot) =>
			matches(slot.slotId, slot.type, slot.sectionType, slot.sectionId),
		),
	};
}

/** Where a slot sits: in the page's markup, over it, or around a section. */
export type SlotKind = "page" | "floating" | "section";

/** A slot as the Slots page lists it: one per name, whatever its picks. */
export type SlotItem = {
	key: string;
	slotId: string;
	kind: SlotKind;
	isRepeatable: boolean;
	/** The instances of a repeatable slot, in the page's order. */
	picks: string[];
	/** Section slots only. */
	section?: {
		type: string;
		id: string;
		index: number;
		/** `before` or `after`; the slot's own type when it is neither. */
		position: string;
		/** Whether it is the first or last section of its type; null in between. */
		order: "first" | "last" | null;
	};
};

export type SlotSection = {
	key: string;
	type: string;
	id: string;
	index: number;
	slots: SlotItem[];
};

export type SlotGroups = {
	page: SlotItem[];
	floating: SlotItem[];
	sections: SlotSection[];
};

/** Slots the SDK mounts over the page instead of the page placing them. */
export const isFloatingSlot = (slotId: string) =>
	/^(modal|fullscreen|drawer|corner|edge|bar|overlay)_/.test(slotId);

const sectionPosition = (type: string) =>
	type.startsWith("before")
		? "before"
		: type.startsWith("after")
			? "after"
			: type;

/**
 * The list as the page is laid out: page slots (a repeatable one collapsed
 * into a single entry with its picks), floating slots, and the sections with
 * the slots around each.
 */
export function groupAvailableSlots(slots: AvailableSlots): SlotGroups {
	const groups: SlotGroups = { page: [], floating: [], sections: [] };

	const byName = new Map<string, SlotItem>();
	for (const slot of slots.static) {
		let item = byName.get(slot.slotId);
		if (!item) {
			const kind = isFloatingSlot(slot.slotId) ? "floating" : "page";
			item = {
				key: `${kind}:${slot.slotId}`,
				slotId: slot.slotId,
				kind,
				isRepeatable: false,
				picks: [],
			};
			byName.set(slot.slotId, item);
			groups[kind].push(item);
		}
		if (slot.isRepeatable) item.isRepeatable = true;
		if (slot.pick !== null && !item.picks.includes(slot.pick)) {
			item.picks.push(slot.pick);
		}
	}

	const sections = new Map<string, SlotSection>();
	for (const slot of slots.dynamic) {
		const key = `section:${slot.sectionIndex}:${slot.sectionId}`;
		let section = sections.get(key);
		if (!section) {
			section = {
				key,
				type: slot.sectionType,
				id: slot.sectionId,
				index: slot.sectionIndex,
				slots: [],
			};
			sections.set(key, section);
		}
		if (section.slots.some((item) => item.slotId === slot.slotId)) continue;
		section.slots.push({
			key: `${key}:${slot.slotId}`,
			slotId: slot.slotId,
			kind: "section",
			isRepeatable: false,
			picks: [],
			section: {
				type: slot.sectionType,
				id: slot.sectionId,
				index: slot.sectionIndex,
				position: sectionPosition(slot.type),
				order: null,
			},
		});
	}
	groups.sections = [...sections.values()].sort((a, b) => a.index - b.index);

	const byType = new Map<string, SlotSection[]>();
	for (const section of groups.sections) {
		byType.set(section.type, [...(byType.get(section.type) ?? []), section]);
	}
	for (const sameType of byType.values()) {
		for (const [order, section] of [
			["last", sameType.at(-1)],
			["first", sameType[0]],
		] as const) {
			for (const slot of section?.slots ?? []) {
				if (slot.section) slot.section.order = order;
			}
		}
	}

	return groups;
}

/** Every entry of the groups, to look one up by key. */
export const flattenSlotGroups = (groups: SlotGroups): SlotItem[] => [
	...groups.page,
	...groups.sections.flatMap((section) => section.slots),
	...groups.floating,
];

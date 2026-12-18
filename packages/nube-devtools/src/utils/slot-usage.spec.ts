import { describe, expect, it } from "vitest";
import type { SlotItem } from "./available-slots";
import { slotUsage } from "./slot-usage";

const slot = (changes: Partial<SlotItem>): SlotItem => ({
	key: "k",
	slotId: "before_main_content",
	kind: "page",
	isRepeatable: false,
	picks: [],
	...changes,
});

describe("slotUsage", () => {
	it("renders one component into a slot with a single place", () => {
		const { code } = slotUsage(slot({}));
		expect(code).toContain("export function App(nube: NubeSDK) {");
		expect(code).toContain('\tnube.render(\n\t\t"before_main_content",');
		expect(code).not.toContain("key=");
	});

	it("renders one keyed component per product into a product slot", () => {
		const { code } = slotUsage(
			slot({
				slotId: "after_product_grid_item_name",
				isRepeatable: true,
				picks: ["1", "2", "3", "4", "5"],
			}),
		);
		expect(code).toContain("forEachProduct(");
		expect(code).toContain("// On this page: 1, 2, 3, +2");
	});

	it("keys a cart slot by the item id", () => {
		const { code } = slotUsage(
			slot({ slotId: "before_line_item", isRepeatable: true, picks: ["9"] }),
		);
		expect(code).toContain("state.cart.items.map");
		expect(code).toContain("key={item.id}");
	});

	it("keys any other repeatable slot by the page's picks", () => {
		const { code } = slotUsage(
			slot({
				slotId: "after_shipping_description",
				isRepeatable: true,
				picks: ['a"b'],
			}),
		);
		expect(code).toContain('const picks = ["a\\"b"];');
		expect(code).toContain("key={pick}");
	});

	const sectionSlot = (order: "first" | "last" | null) =>
		slot({
			slotId: "before_dynamic_section_banner_17",
			kind: "section",
			section: {
				type: "banner",
				id: "banner_17",
				index: 1,
				position: "before",
				order,
			},
		});

	it("finds the first or last section of a type with the helper", () => {
		const first = slotUsage(sectionSlot("first")).code;
		expect(first).toContain("setNubeInstance(nube);");
		expect(first).toContain('ui.render(\n\t\tbeforeFirstSection("banner"),');
		expect(slotUsage(sectionSlot("last")).code).toContain(
			'beforeLastSection("banner")',
		);
	});

	it("names a section slot the helper cannot find", () => {
		const { code } = slotUsage(sectionSlot(null));
		expect(code).toContain(
			'nube.render(\n\t\t"before_dynamic_section_banner_17",',
		);
		expect(code).not.toContain("nube-sdk-helper");
	});

	it("keeps page text from being read as code in the example", () => {
		const product = slotUsage(
			slot({
				slotId: "after_product_grid_item_name",
				isRepeatable: true,
				picks: ["1\n}"],
			}),
		).code;
		expect(product).toContain("// On this page: 1 }\n");

		const section = slotUsage({
			...sectionSlot("first"),
			slotId: "before_dynamic_section_x\n}_1",
			section: {
				type: "banner{missing}",
				id: "x",
				index: 0,
				position: "before",
				order: "first",
			},
		}).code;
		expect(section).toContain("// On this page: before_dynamic_section_x }_1");
		expect(section).toContain(
			'<Text>{"Hello before the banner{missing}"}</Text>',
		);
	});
});

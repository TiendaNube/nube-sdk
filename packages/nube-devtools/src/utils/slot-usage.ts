/**
 * The example the Slots page shows for a slot: how an app renders into it.
 * What changes is how many places the slot has, and so who names them.
 */
import type { SlotItem } from "./available-slots";

/** Picks shown in an example before it is cut short. */
const MAX_PICKS = 3;

export type SlotUsage = {
	/** What the example is about, in one or two sentences. */
	hint: string;
	code: string;
};

const quote = (value: string) => JSON.stringify(value);

/** Page text as JSX text; quoted when it could be read as code. */
const jsxText = (text: string) =>
	/^[\w .,:-]*$/.test(text) ? text : `{${quote(text)}}`;

/** Page text inside a `//` comment, which a line break would end. */
const inComment = (text: string) => text.replace(/[\r\n\u2028\u2029]+/g, " ");

const JSX = "@tiendanube/nube-sdk-jsx";
const HELPER = "@tiendanube/nube-sdk-helper";

/** A whole app file: `nube` only exists inside `App`. */
function app(imports: string[], body: string): string {
	const indented = body
		.split("\n")
		.map((line) => (line ? `\t${line}` : line))
		.join("\n");

	return `${[...imports, 'import type { NubeSDK } from "@tiendanube/nube-sdk-types";'].join("\n")}

export function App(nube: NubeSDK) {
${indented}
}`;
}

function singleUsage(slot: SlotItem): SlotUsage {
	return {
		hint: "A single place on the page: render one component, or a function of the state that returns one.",
		code: app(
			[`import { Box, Text } from "${JSX}";`],
			`nube.render(
	${quote(slot.slotId)},
	<Box>
		<Text>${jsxText(`Hello from ${slot.slotId}`)}</Text>
	</Box>,
);`,
		),
	};
}

function sectionUsage(slot: SlotItem): SlotUsage {
	const section = slot.section;
	if (!section) return singleUsage(slot);

	const component = `<Box>
		<Text>${jsxText(`Hello ${section.position} the ${section.type || "section"}`)}</Text>
	</Box>,`;
	const isAround =
		section.position === "before" || section.position === "after";

	// The helper finds the first or the last section of a type; one in
	// between can only be named.
	if (!isAround || section.order === null || !section.type) {
		return {
			hint: "The name carries the section's id, which is this store's: the same section has another name on another store.",
			code: app(
				[`import { Box, Text } from "${JSX}";`],
				`nube.render(
	${quote(slot.slotId)},
	${component}
);`,
			),
		};
	}

	const query = `${section.position}${section.order === "first" ? "First" : "Last"}Section`;

	return {
		hint: `The name carries the section's id, which changes from store to store. The helper finds the slot ${section.position} the ${section.order} section of this type, on any store.`,
		code: app(
			[
				`import { ${query}, setNubeInstance, ui } from "${HELPER}";`,
				`import { Box, Text } from "${JSX}";`,
			],
			`setNubeInstance(nube);

// On this page: ${inComment(slot.slotId)}
ui.render(
	${query}(${quote(section.type)}),
	${component}
);`,
		),
	};
}

function picksComment(picks: string[]): string {
	if (picks.length === 0) return "";
	const shown = inComment(picks.slice(0, MAX_PICKS).join(", "));
	const more = picks.length > MAX_PICKS ? `, +${picks.length - MAX_PICKS}` : "";
	return `// On this page: ${shown}${more}\n`;
}

function repeatableUsage(slot: SlotItem): SlotUsage {
	const picks = picksComment(slot.picks);

	if (slot.slotId.includes("product_grid_item")) {
		return {
			hint: "One place per product. Return a list with one component per product; its key is the product id, and forEachProduct sets it for you.",
			code: app(
				[
					`import { forEachProduct } from "${HELPER}";`,
					`import { Text } from "${JSX}";`,
				],
				`${picks}nube.render(
	${quote(slot.slotId)},
	forEachProduct((product) => <Text>{product.name}</Text>),
);`,
			),
		};
	}

	if (slot.slotId.endsWith("line_item")) {
		return {
			hint: "One place per cart item. Return a list with one component per item; its key is the item id.",
			code: app(
				[`import { Text } from "${JSX}";`],
				`${picks}nube.render(${quote(slot.slotId)}, (state) =>
	state.cart.items.map((item) => <Text key={item.id}>{item.name}</Text>),
);`,
			),
		};
	}

	const list = slot.picks.slice(0, MAX_PICKS).map(quote).join(", ");
	return {
		hint: "One place per pick. Return a list with one component per place; its key is the pick of the place it goes to.",
		code: app(
			[`import { Text } from "${JSX}";`],
			`// The picks of the places to fill; these are from this page.
const picks = [${list}];

nube.render(${quote(slot.slotId)}, () =>
	picks.map((pick) => <Text key={pick}>Hello from {pick}</Text>),
);`,
		),
	};
}

export function slotUsage(slot: SlotItem): SlotUsage {
	if (slot.kind === "section") return sectionUsage(slot);
	return slot.isRepeatable ? repeatableUsage(slot) : singleUsage(slot);
}

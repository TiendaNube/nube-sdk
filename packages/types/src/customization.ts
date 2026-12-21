import type { CartItem, ProductDetails } from "./domain";

/**
 * Every customization option an app can ask for, declared once.
 *
 * This is the vocabulary of the Customization API: each target in
 * {@link Customization} picks the subset of options it supports, so an option
 * is described here a single time and the per-target types stay in sync with
 * it.
 *
 * Options are added here as the API grows, and a target only accepts an option
 * once the host knows how to apply it to that element.
 */
export type CustomizationOptions = {
	/**
	 * The element's visible label.
	 *
	 * Always applied as text, never as markup — tags in the string are shown
	 * literally rather than parsed.
	 *
	 * Refused when blank: a label of `""` or only whitespace leaves the element
	 * unusable for a shopper.
	 */
	text: string;
	/**
	 * The colour of the element's text, applied as an inline style. Pass `""`
	 * to drop the inline colour and hand the element back to the theme.
	 *
	 * Only hex, `rgb()`, `rgba()`, `hsl()` and `hsla()` are accepted. Named
	 * colours and context-dependent values such as `var(--brand)` or
	 * `currentColor` are refused, because the platform checks the colour
	 * against the element's actual background before applying it and those
	 * notations are only resolved by the browser afterwards — accepting one
	 * would mean applying a colour that was never verified. Send a concrete
	 * colour instead.
	 *
	 * Also refused when the resulting contrast would fall below 3:1 (WCAG's bar
	 * for large text and non-text UI), which is what keeps a customization from
	 * making the label vanish into its own background.
	 */
	fontColor: string;
	/**
	 * The element's background colour, applied as an inline style. Pass `""`
	 * to drop the inline colour and hand the element back to the theme.
	 *
	 * Accepts the same notations as {@link CustomizationOptions.fontColor}, for
	 * the same reason: the platform checks the contrast between the label and
	 * this background before applying it.
	 *
	 * Refused when that contrast would fall below 3:1 — against the `fontColor`
	 * sent in the same call, otherwise against the colour the label already
	 * has. A translucent colour is judged as it shows over what is behind it.
	 * On {@link Customization."checkout-background"}, the label is the page's
	 * text.
	 */
	backgroundColor: string;
	/**
	 * The element's corner radius, applied as an inline style, e.g. `"40px"`
	 * for a pill-shaped button or `"8px 8px 0 0"` per corner. Pass `""` to hand
	 * the corners back to the theme.
	 *
	 * One to four non-negative lengths in `px`, `rem`, `em` or `%`, or `0`.
	 * Anything else is refused, `var()` and `calc()` included, so a value the
	 * browser would silently drop never reports a success.
	 */
	borderRadius: string;
	/**
	 * The element's inner spacing, applied as an inline style, in the CSS
	 * shorthand order: `"24px"` on every side, `"16px 24px"` vertical then
	 * horizontal, up to four values. Pass `""` to hand the spacing back to the
	 * store.
	 *
	 * One to four non-negative lengths in `px`, `rem`, `em` or `%`, or `0`.
	 * Anything else is refused, `var()` and `calc()` included, for the same
	 * reason as {@link CustomizationOptions.borderRadius}.
	 */
	padding: string;
	/**
	 * The element's shadow, applied as an inline style, e.g.
	 * `"0 4px 12px rgba(0, 0, 0, 0.15)"`. Pass `"none"` to remove the store's
	 * shadow, or `""` to hand the shadow back to the store.
	 *
	 * One shadow: two to four lengths in `px`, `rem` or `em` (or `0`) — the
	 * horizontal and vertical offsets, then optionally the blur (not negative)
	 * and the spread — with a hex, `rgb()`, `rgba()`, `hsl()` or `hsla()`
	 * colour before or after them. Several shadows, `inset`, `var()` and
	 * `calc()` are refused.
	 */
	boxShadow: string;
	/**
	 * The colour of the element's border, applied as an inline style. Pass
	 * `""` to hand the border colour back to the theme.
	 *
	 * Accepts the same notations as {@link CustomizationOptions.fontColor}.
	 * Only the colour changes: the border's style still comes from the store,
	 * so an element drawn without a border shows none.
	 */
	borderColor: string;
	/**
	 * The width of the element's border, applied as an inline style, e.g.
	 * `"2px"`, or `"0 0 1px"` for a bottom border only. Pass `""` to hand the
	 * width back to the theme.
	 *
	 * One to four non-negative lengths in `px`, `rem` or `em`, or `0`.
	 * Anything else is refused, `var()` and `calc()` included, for the reason
	 * {@link CustomizationOptions.borderRadius} is.
	 */
	borderWidth: string;
	/**
	 * Whether the element is hidden, and on which viewports:
	 *
	 * - `"always"` — hidden on every viewport;
	 * - `"mobile"` — hidden below 768px only;
	 * - `"desktop"` — hidden from 768px up only;
	 * - `"never"` — not hidden, i.e. shown as the store renders it. Pass this
	 *   to undo a previous value without restoring the target's other options,
	 *   the way `""` undoes {@link CustomizationOptions.fontColor}.
	 *
	 * Applied through a stylesheet the platform owns rather than an inline
	 * style, which is what makes it outlast the store's own code: a theme that
	 * shows or hides the same element — as it does when a shopper selects a
	 * variant — does not undo it, so this option usually does not need the
	 * re-applying that {@link CustomizationCommands.set} describes. `"never"`
	 * hands the element back to the theme instead of pinning it visible.
	 *
	 * 768px is the breakpoint the platform's themes are built on. A theme with
	 * different breakpoints of its own still hides at this one.
	 *
	 * Refused when the value is not one of the four above.
	 */
	hidden: CustomizationHiddenMode;
	/**
	 * Whether the element is shown as unavailable: `true` blocks the
	 * shopper's clicks and the purchase the button would start, renders it
	 * dimmed with a `not-allowed` cursor and announces it as disabled to
	 * assistive technology. `false` hands it back to the store.
	 *
	 * Meant for a native button that has nothing valid behind it yet — a
	 * bundle whose components the shopper has not chosen, say — so it reads
	 * as "not yet" instead of a click that silently does nothing.
	 *
	 * It is layered on top of the store's own state and never replaces it:
	 * the store keeps disabling an out-of-stock button by itself, and `false`
	 * does not enable a button the store disabled. Selecting a variant does
	 * not undo it, so it does not need re-applying on
	 * `product:variant_selected`.
	 */
	disabled: boolean;
	/**
	 * The line drawn through, under or nowhere on the element's text, applied
	 * as an inline style:
	 *
	 * - `"line-through"` — struck through, e.g. to show a delivery estimate
	 *   that no longer applies;
	 * - `"underline"` — underlined;
	 * - `"none"` — no line, even where the store draws one.
	 *
	 * Pass `""` to drop the inline value and hand the element back to the
	 * store.
	 *
	 * Only those keywords are accepted. Colours, styles and thicknesses
	 * (`"line-through red wavy"`) are refused, so the line always matches the
	 * text it decorates.
	 */
	textDecoration: CustomizationTextDecoration | "";
};

/**
 * The values {@link CustomizationOptions.hidden} accepts, named so an app can
 * type a mode it computes — from its own settings, say — without repeating the
 * union.
 */
export type CustomizationHiddenMode = "always" | "mobile" | "desktop" | "never";

/**
 * The lines {@link CustomizationOptions.textDecoration} accepts, named so an
 * app can type one it computes without repeating the union.
 */
export type CustomizationTextDecoration = "line-through" | "underline" | "none";

/**
 * Requires at least one of `T`'s members while leaving the others optional.
 */
type AtLeastOne<T> = {
	[K in keyof T]-?: Required<Pick<T, K>> & Partial<Omit<T, K>>;
}[keyof T];

/**
 * Narrows {@link CustomizationOptions} to the options a given target accepts,
 * of which at least one must be present.
 *
 * An app customizing a target that supports several options may send only the
 * one it cares about — the others are left as the store renders them — but an
 * empty `{}` is not a valid call.
 */
type AllowedCustomizationOptions<T extends keyof CustomizationOptions> =
	AtLeastOne<Pick<CustomizationOptions, T>>;

/**
 * The catalog of customizable native elements, keyed by target name.
 *
 * A target is a stable name for an element the platform renders (as opposed to
 * a slot, which is a place where an app renders its own components). The
 * catalog is what makes the API typed end to end: the options accepted by each
 * target are declared here, and an unknown target is a type error at the call
 * site.
 *
 * Only elements listed here can be customized. A target the current page does
 * not have — a theme whose markup diverges, or a target belonging to the other
 * host — resolves successfully and logs a warning, as does a value a rule
 * refuses, so an app never breaks because of the store it happens to run on.
 */
export type Customization = {
	/**
	 * The storefront's add-to-cart button, on product pages, product grids
	 * and the quick shop.
	 *
	 * With options, every instance on the page is customized. `fontColor`,
	 * `backgroundColor`, `borderRadius` and `disabled` apply on any theme; `text` applies
	 * on the themes that render the button as a form input, which is most of
	 * them, and is ignored where a theme builds the label differently.
	 *
	 * Each button adds a different product, so this target can also be set
	 * with a resolver, which gets the product of each button:
	 *
	 * ```ts
	 * customization.set("add-to-cart-button", (product) => {
	 *   if (!product.tags?.includes("pre-order")) return; // leave it as it is
	 *   return { text: "Reservar" };
	 * });
	 * ```
	 */
	"add-to-cart-button": AllowedCustomizationOptions<
		"text" | "fontColor" | "backgroundColor" | "borderRadius" | "disabled"
	>;
	/**
	 * The storefront's installments panel: the payments block of the product
	 * page, which shows the instalment the product can be paid in and opens the
	 * store's payment-methods modal when tapped.
	 *
	 * It is the block as a whole — the payment discount, the instalment line,
	 * the card logos and the link that opens the modal — so hiding it removes
	 * the payment information from the product page without touching the
	 * instalments shown on product grids, which are
	 * {@link Customization."product-grid-installments"}.
	 *
	 * Present on every theme that supports the SDK, and on product pages only.
	 */
	"product-detail-installments": AllowedCustomizationOptions<"hidden">;
	/**
	 * The instalment line inside product **cards** — the "3x $33,33" shown
	 * under the price of each item in a product grid, carousel or
	 * related-products strip.
	 *
	 * The counterpart of {@link Customization."product-detail-installments"}, and
	 * independent of it: hiding this one clears the instalments from every
	 * card on the page without touching the product page's payments block,
	 * and hiding that one leaves the cards alone. A store that wants neither
	 * sends both.
	 *
	 * Every card on the page is customized, including the related products of
	 * a product page. Cards that
	 * appear later — pagination, infinite scroll — need another
	 * {@link CustomizationCommands.set}, as
	 * {@link CustomizationCommands.set} describes.
	 *
	 * A resolver receives each card's product, so installments can be hidden
	 * on some products only:
	 *
	 * ```ts
	 * customization.set("product-grid-installments", (product) =>
	 *   product.id % 2 === 1 ? { hidden: "always" } : undefined,
	 * );
	 * ```
	 *
	 * Present on every theme that supports the SDK.
	 */
	"product-grid-installments": AllowedCustomizationOptions<"hidden">;
	/**
	 * The price on the product page — the main one, next to the product name.
	 * Prices in product grids, carousels and quick shop are not affected.
	 *
	 * `text` replaces the price as shown, e.g. to express it per square metre.
	 * Only what the shopper reads changes: the amount the product is sold and
	 * charged at stays the same, and so do the discounts and installments the
	 * store computes from it.
	 *
	 * The store rewrites the price when the shopper selects a variant, so an
	 * app re-applies it on `product:variant_selected`.
	 */
	"product-detail-price": AllowedCustomizationOptions<"text">;
	/**
	 * The price on every product card in a grid: category, search and home
	 * listings, and the related products on a product page. The product
	 * page's own price is `product-detail-price`.
	 *
	 * Every card shows a different price, so this target is usually set with
	 * a resolver, which gets each card's product:
	 *
	 * ```ts
	 * customization.set("product-grid-item-price", (product) => {
	 *   const price = product.variants?.[0]?.price;
	 *   if (!price) return; // leave this card as it is
	 *   return { text: `${perSquareMetre(price)} / m²` };
	 * });
	 * ```
	 *
	 * As with `product-detail-price`, only what the shopper reads changes.
	 */
	"product-grid-item-price": AllowedCustomizationOptions<"text">;
	/**
	 * The compare-at price on the product page — the original, struck-through
	 * price shown next to {@link Customization."product-detail-price"} when the
	 * product is on sale. Compare-at prices in product grids, carousels and
	 * quick shop are not affected.
	 *
	 * `text` replaces the compare-at price as shown, e.g. to express it per
	 * square metre alongside the price. Only what the shopper reads changes:
	 * the amounts the store sells at and computes its discounts from stay the
	 * same. The store rewrites it when the shopper selects a variant, so an app
	 * re-applies `text` on `product:variant_selected`.
	 *
	 * `hidden` removes it from the product page, e.g. to show only the final
	 * price. The store hides this element by itself when the selected variant
	 * has no compare-at price; `hidden` never shows it in that case.
	 */
	"product-detail-compare-at-price": AllowedCustomizationOptions<
		"text" | "hidden"
	>;
	/**
	 * The compare-at price on every product card in a grid: category, search
	 * and home listings, and the related products on a product page. The
	 * product page's own compare-at price is
	 * {@link Customization."product-detail-compare-at-price"}.
	 *
	 * Every card shows a different compare-at price, so `text` is usually set
	 * with a resolver, which gets each card's product:
	 *
	 * ```ts
	 * customization.set("product-grid-item-compare-at-price", (product) => {
	 *   const compareAt = product.variants?.[0]?.compare_at_price;
	 *   if (!compareAt) return; // leave this card as it is
	 *   return { text: `${perSquareMetre(compareAt)} / m²` };
	 * });
	 * ```
	 *
	 * `hidden` applies to every card alike, so it is usually sent as plain
	 * options. As with `product-detail-compare-at-price`, only what the
	 * shopper reads changes.
	 */
	"product-grid-item-compare-at-price": AllowedCustomizationOptions<
		"text" | "hidden"
	>;
	/**
	 * The quantity selector of the product page's add-to-cart form — the
	 * input with its −/+ buttons. Quantity selectors in product grids, the
	 * quick shop and the cart are not affected.
	 *
	 * Hiding it removes the control only: the form still adds the quantity it
	 * holds (1 unless the shopper changed it), so an app that offers its own
	 * quantities usually also manages what is added, e.g. with
	 * `cart:before_update`. The space the selector took beside the
	 * add-to-cart button may stay on some themes, as may the "N in stock"
	 * line.
	 *
	 * ```ts
	 * customization.set("product-detail-quantity", { hidden: "always" });
	 * ```
	 *
	 * Selecting a variant does not undo it. Not present on themes whose
	 * product page has no quantity selector, nor on a few older themes; the
	 * call resolves with `not_found` there.
	 */
	"product-detail-quantity": AllowedCustomizationOptions<"hidden">;
	/**
	 * The quantity control of each line item in the cart — the input with its
	 * −/+ buttons, in the cart drawer and on the cart page.
	 *
	 * A resolver receives each line item, so the quantity can be locked on
	 * some items only, such as the components of a bundle:
	 *
	 * ```ts
	 * customization.set("cart-item-quantity", (item) =>
	 *   bundleItemIds.includes(item.id) ? { hidden: "always" } : undefined,
	 * );
	 * ```
	 *
	 * Changing a quantity keeps it. Adding a product re-renders the cart
	 * drawer's items, which drops it, so an app re-applies it on
	 * `cart:update`, as {@link CustomizationCommands.set} describes. On the
	 * cart page of some themes the columns after it shift into the space it
	 * leaves.
	 */
	"cart-item-quantity": AllowedCustomizationOptions<"hidden">;
	/**
	 * The variant selector of the product page's add-to-cart form — every
	 * variation (size, colour, …) with its select or buttons. Variant
	 * selectors in product grids, the quick shop and kit components are not
	 * affected.
	 *
	 * Hiding it removes the choice only: the form still adds the selected
	 * variant (the default one, unless the shopper picked another first), so
	 * an app that offers its own way of choosing usually also manages what is
	 * added, e.g. with `cart:before_update`.
	 *
	 * ```ts
	 * customization.set("product-detail-variants", { hidden: "always" });
	 * ```
	 *
	 * Selecting a variant does not undo it. Not present on products without
	 * variations, nor on a few older themes; the call resolves with
	 * `not_found` there.
	 */
	"product-detail-variants": AllowedCustomizationOptions<"hidden">;
	/**
	 * The instalment line under the cart's total — the "up to 6x $16,66"
	 * shown in the cart drawer and on the cart page.
	 *
	 * Independent of {@link Customization."product-detail-installments"} and
	 * {@link Customization."product-grid-installments"}: hiding it leaves the
	 * product page and the product cards alone, and hiding those leaves the
	 * cart alone. An app that replaces the store's financing copy with its own
	 * hides this line and renders its text in a slot such as
	 * `after_cart_summary`:
	 *
	 * ```ts
	 * customization.set("cart-installments", { hidden: "always" });
	 * ```
	 *
	 * The store updates the line whenever the cart changes, which does not undo
	 * `hidden`, so it does not need re-applying on cart updates.
	 *
	 * Only present on themes that show instalments in the cart; on the others
	 * the call resolves with `not_found`.
	 */
	"cart-installments": AllowedCustomizationOptions<"hidden">;
	/**
	 * The payment promotions of the product page: the "$90 with Bank transfer"
	 * line under the price, and the "10% off paying with Bank transfer" line of
	 * the payments panel. Both are hidden together.
	 *
	 * Different from {@link Customization."product-detail-installments"}, which
	 * hides the whole payments panel and leaves the line under the price. An app
	 * that replaces this copy with its own hides this target and renders its text
	 * in a slot such as `after_product_detail_price`:
	 *
	 * ```ts
	 * customization.set("product-detail-payment-promotions", { hidden: "always" });
	 * ```
	 *
	 * Selecting a variant does not undo it. Hiding the lines does not change the
	 * discount the shopper gets at checkout. Refused when `hidden` is not one of
	 * its modes.
	 *
	 * The line under the price is only on the page when the theme is set to show
	 * the price with the payment discount. The panel's line does not depend on
	 * that setting, so `applied` can count one line or both.
	 */
	"product-detail-payment-promotions": AllowedCustomizationOptions<"hidden">;
	/**
	 * The payment promotion line of product cards — the "$90 with Bank transfer"
	 * under the price — wherever they appear: grids, carousels and the related
	 * products of a product page. Independent of
	 * {@link Customization."product-detail-payment-promotions"}.
	 *
	 * Static options also reach the quick shop opened from a card:
	 *
	 * ```ts
	 * customization.set("product-grid-payment-promotions", { hidden: "always" });
	 * ```
	 *
	 * A resolver receives each card's product, so the line can be hidden on some
	 * products only. It does not reach the quick shop, which keeps showing the
	 * line of the products the resolver hides:
	 *
	 * ```ts
	 * customization.set("product-grid-payment-promotions", (product) =>
	 *   product.id % 2 === 1 ? { hidden: "always" } : undefined,
	 * );
	 * ```
	 *
	 * Cards that appear later — pagination, infinite scroll — need another
	 * {@link CustomizationCommands.set}. A few home page blocks of older themes
	 * are not product cards and keep their line. Refused when `hidden` is not one
	 * of its modes. Resolves with `not_found` when the theme is not set to show
	 * the price with the payment discount, since no card has the line then.
	 */
	"product-grid-payment-promotions": AllowedCustomizationOptions<"hidden">;
	/**
	 * The payment promotion line under the cart's total — the "or $90 with Bank
	 * transfer" shown in the cart drawer and on the cart page.
	 *
	 * Independent of {@link Customization."cart-installments"}. An app that
	 * replaces this copy with its own hides this line and renders its text in a
	 * slot such as `after_cart_summary`:
	 *
	 * ```ts
	 * customization.set("cart-payment-promotions", { hidden: "always" });
	 * ```
	 *
	 * The store updates the line whenever the cart changes, which does not undo
	 * `hidden`. Hiding the line does not change the discount the shopper gets at
	 * checkout. Refused when `hidden` is not one of its modes. Resolves with
	 * `not_found` when the theme is not set to show the price with the payment
	 * discount, since the cart has no line then.
	 */
	"cart-payment-promotions": AllowedCustomizationOptions<"hidden">;
	/**
	 * The delivery estimate of every shipping option listed by the product
	 * page's shipping calculator — the line under each option's name, such as
	 * "Arrives Friday 13/11".
	 *
	 * An app whose products ship later than the store estimates — pre-orders,
	 * made-to-order items — strikes the estimate through, or hides it, and
	 * renders its own date in a slot such as
	 * `after_product_detail_shipping_options`:
	 *
	 * ```ts
	 * customization.set("product-detail-shipping-estimate", {
	 *   textDecoration: "line-through",
	 * });
	 * ```
	 *
	 * With options, every option listed is customized alike. The store renders
	 * the list again on every calculation — a new zipcode, another variant —
	 * and the estimates of the new list are customized as they appear, so it
	 * does not need re-applying.
	 *
	 * Refused when `textDecoration` is not one of its keywords, or `hidden`
	 * not one of its modes. Before the shopper has calculated shipping there
	 * is no list, and the call resolves with `not_found`; so it does on an
	 * option that shows no estimate, and on a few older themes.
	 *
	 * Independent of {@link Customization."cart-shipping-estimate"}.
	 */
	"product-detail-shipping-estimate": AllowedCustomizationOptions<
		"textDecoration" | "hidden"
	>;
	/**
	 * The delivery estimate of every shipping option listed by the cart's
	 * shipping calculator, in the cart drawer and on the cart page — the
	 * counterpart of {@link Customization."product-detail-shipping-estimate"},
	 * with the same options:
	 *
	 * ```ts
	 * customization.set("cart-shipping-estimate", {
	 *   textDecoration: "line-through",
	 * });
	 * ```
	 *
	 * The store renders the list again whenever shipping is calculated, and
	 * the estimates of the new list are customized as they appear, so it does
	 * not need re-applying. It applies to the whole list: an app that only
	 * means it for carts holding certain products checks the cart before
	 * calling `set`, and calls `reset` once they are gone.
	 *
	 * Refused when `textDecoration` is not one of its keywords, or `hidden`
	 * not one of its modes. Before the shopper has calculated shipping there
	 * is no list, and the call resolves with `not_found`; so it does on an
	 * option that shows no estimate, and on a few older themes.
	 */
	"cart-shipping-estimate": AllowedCustomizationOptions<
		"textDecoration" | "hidden"
	>;
	/**
	 * The product page's shipping calculator, whole: the zipcode field, its
	 * button and the list of shipping options with their costs and estimates.
	 *
	 * An app selling products the store's shipping rates do not describe hides
	 * it and explains its own delivery terms in a slot:
	 *
	 * ```ts
	 * customization.set("product-detail-shipping-calculator", {
	 *   hidden: "always",
	 * });
	 * ```
	 *
	 * Selecting a variant does not undo it. Hiding the calculator changes
	 * nothing about the shipping the shopper is offered in the cart and at
	 * checkout. To keep the calculator and only invalidate its dates, use
	 * {@link Customization."product-detail-shipping-estimate"} instead.
	 *
	 * Refused when `hidden` is not one of its modes. Resolves with `not_found`
	 * when the store does not show the calculator on the product page.
	 */
	"product-detail-shipping-calculator": AllowedCustomizationOptions<"hidden">;
	/**
	 * The description of every shipping method in the checkout — the line
	 * under each method's name, such as the delivery estimate
	 * ("Arrives Friday 13/11").
	 *
	 * With options, every method listed is customized alike:
	 *
	 * ```ts
	 * customization.set("checkout-shipping-method-description", {
	 *   textDecoration: "line-through",
	 * });
	 * ```
	 *
	 * The checkout renders the list again when the shipping options change —
	 * a new zipcode, a recalculation — and the new elements come without the
	 * customization, so an app re-applies it on `shipping:update`, as
	 * {@link CustomizationCommands.set} describes. Before the shopper has
	 * calculated shipping there is no list, and the call resolves with
	 * `not_found`.
	 *
	 * Checkout only; on the storefront the call resolves with `not_found`.
	 */
	"checkout-shipping-method-description": AllowedCustomizationOptions<"textDecoration">;
	/**
	 * The background of the checkout page, painted behind its content:
	 *
	 * ```ts
	 * customization.set("checkout-background", { backgroundColor: "#f5efe6" });
	 * ```
	 *
	 * Only the page itself is painted. Surfaces that paint a background of
	 * their own on top of it — the panels, the header, modals — keep the
	 * Checkout's colour; the panels have targets of their own
	 * ({@link Customization."checkout-main-content"} and
	 * {@link Customization."checkout-order-summary"}).
	 *
	 * The page's text has to stay readable on the new colour, so a colour
	 * leaving it below 3:1 is refused with the ratio measured. `""` or
	 * {@link CustomizationCommands.reset} hands the background back to the
	 * Checkout.
	 */
	"checkout-background": AllowedCustomizationOptions<"backgroundColor">;
	/**
	 * The checkout's main column — the step indicator and the form of the
	 * current step (contact, shipping, payment). On desktop it sits beside
	 * {@link Customization."checkout-order-summary"}; on mobile the two stack.
	 *
	 * ```ts
	 * customization.set("checkout-main-content", {
	 *   backgroundColor: "#ffffff",
	 *   padding: "24px",
	 *   borderRadius: "16px",
	 *   boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
	 * });
	 * ```
	 *
	 * Only the column's own surface changes; the fields and labels inside keep
	 * the checkout's look. `backgroundColor` is refused when the column's text
	 * would fall below 3:1 against it.
	 *
	 * Only present in the checkout; on the storefront the call resolves with
	 * `not_found`.
	 */
	"checkout-main-content": AllowedCustomizationOptions<
		"backgroundColor" | "padding" | "borderRadius" | "boxShadow"
	>;
	/**
	 * The checkout's order summary — the line items, subtotal, shipping, total
	 * and the coupon link. On desktop it sits beside
	 * {@link Customization."checkout-main-content"}; on mobile the two stack.
	 *
	 * Takes the same options, independently: styling one leaves the other
	 * alone, and a bulk {@link CustomizationCommands.set} styles both in one
	 * call.
	 *
	 * Only present in the checkout; on the storefront the call resolves with
	 * `not_found`.
	 */
	"checkout-order-summary": AllowedCustomizationOptions<
		"backgroundColor" | "padding" | "borderRadius" | "boxShadow"
	>;
	/**
	 * The text fields of the checkout's forms — contact, shipping and billing
	 * details — as the field itself, not the group holding its label.
	 *
	 * Checkout only: on the storefront the call resolves with `not_found`.
	 * Every field on the page is customized, so an app can match the inputs
	 * to its own brand:
	 *
	 * ```ts
	 * customization.set("checkout-form-input", {
	 *   backgroundColor: "#ffffff",
	 *   borderColor: "#d0d5dd",
	 *   borderWidth: "1px",
	 *   borderRadius: "8px",
	 *   padding: "12px 16px",
	 * });
	 * ```
	 *
	 * `backgroundColor` is checked against the colour of the text the shopper
	 * types, and refused below 3:1.
	 */
	"checkout-form-input": AllowedCustomizationOptions<
		| "backgroundColor"
		| "borderColor"
		| "borderWidth"
		| "borderRadius"
		| "padding"
	>;
	/**
	 * The checkout's breadcrumb timeline — the step indicator (contact,
	 * shipping, payment) above the form of the current step.
	 *
	 * ```ts
	 * customization.set("checkout-breadcrumb-timeline", { hidden: "always" });
	 * ```
	 *
	 * An app that shows progress its own way hides it and renders its own in
	 * a slot. If the Checkout re-renders the timeline on a step change, the
	 * new one is not hidden, so an app re-applies it, as
	 * {@link CustomizationCommands.set} describes.
	 *
	 * Only present in the checkout; on the storefront the call resolves with
	 * `not_found`.
	 */
	"checkout-breadcrumb-timeline": AllowedCustomizationOptions<"hidden">;
};

/**
 * The name of a customizable element — the key an app passes to
 * {@link CustomizationCommands.set} and
 * {@link CustomizationCommands.reset}.
 */
export type CustomizationTarget = keyof Customization;

/**
 * Every value an app can read off a customizable element, declared once.
 *
 * This is the vocabulary of {@link CustomizationCommands.get}: each target in
 * {@link CustomizableElementValues} picks the subset it returns. Every option
 * a target accepts in {@link Customization} can be read back under the same
 * name, and every value it returns can be set.
 *
 * Styles are what the shopper sees at the moment of the call, as the browser
 * computed it, whichever stylesheet or theme setting it came from. So an app
 * can match the store it is installed in instead of guessing, even on a theme
 * that defines none of the theme CSS variables.
 */
export type CustomizationElementValues = {
	/** The element's visible label, trimmed. */
	text: string;
	/** The colour of the element's text, as `rgb()` or `rgba()`. */
	fontColor: string;
	/**
	 * The background the element's text sits on, as `rgb()` or `rgba()`: the
	 * element's own when it paints one, otherwise that of the nearest
	 * container that does.
	 *
	 * The same colour the contrast rule of `fontColor` is measured against, so
	 * a font colour derived from it can be checked before calling `set`.
	 */
	backgroundColor: string;
	/** The element's corner radius, e.g. `"40px"` for a pill-shaped button. */
	borderRadius: string;
	/** The colour of the element's border, as `rgb()` or `rgba()`. */
	borderColor: string;
	/** The width of the element's border, e.g. `"1px"`. */
	borderWidth: string;
	/**
	 * The element's inner spacing, always as four lengths — top, right,
	 * bottom, left, e.g. `"16px 24px 16px 24px"` — which `set` accepts back
	 * as is.
	 */
	padding: string;
	/**
	 * The element's shadow: `"none"`, or as the browser writes it, colour
	 * first, e.g. `"rgba(0, 0, 0, 0.15) 0px 4px 12px 0px"`. A single shadow can
	 * be passed back to `set` as is; a store's multi-layer shadow cannot.
	 */
	boxShadow: string;
	/**
	 * How the element is hidden by the Customization API: the mode last set
	 * with {@link CustomizationOptions.hidden}, or `"never"`. An element the
	 * store itself keeps hidden — a product with no instalments to show —
	 * reads `"never"` too.
	 */
	hidden: CustomizationHiddenMode;
	/**
	 * Whether the element is disabled by the Customization API: the value
	 * last set with {@link CustomizationOptions.disabled}, or `false`. A
	 * button the store itself disables — out of stock — reads `false` too.
	 */
	disabled: boolean;
	/**
	 * The lines drawn on the element's own text, e.g. `"line-through"`, or
	 * `"none"`. A string rather than {@link CustomizationTextDecoration}:
	 * the store may combine several (`"underline line-through"`), which the
	 * option cannot send but the element can show.
	 */
	textDecoration: string;
};

/**
 * Narrows {@link CustomizationElementValues} to the values a given target
 * returns. All of them, always: unlike options, a reading has no
 * "at least one".
 */
type ReadableElementValues<T extends keyof CustomizationElementValues> = Pick<
	CustomizationElementValues,
	T
>;

/**
 * The catalog of elements {@link CustomizationCommands.get} can read, keyed by
 * target name, mapped to the values each one returns.
 *
 * Every target of {@link Customization} is listed, returning the values named
 * like the options it accepts. When the page has several matching elements,
 * the values are those of the first one on screen.
 */
export type CustomizableElementValues = {
	/**
	 * The storefront's add-to-cart button. When the page has several (product
	 * grids, quick shop, a hidden placeholder some themes keep beside the real
	 * one), the values are those of the first one on screen.
	 */
	"add-to-cart-button": ReadableElementValues<
		"text" | "fontColor" | "backgroundColor" | "borderRadius" | "disabled"
	>;
	/** The product page's installments panel. */
	"product-detail-installments": ReadableElementValues<"hidden">;
	/** The instalment line of the first product card on screen. */
	"product-grid-installments": ReadableElementValues<"hidden">;
	/** The price on the product page, as the shopper reads it. */
	"product-detail-price": ReadableElementValues<"text">;
	/** The price of the first product card on screen, as the shopper reads it. */
	"product-grid-item-price": ReadableElementValues<"text">;
	/** The compare-at price on the product page. */
	"product-detail-compare-at-price": ReadableElementValues<"text" | "hidden">;
	/** The compare-at price of the first product card on screen. */
	"product-grid-item-compare-at-price": ReadableElementValues<
		"text" | "hidden"
	>;
	/** The product page's quantity selector. */
	"product-detail-quantity": ReadableElementValues<"hidden">;
	/** The quantity control of the first line item on screen. */
	"cart-item-quantity": ReadableElementValues<"hidden">;
	/** The product page's variant selector. */
	"product-detail-variants": ReadableElementValues<"hidden">;
	/** The instalment line under the cart's total. */
	"cart-installments": ReadableElementValues<"hidden">;
	/** The payment promotion lines of the product page. */
	"product-detail-payment-promotions": ReadableElementValues<"hidden">;
	/** The payment promotion line of the first product card on screen. */
	"product-grid-payment-promotions": ReadableElementValues<"hidden">;
	/** The payment promotion line under the cart's total. */
	"cart-payment-promotions": ReadableElementValues<"hidden">;
	/** The delivery estimate of the first shipping option on the product page. */
	"product-detail-shipping-estimate": ReadableElementValues<
		"textDecoration" | "hidden"
	>;
	/** The delivery estimate of the first shipping option in the cart. */
	"cart-shipping-estimate": ReadableElementValues<"textDecoration" | "hidden">;
	/** The product page's shipping calculator. */
	"product-detail-shipping-calculator": ReadableElementValues<"hidden">;
	/** The description of the first shipping method on screen, in the checkout. */
	"checkout-shipping-method-description": ReadableElementValues<"textDecoration">;
	/**
	 * The background of the checkout page, as the shopper sees it: the
	 * page's own, or the default white when the Checkout paints none.
	 */
	"checkout-background": ReadableElementValues<"backgroundColor">;
	/** The checkout's main column. */
	"checkout-main-content": ReadableElementValues<
		"backgroundColor" | "padding" | "borderRadius" | "boxShadow"
	>;
	/** The checkout's order summary. */
	"checkout-order-summary": ReadableElementValues<
		"backgroundColor" | "padding" | "borderRadius" | "boxShadow"
	>;
	/** The first text field of the checkout's forms on screen. */
	"checkout-form-input": ReadableElementValues<
		| "backgroundColor"
		| "borderColor"
		| "borderWidth"
		| "borderRadius"
		| "padding"
	>;
	/** The checkout's breadcrumb timeline. */
	"checkout-breadcrumb-timeline": ReadableElementValues<"hidden">;
};

/**
 * The name of a readable element — the key an app passes to
 * {@link CustomizationCommands.get}.
 */
export type ReadableCustomizationTarget = keyof CustomizableElementValues;

/**
 * A product as the store's state carries it, which is what a
 * {@link CustomizationResolver} receives.
 *
 * Only `id` and `name` are guaranteed. How much of the rest is there depends
 * on the store's `state_level`: `"minimal"` carries nothing else, `"light"`
 * carries part of it (variants and their prices included), and `"full"` all
 * of it — so check a field before using it.
 */
export type CustomizationProduct = Pick<ProductDetails, "id" | "name"> &
	Partial<Omit<ProductDetails, "id" | "name">>;

/**
 * What a {@link CustomizationResolver} receives for each element, per target.
 * It comes from the state, never from the page. *
 * A target listed here is resolved per element. A target that is not has no
 * per-element context: its resolver runs once, with no argument (see
 * {@link CustomizationContextOf}).
 */
export type CustomizationContext = {
	/** The product the button adds: the product page's, or each card's. */
	"add-to-cart-button": CustomizationProduct;
	/** Each card's product. */
	"product-grid-item-price": CustomizationProduct;
	/** Each card's product. */
	"product-grid-item-compare-at-price": CustomizationProduct;
	"product-grid-installments": CustomizationProduct;
	/** Each card's product. */
	"product-grid-payment-promotions": CustomizationProduct;
	/** Each line item, as the cart state carries it. */
	"cart-item-quantity": CartItem;
};

/**
 * What a resolver of target `K` receives: the target's entry in
 * {@link CustomizationContext}, or nothing for a target that has none — its
 * resolver then runs once, and what it returns applies to every matching
 * element, as options would.
 */
export type CustomizationContextOf<K extends CustomizationTarget> =
	K extends keyof CustomizationContext ? CustomizationContext[K] : undefined;

/**
 * Computes a target's options for each element on the page, from that
 * element's context — so every product card can get its own text, for
 * instance.
 *
 * Return the options for that element, or nothing to leave it as the store
 * renders it. A resolver that throws only affects its own element, and the
 * reason is reported in the result.
 *
 * Synchronous only: an app that needs data to decide fetches it first and
 * calls `set` afterwards. The resolver runs inside the app's worker, and only
 * the options it returns reach the page.
 */
export type CustomizationResolver<K extends CustomizationTarget> = (
	context: CustomizationContextOf<K>,
) => Customization[K] | undefined;

/**
 * Picks which element {@link CustomizationCommands.get} reads, from each
 * element's context — exactly what a {@link CustomizationResolver} of the
 * same target receives, so a rule written for `set` can select for `get`:
 *
 * ```ts
 * customization.get("add-to-cart-button", (product) => product.id === 1234);
 * ```
 *
 * A "find one": of the elements whose context made it return `true`, `get`
 * reads the first one on screen. Only `true` selects and `false` skips; any
 * other value is reported as an error, so a resolver copied from a `set`
 * (which returns options) cannot select every element by accident. A
 * predicate that throws only affects its own element.
 *
 * Synchronous only, and it runs inside the app's worker: only which elements
 * it selected reaches the page.
 */
export type CustomizationPredicate<K extends ReadableCustomizationTarget> = (
	context: CustomizationContextOf<K>,
) => boolean;

/**
 * Options for a target: the same options for every matching element, or a
 * {@link CustomizationResolver} computing them per element.
 */
export type CustomizationValue<K extends CustomizationTarget> =
	| Customization[K]
	| CustomizationResolver<K>;

/**
 * A set of customizations addressed by target — the argument of a bulk
 * {@link CustomizationCommands.set}. Each target takes options or a
 * resolver, and at least one target is required.
 */
export type CustomizationInput = AtLeastOne<{
	[K in CustomizationTarget]: CustomizationValue<K>;
}>;

/**
 * Why a {@link CustomizationCommands.set} or
 * {@link CustomizationCommands.reset} call did not take effect.
 *
 * The code is the part an app branches on; {@link CustomizationResult.reason}
 * is the same thing in words, for a log. Each code calls for a different
 * reaction, which is why they are distinguished:
 *
 * - `invalid_input` — the payload or the options were malformed. A bug in the
 *   app, fixable in the call itself — or an option the platform does not
 *   know yet, which an app built against newer types can feature-detect on:
 *   the `reason` names it (`unknown option "disabled"`). Platforms released
 *   before that check ignore an unknown option instead, so `get` is the way to
 *   confirm one took effect there.
 * - `unknown_target` — the target is not in the platform's catalog. Older
 *   platforms know fewer targets, so this is the code to feature-detect on.
 * - `not_found` — the target exists but the current page has no such element,
 *   as happens on a theme whose markup diverges. Nothing to retry with the
 *   same value on this page.
 * - `refused` — a rule rejected the value, e.g. a font colour that would not
 *   be readable on the element's background. The `reason` carries the
 *   measurement, so an app can correct the value and call again.
 * - `bridge_error` — the command never reached the page, or failed on the way
 *   back. Comes with {@link CustomizationResult.error}.
 */
export type CustomizationFailureCode =
	| "invalid_input"
	| "unknown_target"
	| "not_found"
	| "refused"
	| "bridge_error";

/**
 * The outcome of a {@link CustomizationCommands.set} or
 * {@link CustomizationCommands.reset} call.
 *
 * Neither method rejects: everything that can go wrong comes back here, so a
 * customization is checked by branching on the result rather than by wrapping
 * the call in `try`/`catch`:
 *
 * ```ts
 * const result = await customization.set("add-to-cart-button", options);
 *
 * if (!result.ok) {
 *   if (result.code === "refused") console.warn("bad value:", result.reason);
 *   return;
 * }
 * ```
 *
 * It is a union so that `ok` narrows: inside `if (!result.ok)`, `reason` is a
 * `string` and `code` is always there, with no optional-chaining ceremony.
 */
export type CustomizationResult =
	| {
			ok: true;
			/**
			 * How many elements were customized. A target can appear more than
			 * once on a page — the platform applies the customization to every
			 * instance it finds.
			 */
			applied: number;
			/**
			 * How many matching elements a rule turned down while others were
			 * customized. Usually `0`. A theme that keeps a hidden twin of an
			 * element (a disabled placeholder beside the real button, say) can
			 * report `applied: 1, refused: 1`, which is still a success: the
			 * element a shopper sees was customized.
			 *
			 * An app that wants all-or-nothing checks `refused === 0` — the
			 * platform deliberately does not impose that.
			 */
			refused: number;
	  }
	| {
			ok: false;
			/** What went wrong, for the app to branch on. */
			code: CustomizationFailureCode;
			/** The same thing in words, ready to log. Always present. */
			reason: string;
			/**
			 * Only set when `code` is `bridge_error`: an `Error` cannot cross
			 * the worker boundary, so a value refused on the page reports a
			 * `reason` alone.
			 */
			error?: Error;
	  };

/**
 * The outcome of a {@link CustomizationCommands.get} call: the target's
 * values, or why there are none.
 *
 * Failures are those of {@link CustomizationResult}. `not_found` means the
 * page has no such element (or none the predicate selected), and `unknown_target` that the platform cannot
 * read this target — older platforms read fewer, so this is the code to
 * feature-detect on.
 *
 * ```ts
 * const result = await customization.get("add-to-cart-button");
 * if (!result.ok) return; // keep the app's own defaults
 *
 * const { backgroundColor, borderRadius } = result.values;
 * ```
 */
export type CustomizationGetResult<K extends ReadableCustomizationTarget> =
	| {
			ok: true;
			/** The values the target returns, as the shopper sees them now. */
			values: CustomizableElementValues[K];
	  }
	| Extract<CustomizationResult, { ok: false }>;

/**
 * Worker-facing adapter for customizing native elements of the store's
 * interface, exposed on `NubeSDK` as `nube.api.getCustomization()`.
 *
 * Every method crosses the worker / main thread boundary via the internal
 * command channel and resolves with a {@link CustomizationResult} (or, for
 * `get`, a {@link CustomizationGetResult}). None rejects, so there is nothing
 * to catch: a failure of the channel itself
 * arrives as `ok: false` carrying the `Error` in `error`.
 */
export type CustomizationCommands = {
	/**
	 * Customizes a single target, applying the options to every matching
	 * element on the page.
	 *
	 * Changes only what is on the screen when it runs: an element that appears
	 * later is not customized, and the store's own code may rewrite the element
	 * and drop the change — a theme rewrites the add-to-cart label when the
	 * shopper selects a variant, for instance. Both moments are announced by
	 * events, so an app that wants the customization to persist re-applies it
	 * there:
	 *
	 * ```ts
	 * const customization = nube.api.getCustomization();
	 * const cta = { text: "Buy now", fontColor: "#111111" };
	 *
	 * const result = await customization.set("add-to-cart-button", cta);
	 * if (!result.ok) console.warn(result.reason);
	 *
	 * // the theme rewrites the label on variant selection
	 * nube.on("product:variant_selected", () => {
	 *   customization.set("add-to-cart-button", cta);
	 * });
	 *
	 * // new products appended to a grid (pagination, infinite scroll)
	 * nube.on("location:updated", () => {
	 *   customization.set("add-to-cart-button", cta);
	 * });
	 * ```
	 *
	 * Calling it repeatedly is safe: the element's original values are captured
	 * the first time it is customized, so `reset` still restores what the store
	 * itself renders.
	 *
	 * Pass a {@link CustomizationResolver} instead of options to compute them
	 * per element. With a resolver, the call succeeds when at least one
	 * element was customized, or when the resolver returned nothing for every
	 * element — like a `reset` with nothing to restore.
	 *
	 * @param target — The element to customize.
	 * @param options — The options for that target, narrowed to the ones it
	 *   accepts (at least one is required), or a resolver returning them.
	 */
	set<K extends CustomizationTarget>(
		target: K,
		options: CustomizationValue<K>,
	): Promise<CustomizationResult>;
	/**
	 * Customizes several targets at once, with the same semantics as the
	 * single-target form. Every resolver is computed before the call reaches
	 * the page, so the whole set is delivered at once.
	 *
	 * @param input — Options or a resolver per target; at least one target is
	 *   required.
	 */
	set(input: CustomizationInput): Promise<CustomizationResult>;
	/**
	 * Restores the store's original values for one target, including any
	 * option the app had changed.
	 *
	 * A target that was never customized is a no-op.
	 *
	 * @param target — The element to restore.
	 */
	reset(target: CustomizationTarget): Promise<CustomizationResult>;
	/**
	 * Restores the store's original values for several targets at once.
	 *
	 * @param targets — The elements to restore.
	 */
	reset(targets: CustomizationTarget[]): Promise<CustomizationResult>;
	/**
	 * Reads the values the shopper sees on a target — its colours, its corner
	 * radius, its label, whether it is hidden — so an app can render its own
	 * components to match the store instead of guessing. Every option a target
	 * accepts in `set` is read back here under the same name.
	 *
	 * Changes nothing on the page. It is a reading of the moment of the call:
	 * nothing is cached or watched, so an app that cares about a later change
	 * (a variant selection, a viewport crossing a breakpoint) reads again.
	 *
	 * ```ts
	 * const customization = nube.api.getCustomization();
	 * const result = await customization.get("add-to-cart-button");
	 *
	 * if (result.ok) {
	 *   render(<MyButton
	 *     background={result.values.backgroundColor}
	 *     radius={result.values.borderRadius}
	 *   />);
	 * }
	 * ```
	 *
	 * When the page has several matching elements — product grids, quick
	 * shop — pass a {@link CustomizationPredicate} to choose by product:
	 *
	 * ```ts
	 * const result = await customization.get(
	 *   "add-to-cart-button",
	 *   (product) => product.id === pdpProductId,
	 * );
	 * ```
	 *
	 * A predicate that selects nothing, or selects products without an
	 * element on this page, resolves with `not_found`; one that only fails
	 * (throws, or returns something other than a boolean) with
	 * `invalid_input`.
	 *
	 * Like `set` and `reset`, it never rejects. On a platform that predates
	 * it the call resolves with `ok: false` and `code: "bridge_error"`.
	 *
	 * @param target — The element to read.
	 * @param predicate — Optional: which element to read, by its context.
	 *   Without it, the first one on screen is read.
	 */
	get<K extends ReadableCustomizationTarget>(
		target: K,
		predicate?: CustomizationPredicate<K>,
	): Promise<CustomizationGetResult<K>>;
};

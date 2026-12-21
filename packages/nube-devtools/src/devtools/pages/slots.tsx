import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Divider } from "@/components/ui/divider";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@/components/ui/resizable";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useDevToolsTheme } from "@/contexts/devtools-theme-context";
import { useNubeSDKEventsContext } from "@/contexts/nube-sdk-events-context";
import Layout from "@/devtools/components/layout";
import { PanelDirectionToggle } from "@/devtools/components/panel-direction-toggle";
import { SearchInput } from "@/devtools/components/search-input";
import { UpdatedAt } from "@/devtools/components/updated-at";
import { usePanelDirection } from "@/hooks/use-panel-direction";
import {
	AVAILABLE_SLOTS_EXPRESSION,
	type AvailableSlots,
	type SlotItem,
	type SlotSection,
	filterAvailableSlots,
	flattenSlotGroups,
	groupAvailableSlots,
	parseAvailableSlots,
} from "@/utils/available-slots";
import { copyToClipboard } from "@/utils/file-utils";
import { readPageComponents } from "@/utils/page-components";
import {
	type SlotTarget,
	highlightPageSlots,
	inspectPageSlot,
	scrollToPageSlot,
} from "@/utils/page-slots";
import {
	SHOW_SLOTS_APP_ID,
	readShowSlots,
	writeShowSlots,
} from "@/utils/show-slots";
import { slotUsage } from "@/utils/slot-usage";
import {
	ChevronRightIcon,
	CopyIcon,
	InfoIcon,
	LayoutGridIcon,
	LocateFixedIcon,
	RefreshCwIcon,
	ScanSearchIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import tsx from "react-syntax-highlighter/dist/esm/languages/prism/tsx";
import {
	oneDark,
	oneLight,
} from "react-syntax-highlighter/dist/esm/styles/prism";
import { toast } from "sonner";

SyntaxHighlighter.registerLanguage("tsx", tsx);

const PANEL_WIDTH_KEY = "nube-devtools-slots-page-width";

/** Wait after the last dispatch before re-reading the page: events come in bursts. */
const REFRESH_DEBOUNCE = 150;

/** Same green the Components page gives to slots. */
const SLOT_HOVER_CLASS = "hover:bg-[rgba(124,219,110,0.15)]";

/** App ids rendering into each slot. */
type SlotUsage = Record<string, string[]>;

type PageRead = {
	slots: AvailableSlots | null;
	usage: SlotUsage;
	showSlots: boolean;
};

const readPageSlots = () =>
	new Promise<AvailableSlots | null>((resolve) => {
		chrome.devtools.inspectedWindow.eval(
			AVAILABLE_SLOTS_EXPRESSION,
			(result, exception) => {
				resolve(exception ? null : parseAvailableSlots(result));
			},
		);
	});

async function readPage(): Promise<PageRead> {
	const [slots, components, showSlots] = await Promise.all([
		readPageSlots(),
		readPageComponents(),
		readShowSlots(),
	]);

	const usage: SlotUsage = {};
	for (const [appId, appSlots] of Object.entries(components?.apps ?? {})) {
		// The "Show slots" labels are ours, not an app's.
		if (appId === SHOW_SLOTS_APP_ID) continue;
		for (const slotId of Object.keys(appSlots)) {
			usage[slotId] = [...(usage[slotId] ?? []), appId];
		}
	}

	return { slots, usage, showSlots };
}

const targetsOf = (
	slot: SlotItem,
	pick: string | null = null,
): SlotTarget[] => [{ slot: slot.slotId, pick }];

const outline = (slot: SlotItem, pick: string | null = null) =>
	void highlightPageSlots(
		targetsOf(slot, pick),
		pick === null ? slot.slotId : `${slot.slotId} · ${pick}`,
	);

const clearOutline = () => void highlightPageSlots([]);

export function Slots() {
	const { direction, toggleDirection, autoSaveId } =
		usePanelDirection(PANEL_WIDTH_KEY);

	const [page, setPage] = useState<PageRead | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [updatedAt, setUpdatedAt] = useState(0);
	const [search, setSearch] = useState("");
	const [selectedKey, setSelectedKey] = useState<string | null>(null);

	// A slow read must not replace what a later one already showed.
	const latestRefresh = useRef(0);
	const refresh = useCallback(async () => {
		const refreshId = ++latestRefresh.current;
		setIsLoading(true);
		const next = await readPage();
		if (refreshId !== latestRefresh.current) return;
		setPage(next);
		setIsLoading(false);
		setUpdatedAt(Date.now());
	}, []);

	// Slots come and go as the page renders, and a dispatch is the closest
	// signal of that; slots mounted without one show up on a manual refresh.
	const { events } = useNubeSDKEventsContext();
	const lastSeq = events.at(-1)?.record.seq ?? -1;
	// biome-ignore lint/correctness/useExhaustiveDependencies: lastSeq is the refresh trigger, not a value the effect reads
	useEffect(() => {
		const timeout = setTimeout(refresh, REFRESH_DEBOUNCE);
		return () => clearTimeout(timeout);
	}, [refresh, lastSeq]);

	// Never leave an outline on the page once the panel moves elsewhere.
	useEffect(() => clearOutline, []);

	// Selecting a slot also brings it into view; a floating slot no app
	// renders into has nothing on the page to scroll to.
	const select = useCallback(async (slot: SlotItem) => {
		setSelectedKey(slot.key);
		if (await scrollToPageSlot(targetsOf(slot))) outline(slot);
	}, []);

	const slots = page?.slots ?? null;
	const showSlots = page?.showSlots ?? false;
	const setShowSlots = (checked: boolean) =>
		setPage((current) => current && { ...current, showSlots: checked });
	const usage = page?.usage ?? {};

	const groups = useMemo(
		() => (slots ? groupAvailableSlots(slots) : null),
		[slots],
	);
	const visible = useMemo(
		() =>
			slots ? groupAvailableSlots(filterAvailableSlots(slots, search)) : null,
		[slots, search],
	);
	const selected = useMemo(
		() =>
			(groups &&
				selectedKey &&
				flattenSlotGroups(groups).find((slot) => slot.key === selectedKey)) ||
			null,
		[groups, selectedKey],
	);

	return (
		<Layout>
			<div className="flex h-full flex-col">
				<nav className="flex items-center justify-between px-1.5 py-1 border-b h-[33px] shrink-0">
					<div className="flex items-center min-w-0">
						<SidebarTrigger />
						<Divider />
						<Button
							variant="ghost"
							size="icon"
							className="h-6 w-6"
							title="Refresh the slots"
							onClick={refresh}
							disabled={isLoading}
						>
							<RefreshCwIcon
								className={`size-3 ${isLoading ? "animate-spin" : ""}`}
							/>
						</Button>
						<Divider />
						<LayoutGridIcon className="size-3 shrink-0" />
						<span className="ml-1.5 text-xs font-medium">Slots</span>
						<span className="ml-2 text-xs text-muted-foreground truncate hidden sm:inline">
							The places this page offers to your apps
						</span>
					</div>
					<div className="flex items-center gap-1.5 shrink-0 pr-1">
						<UpdatedAt timestamp={updatedAt} />
						<PanelDirectionToggle
							direction={direction}
							onToggle={toggleDirection}
						/>
						<TooltipProvider>
							<Tooltip>
								<TooltipTrigger asChild>
									<span className="inline-flex shrink-0">
										<InfoIcon className="size-3 text-muted-foreground" />
									</span>
								</TooltipTrigger>
								<TooltipContent className="max-w-xs space-y-1">
									<p>
										Hover a slot to outline it on the page; click it to scroll
										the page to it and see its details. An empty slot is drawn
										as a line.
									</p>
									<p>
										<strong>Show slots</strong> renders every slot's name inside
										it, so you can see them all at once.
									</p>
								</TooltipContent>
							</Tooltip>
						</TooltipProvider>
					</div>
				</nav>

				{slots && (
					<div className="flex items-center gap-1 px-1.5 py-1 border-b shrink-0">
						<div className="flex items-center flex-1 min-w-0 max-w-xs">
							<SearchInput
								value={search}
								onChange={setSearch}
								placeholder="Filter by slot, pick or section..."
							/>
						</div>
						<ShowSlotsSwitch
							className="pl-1"
							checked={showSlots}
							onChange={setShowSlots}
						/>
						<span className="ml-auto shrink-0 pr-1 text-xs text-muted-foreground">
							{slots.static.length} static · {slots.dynamic.length} dynamic
						</span>
					</div>
				)}

				<div className="flex-1 overflow-hidden">
					{groups && visible ? (
						<ResizablePanelGroup
							key={direction}
							autoSaveId={autoSaveId}
							storage={localStorage}
							direction={direction}
						>
							<ResizablePanel defaultSize={60}>
								<SlotList
									groups={visible}
									floating={groups.floating}
									ignored={slots?.ignored ?? 0}
									isFiltered={search.trim() !== ""}
									usage={usage}
									selectedKey={selectedKey}
									onSelect={select}
								/>
							</ResizablePanel>
							<ResizableHandle />
							<ResizablePanel>
								<SlotDetail slot={selected} apps={usage} />
							</ResizablePanel>
						</ResizablePanelGroup>
					) : (
						<div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
							{updatedAt === 0 ? (
								<p className="text-xs text-muted-foreground">
									Reading the page's slots...
								</p>
							) : (
								<>
									<p className="text-sm">This page does not list its slots</p>
									<p className="text-xs text-muted-foreground max-w-sm">
										Its NubeSDK version does not publish the list yet, or the
										SDK has not started, so the slots and their details can't be
										listed here. You can still see where they are on the page
										itself:
									</p>
									<ShowSlotsSwitch
										className="mt-1 rounded-md border px-2.5 py-1.5"
										label="Show slots on the page"
										checked={showSlots}
										onChange={setShowSlots}
									/>
									<p className="text-[11px] text-muted-foreground">
										Renders every slot's name inside it. Reloads the page.
									</p>
								</>
							)}
						</div>
					)}
				</div>
			</div>
		</Layout>
	);
}

/** Turns the slot labels on the page on or off, which reloads it. */
function ShowSlotsSwitch({
	checked,
	onChange,
	label = "Show slots",
	className = "",
}: {
	checked: boolean;
	onChange: (checked: boolean) => void;
	label?: string;
	className?: string;
}) {
	return (
		<label
			className={`flex items-center gap-1.5 shrink-0 text-xs ${className}`}
			title="Render every slot's name inside it. Reloads the page."
		>
			<Switch
				className="h-4 w-7 [&>span]:size-3 [&>span]:data-[state=checked]:translate-x-3"
				checked={checked}
				onCheckedChange={async (next) => {
					if (await writeShowSlots(next)) onChange(next);
					else toast.error("Could not change the page's slots display");
				}}
			/>
			{label}
		</label>
	);
}

type SelectionProps = {
	usage: SlotUsage;
	selectedKey: string | null;
	onSelect: (slot: SlotItem) => void;
};

function SlotList({
	groups,
	floating,
	ignored,
	isFiltered,
	...selection
}: SelectionProps & {
	/** What the filter left. */
	groups: ReturnType<typeof groupAvailableSlots>;
	/** Every floating slot of the page, so the map keeps its shape. */
	floating: SlotItem[];
	ignored: number;
	isFiltered: boolean;
}) {
	const sectionSlots = groups.sections.reduce(
		(total, section) => total + section.slots.length,
		0,
	);
	const isEmpty =
		groups.page.length + sectionSlots + groups.floating.length === 0;

	if (isEmpty) {
		return (
			<div className="flex h-full items-center justify-center px-4 text-center">
				<p className="text-xs text-muted-foreground">
					{isFiltered
						? "No slot matches the filter."
						: "No slots on this page right now."}
				</p>
			</div>
		);
	}

	return (
		<div className="h-full overflow-y-auto" onMouseLeave={clearOutline}>
			{groups.page.length > 0 && (
				<Group
					title="Page"
					count={groups.page.length}
					description="Placed by the page's layout"
				>
					<ul>
						{groups.page.map((slot) => (
							<SlotRow key={slot.key} slot={slot} {...selection} />
						))}
					</ul>
				</Group>
			)}

			{groups.sections.length > 0 && (
				<Group
					title="Sections"
					count={sectionSlots}
					description="Around the sections added to the page"
				>
					{groups.sections.map((section) => (
						<SectionRows key={section.key} section={section} {...selection} />
					))}
				</Group>
			)}

			{groups.floating.length > 0 && (
				<Group
					title="Floating"
					count={groups.floating.length}
					description="Rendered over the page"
				>
					<FloatingMap
						slots={floating}
						visible={groups.floating}
						{...selection}
					/>
				</Group>
			)}

			{ignored > 0 && (
				<p className="px-3 py-2 text-[11px] text-muted-foreground">
					{ignored} {ignored === 1 ? "entry" : "entries"} of the page's list
					left out for not having the expected shape.
				</p>
			)}
		</div>
	);
}

function Group({
	title,
	count,
	description,
	children,
}: {
	title: string;
	count: number;
	description: string;
	children: React.ReactNode;
}) {
	return (
		<details open className="group border-b last:border-b-0">
			<summary className="sticky top-0 z-10 flex h-6 cursor-pointer select-none list-none items-center gap-1.5 border-b bg-muted px-1.5 text-[11px] [&::-webkit-details-marker]:hidden">
				<ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
				<span className="font-medium uppercase tracking-wide">{title}</span>
				<span className="tabular-nums text-muted-foreground">{count}</span>
				<span className="ml-auto truncate text-muted-foreground">
					{description}
				</span>
			</summary>
			<div className="py-0.5">{children}</div>
		</details>
	);
}

function UsageBadge({ apps }: { apps: string[] | undefined }) {
	if (!apps?.length) return null;

	return (
		<Badge
			variant="outline"
			className="font-sans text-[10px] px-1 py-0 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
			title={`Rendered by ${apps.length === 1 ? "app" : "apps"} ${apps.join(", ")}`}
		>
			{apps.length === 1 ? `app ${apps[0]}` : `${apps.length} apps`}
		</Badge>
	);
}

function SlotRow({
	slot,
	usage,
	selectedKey,
	onSelect,
	indent = false,
}: SelectionProps & { slot: SlotItem; indent?: boolean }) {
	const isSelected = slot.key === selectedKey;

	return (
		<li>
			<button
				type="button"
				data-state={isSelected ? "selected" : undefined}
				aria-pressed={isSelected}
				className={`flex h-6 w-full min-w-0 items-center gap-1.5 pr-2 text-left font-mono text-[12px] data-[state=selected]:bg-accent ${
					isSelected ? "" : SLOT_HOVER_CLASS
				} ${indent ? "pl-7" : "pl-3"}`}
				onClick={() => onSelect(slot)}
				onMouseEnter={() => outline(slot)}
				onFocus={() => outline(slot)}
			>
				{slot.section && (
					<span className="w-9 shrink-0 font-sans text-[10px] uppercase tracking-wide text-muted-foreground">
						{slot.section.position}
					</span>
				)}
				<span className="truncate font-semibold" title={slot.slotId}>
					{slot.slotId}
				</span>
				<span className="ml-auto flex shrink-0 items-center gap-1 font-sans">
					{slot.isRepeatable && (
						<Badge
							variant="outline"
							className="text-[10px] px-1 py-0"
							title="One instance per item of a list, told apart by its pick"
						>
							repeatable × {slot.picks.length}
						</Badge>
					)}
					<UsageBadge apps={usage[slot.slotId]} />
				</span>
			</button>
		</li>
	);
}

function SectionRows({
	section,
	...selection
}: SelectionProps & { section: SlotSection }) {
	return (
		<div>
			<div className="flex h-6 items-center gap-1.5 pl-3 pr-2 text-[11px]">
				<span className="tabular-nums text-muted-foreground">
					#{section.index}
				</span>
				<span className="font-medium">{section.type || "section"}</span>
				<span
					className="truncate font-mono text-muted-foreground"
					title={section.id}
				>
					{section.id}
				</span>
			</div>
			<ul>
				{section.slots.map((slot) => (
					<SlotRow key={slot.key} slot={slot} indent {...selection} />
				))}
			</ul>
		</div>
	);
}

/** Where each known floating slot sits on the screen. */
const FLOATING_AREAS: Record<string, { area: string; label: string }> = {
	bar_top_stacked: { area: "stk", label: "bar_top_stacked" },
	bar_top: { area: "top", label: "bar_top" },
	bar_top_sticky: { area: "tst", label: "bar_top_sticky" },
	drawer_left: { area: "dl", label: "drawer_left" },
	drawer_right: { area: "dr", label: "drawer_right" },
	corner_top_left: { area: "ctl", label: "top_left" },
	edge_top_center: { area: "etc", label: "top_center" },
	corner_top_right: { area: "ctr", label: "top_right" },
	edge_left_center: { area: "elc", label: "left_center" },
	modal_content: { area: "mod", label: "modal_content" },
	edge_right_center: { area: "erc", label: "right_center" },
	corner_bottom_left: { area: "cbl", label: "bottom_left" },
	edge_bottom_center: { area: "ebc", label: "bottom_center" },
	corner_bottom_right: { area: "cbr", label: "bottom_right" },
	bar_bottom_sticky: { area: "bst", label: "bar_bottom_sticky" },
	bar_bottom: { area: "bot", label: "bar_bottom" },
	overlay_effect: { area: "ovl", label: "overlay_effect" },
};

const FLOATING_TEMPLATE = `
	"stk stk stk stk stk"
	"top top top top top"
	"tst tst tst tst tst"
	"dl  ctl etc ctr dr"
	"dl  elc mod erc dr"
	"dl  cbl ebc cbr dr"
	"bst bst bst bst bst"
	"bot bot bot bot bot"
	"ovl ovl ovl ovl ovl"
`;

/**
 * The floating slots drawn where they show up on the screen. A place the
 * page does not offer stays in the drawing, dashed; a slot this drawing does
 * not know is listed below it.
 */
function FloatingMap({
	slots,
	visible,
	...selection
}: SelectionProps & { slots: SlotItem[]; visible: SlotItem[] }) {
	const { usage, selectedKey, onSelect } = selection;
	const byId = new Map(slots.map((slot) => [slot.slotId, slot]));
	const visibleIds = new Set(visible.map((slot) => slot.slotId));
	const others = visible.filter((slot) => !(slot.slotId in FLOATING_AREAS));

	return (
		<>
			<div
				className="mx-3 my-2 grid max-w-md gap-1 rounded-md border bg-muted/40 p-1.5"
				style={{
					gridTemplateAreas: FLOATING_TEMPLATE,
					gridTemplateColumns: "1.5rem repeat(3, minmax(0, 1fr)) 1.5rem",
				}}
			>
				{Object.entries(FLOATING_AREAS).map(([slotId, { area, label }]) => {
					const slot = byId.get(slotId);
					const isDrawer = area === "dl" || area === "dr";
					const isMiddle = area.length === 3 && /^[cem]/.test(area);
					const isSelected = slot !== undefined && slot.key === selectedKey;
					const isUsed = (usage[slotId]?.length ?? 0) > 0;

					return (
						<button
							key={slotId}
							type="button"
							disabled={!slot}
							data-state={isSelected ? "selected" : undefined}
							aria-pressed={isSelected}
							title={slot ? slotId : `${slotId} is not offered on this page`}
							className={`relative flex min-w-0 items-center justify-center rounded-sm border px-1 font-mono text-[10px] leading-none ${
								isMiddle || isDrawer ? "min-h-8" : "h-5"
							} ${
								slot
									? "cursor-pointer border-[rgba(124,219,110,0.7)] bg-[rgba(124,219,110,0.1)] hover:bg-[rgba(124,219,110,0.3)] data-[state=selected]:bg-accent data-[state=selected]:ring-1 data-[state=selected]:ring-ring"
									: "border-dashed text-muted-foreground/50"
							} ${slot && !visibleIds.has(slotId) ? "opacity-30" : ""}`}
							style={{ gridArea: area }}
							onClick={() => slot && onSelect(slot)}
							onMouseEnter={() => slot && outline(slot)}
							onFocus={() => slot && outline(slot)}
						>
							<span
								className={`truncate ${
									isDrawer ? "[writing-mode:vertical-rl] rotate-180" : ""
								}`}
							>
								{label}
							</span>
							{isUsed && (
								<span
									className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-emerald-500"
									title={`Rendered by ${usage[slotId].join(", ")}`}
								/>
							)}
						</button>
					);
				})}
			</div>
			{others.length > 0 && (
				<ul>
					{others.map((slot) => (
						<SlotRow key={slot.key} slot={slot} {...selection} />
					))}
				</ul>
			)}
		</>
	);
}

const KIND_LABELS: Record<SlotItem["kind"], string> = {
	page: "Page slot",
	floating: "Floating slot",
	section: "Section slot",
};

function DetailRow({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<>
			<span className="text-muted-foreground">{label}</span>
			<span className="break-all">{children}</span>
		</>
	);
}

function SlotDetail({
	slot,
	apps,
}: {
	slot: SlotItem | null;
	apps: SlotUsage;
}) {
	if (!slot) {
		return (
			<div className="flex h-full items-center justify-center px-4 text-center">
				<p className="text-xs text-muted-foreground max-w-xs">
					Hover a slot to see where it is on the page, or select one to see its
					details.
				</p>
			</div>
		);
	}

	const usedBy = apps[slot.slotId] ?? [];
	const notFound = () => toast.error("It is not on the page right now");

	const copyName = () =>
		copyToClipboard(
			slot.slotId,
			() => toast.success("Slot name copied to clipboard"),
			(error) => toast.error(error),
		);

	return (
		<div className="flex h-full flex-col">
			<div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b shrink-0">
				<div className="min-w-0">
					<span className="text-[10px] uppercase tracking-wide text-muted-foreground">
						{KIND_LABELS[slot.kind]}
					</span>
					<div
						className="truncate text-xs font-medium font-mono"
						title={slot.slotId}
					>
						{slot.slotId}
					</div>
				</div>
				<div className="flex items-center gap-1 shrink-0">
					<Button
						variant="ghost"
						size="icon"
						className="h-6 w-6"
						title="Copy the slot name"
						onClick={copyName}
					>
						<CopyIcon className="size-3" />
					</Button>
					<Button
						variant="ghost"
						size="icon"
						className="h-6 w-6"
						title="Scroll the page to it"
						onClick={async () => {
							if (await scrollToPageSlot(targetsOf(slot))) outline(slot);
							else notFound();
						}}
					>
						<LocateFixedIcon className="size-3" />
					</Button>
					<Button
						variant="ghost"
						size="icon"
						className="h-6 w-6"
						title="Inspect in the Elements panel"
						onClick={async () => {
							if (!(await inspectPageSlot(targetsOf(slot)))) notFound();
						}}
					>
						<ScanSearchIcon className="size-3" />
					</Button>
				</div>
			</div>

			<div className="flex-1 overflow-y-auto p-3 space-y-3">
				<div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[11px]">
					<DetailRow label="Rendered by">
						{usedBy.length > 0
							? usedBy.map((appId) => `app ${appId}`).join(", ")
							: "No app yet"}
					</DetailRow>
					{slot.section ? (
						<>
							<DetailRow label="Position">
								{slot.section.position} the section
							</DetailRow>
							<DetailRow label="Section">{slot.section.type}</DetailRow>
							<DetailRow label="Section id">
								<span className="font-mono">{slot.section.id}</span>
							</DetailRow>
							<DetailRow label="Section index">{slot.section.index}</DetailRow>
						</>
					) : (
						<DetailRow label="Repeatable">
							{slot.isRepeatable ? "yes" : "no"}
						</DetailRow>
					)}
				</div>

				{slot.isRepeatable && (
					<div className="space-y-1" onMouseLeave={clearOutline}>
						<span className="text-[10px] uppercase tracking-wide text-muted-foreground">
							Picks · {slot.picks.length}
						</span>
						<p className="text-[11px] text-muted-foreground">
							One instance of the slot per pick. Hover a pick to outline its
							instance, click to scroll to it.
						</p>
						<div className="flex flex-wrap gap-1">
							{slot.picks.map((pick) => (
								<button
									key={pick}
									type="button"
									className={`rounded border px-1.5 py-0.5 font-mono text-[11px] cursor-pointer ${SLOT_HOVER_CLASS}`}
									onMouseEnter={() => outline(slot, pick)}
									onFocus={() => outline(slot, pick)}
									onClick={async () => {
										if (await scrollToPageSlot(targetsOf(slot, pick))) {
											outline(slot, pick);
										} else notFound();
									}}
								>
									{pick}
								</button>
							))}
						</div>
					</div>
				)}
				<SlotUsageExample slot={slot} />
			</div>
		</div>
	);
}

/** How an app renders into the slot. */
function SlotUsageExample({ slot }: { slot: SlotItem }) {
	const { theme } = useDevToolsTheme();
	const isDarkMode = theme === "dark";
	const { hint, code } = slotUsage(slot);

	return (
		<div className="space-y-1">
			<span className="text-[10px] uppercase tracking-wide text-muted-foreground">
				Usage
			</span>
			<p className="text-[11px] text-muted-foreground">{hint}</p>
			<div className="overflow-hidden rounded border">
				<SyntaxHighlighter
					language="tsx"
					style={isDarkMode ? oneDark : oneLight}
					customStyle={{
						margin: 0,
						padding: "8px 10px",
						fontSize: "11px",
						lineHeight: "1.5",
						tabSize: 2,
						backgroundColor: isDarkMode ? "#1e1e1e" : "#f8f9fa",
						border: "none",
					}}
					codeTagProps={{ style: { fontSize: "inherit" } }}
				>
					{code}
				</SyntaxHighlighter>
			</div>
		</div>
	);
}

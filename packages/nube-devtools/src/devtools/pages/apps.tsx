import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@/components/ui/resizable";
import type { NubeSDKEvent } from "@/contexts/nube-sdk-apps-context";
import {
	AppDetailEmpty,
	AppDetailPanel,
	AppList,
	AppsHeader,
} from "@/devtools/components/apps";
import { EmptyState } from "@/devtools/components/empty-state";
import Layout from "@/devtools/components/layout";
import { PanelDirectionToggle } from "@/devtools/components/panel-direction-toggle";
import { SearchInput } from "@/devtools/components/search-input";
import {
	useAppRendering,
	useApps,
	useBlockedApps,
	useLocalModeApp,
	useScriptStatuses,
} from "@/devtools/hooks";
import { usePanelDirection } from "@/hooks/use-panel-direction";
import { track } from "@/utils/analytics";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "nube-devtools-apps-panel-size";
const SEARCH_STORAGE_KEY = "nube-devtools-apps-filter-search";

export function Apps() {
	const { direction, toggleDirection, autoSaveId } =
		usePanelDirection(STORAGE_KEY);
	const { apps, isLoaded, refresh, isRefreshing } = useApps();
	const { blockedApps, isBlocked, setBlocked } = useBlockedApps();
	const localModeApp = useLocalModeApp();

	const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
	const [filter, setFilter] = useState(
		() => localStorage.getItem(SEARCH_STORAGE_KEY) || "",
	);

	useEffect(() => {
		localStorage.setItem(SEARCH_STORAGE_KEY, filter);
	}, [filter]);

	// Blocked apps live in the page's sessionStorage, so they must show up even
	// when the inspected page no longer reports them as installed.
	const allApps = useMemo<NubeSDKEvent[]>(() => {
		const missingBlockedApps = blockedApps
			.filter((blocked) => !apps.some((app) => app.data.id === blocked.id))
			.map((blocked) => ({ id: `blocked:${blocked.id}`, data: blocked }));
		// Sorted so an app keeps its place when the page starts reporting it.
		return [...apps, ...missingBlockedApps].sort((a, b) =>
			a.data.id.localeCompare(b.data.id),
		);
	}, [apps, blockedApps]);

	const scriptStatuses = useScriptStatuses(allApps);
	const rendering = useAppRendering();

	const isAppOnline = (app: NubeSDKEvent) =>
		scriptStatuses[app.data.script] === "online" && !isBlocked(app.data.id);

	const handleRefresh = () => {
		track("apps_refresh");
		return refresh();
	};

	const filteredApps = useMemo(() => {
		const query = filter.trim().toLowerCase();
		if (!query) return allApps;
		return allApps.filter(
			(app) =>
				app.data.id.toLowerCase().includes(query) ||
				app.data.script.toLowerCase().includes(query),
		);
	}, [allApps, filter]);

	const onlineCount = allApps.filter(isAppOnline).length;
	const selectedApp =
		allApps.find((app) => app.data.id === selectedAppId) ?? null;

	return (
		<Layout>
			<div className="flex h-full flex-col">
				<AppsHeader
					total={allApps.length}
					online={onlineCount}
					isRefreshing={isRefreshing}
					onRefresh={handleRefresh}
				/>
				<div className="flex items-center gap-1 px-1.5 py-1 border-b shrink-0">
					<div className="flex items-center flex-1 min-w-0 max-w-xs">
						<SearchInput
							value={filter}
							onChange={setFilter}
							placeholder="Filter by app or script..."
						/>
					</div>
					<div className="ml-auto flex items-center shrink-0">
						<PanelDirectionToggle
							direction={direction}
							onToggle={toggleDirection}
						/>
					</div>
				</div>
				<div className="flex-1 overflow-hidden">
					{!isLoaded ? (
						<div className="flex h-full items-center justify-center gap-2 text-sm">
							<Loader2 className="size-3 animate-spin" />
							Loading apps...
						</div>
					) : allApps.length === 0 ? (
						<EmptyState
							text="No apps found"
							buttonText={isRefreshing ? "Refreshing..." : "Refresh apps"}
							onButtonClick={handleRefresh}
							isLoading={isRefreshing}
						/>
					) : (
						<ResizablePanelGroup
							key={direction}
							autoSaveId={autoSaveId}
							storage={localStorage}
							direction={direction}
						>
							<ResizablePanel defaultSize={35} minSize={20}>
								<AppList
									apps={filteredApps}
									selectedAppId={selectedApp?.id}
									localModeAppIds={localModeApp?.entryIds}
									isReplacedScript={localModeApp?.type === "existing"}
									isAppBlocked={isBlocked}
									scriptStatuses={scriptStatuses}
									onSelect={(app) => setSelectedAppId(app.data.id)}
								/>
							</ResizablePanel>
							<ResizableHandle />
							<ResizablePanel>
								{selectedApp ? (
									<AppDetailPanel
										app={selectedApp}
										scriptStatus={scriptStatuses[selectedApp.data.script]}
										isLocalMode={
											localModeApp?.entryIds.includes(selectedApp.data.id) ??
											false
										}
										isReplacedScript={
											(localModeApp?.entryIds.includes(selectedApp.data.id) ??
												false) &&
											localModeApp?.type === "existing"
										}
										isBlocked={isBlocked(selectedApp.data.id)}
										rendering={rendering[selectedApp.data.id]}
										onBlockedChange={(blocked) => {
											track("app_block_toggle", { enabled: blocked });
											setBlocked(selectedApp.data, blocked);
										}}
									/>
								) : (
									<AppDetailEmpty />
								)}
							</ResizablePanel>
						</ResizablePanelGroup>
					)}
				</div>
			</div>
		</Layout>
	);
}

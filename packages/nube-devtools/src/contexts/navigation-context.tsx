import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

export const PAGES = {
	EVENTS: "events",
	LOGS: "logs",
	STORAGES: "storages",
	APPS: "apps",
	LOCAL_MODE: "local-mode",
	COMPONENTS: "components",
	SLOTS: "slots",
	SVG_CONVERT: "svg-convert",
	STATE: "state",
	API_CALLS: "api-calls",
	PERFORMANCE: "performance",
	AUTO_SLOTS: "auto-slots",
	SETTINGS: "settings",
} as const;

export type Page = (typeof PAGES)[keyof typeof PAGES];

type NavigationContextType = {
	currentPage: Page;
	navigate: (page: Page) => void;
};

const NavigationContext = createContext<NavigationContextType | undefined>(
	undefined,
);

export function NavigationProvider({ children }: { children: ReactNode }) {
	const [currentPage, setCurrentPage] = useState<Page>(() => {
		const stored = localStorage.getItem("currentPage");
		// The Logs page replaced the Errors page: keep the panel where it was.
		const savedPage = stored === "errors" ? PAGES.LOGS : stored;
		return Object.values(PAGES).includes(savedPage as Page)
			? (savedPage as Page)
			: PAGES.APPS;
	});

	useEffect(() => {
		localStorage.setItem("currentPage", currentPage);
	}, [currentPage]);

	const navigate = (page: Page) => {
		setCurrentPage(page);
	};

	return (
		<NavigationContext.Provider value={{ currentPage, navigate }}>
			{children}
		</NavigationContext.Provider>
	);
}

export function useNavigation() {
	const context = useContext(NavigationContext);
	if (context === undefined) {
		throw new Error("useNavigation must be used within a NavigationProvider");
	}
	return context;
}

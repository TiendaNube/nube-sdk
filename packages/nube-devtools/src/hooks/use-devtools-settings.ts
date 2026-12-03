import {
	APPLY_SETTINGS_ACTION,
	DEFAULT_SETTINGS,
	type DevToolsSettings,
	SETTINGS_STORAGE_KEY,
	loadSettings,
	parseSettings,
	storeSettings,
} from "@/utils/settings";
import { useCallback, useEffect, useRef, useState } from "react";

/** Has the service worker turn the settings into network rules. */
async function applySettings(
	settings: DevToolsSettings,
): Promise<DevToolsSettings> {
	const response = (await chrome.runtime.sendMessage({
		action: APPLY_SETTINGS_ACTION,
		payload: settings,
	})) as { settings?: DevToolsSettings; error?: string } | undefined;

	if (!response?.settings) {
		throw new Error(response?.error ?? "Could not save the settings");
	}
	return response.settings;
}

/**
 * Re-applies the saved settings once, so the rules match them again, e.g.
 * after an update. Called where it runs on every panel open, whatever tab is
 * shown.
 */
export function useApplySavedSettings() {
	useEffect(() => {
		applySettings(loadSettings()).catch((error) =>
			console.error("[NubeSDK DevTools] failed to apply the settings", error),
		);
	}, []);
}

/**
 * The DevTools settings, kept in the extension's `localStorage`. `settings`
 * is null until they are loaded. `update` resolves once the service worker
 * has applied the change, so a page reload right after it already uses the
 * new rules.
 */
export function useDevToolsSettings() {
	const [settings, setSettings] = useState<DevToolsSettings | null>(null);
	const current = useRef<DevToolsSettings | null>(null);
	current.current = settings;

	useEffect(() => {
		setSettings(loadSettings());

		// Another panel may change them too.
		const onStorage = (event: StorageEvent) => {
			if (event.key === SETTINGS_STORAGE_KEY) {
				setSettings(parseSettings(event.newValue));
			}
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, []);

	const update = useCallback(async (changes: Partial<DevToolsSettings>) => {
		const next = { ...(current.current ?? DEFAULT_SETTINGS), ...changes };
		const applied = await applySettings(next);
		storeSettings(applied);
		setSettings(applied);
		return applied;
	}, []);

	return { settings, update };
}

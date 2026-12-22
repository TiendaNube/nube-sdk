import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Divider } from "@/components/ui/divider";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import Layout from "@/devtools/components/layout";
import { useDevToolsSettings } from "@/hooks/use-devtools-settings";
import { track } from "@/utils/analytics";
import {
	type DevToolsSettings,
	changesPageLoad,
	isValidSdkUrl,
} from "@/utils/settings";
import { RotateCw, SettingsIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";

const SettingRow = ({
	id,
	title,
	description,
	checked,
	disabled,
	onCheckedChange,
	children,
}: {
	id: string;
	title: string;
	description: ReactNode;
	checked: boolean;
	disabled?: boolean;
	onCheckedChange: (checked: boolean) => void;
	children?: ReactNode;
}) => (
	<div className="flex items-start gap-3 py-3">
		<Switch
			id={id}
			checked={checked}
			disabled={disabled}
			onCheckedChange={onCheckedChange}
			className="mt-0.5"
		/>
		<div className="flex-1 min-w-0 space-y-1">
			<label
				htmlFor={id}
				className={`text-sm font-medium ${disabled ? "opacity-50" : ""}`}
			>
				{title}
			</label>
			<p className="text-xs text-muted-foreground">{description}</p>
			{children}
		</div>
	</div>
);

const SettingsGroup = ({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) => (
	<section className="space-y-2">
		<h2 className="px-1 text-xs font-medium text-muted-foreground">{title}</h2>
		<Card className="border-border bg-card">
			<CardContent className="px-4 divide-y">{children}</CardContent>
		</Card>
	</section>
);

/** Reports the switches that changed, never the SDK URL itself. */
function trackSettingChanges(
	before: DevToolsSettings,
	after: DevToolsSettings,
) {
	for (const setting of ["forceSdkFromUrl", "forceSdkAutoSlots"] as const) {
		if (before[setting] !== after[setting]) {
			track("setting_change", { setting, enabled: after[setting] });
		}
	}
}

export function SettingsPage() {
	const { settings, update } = useDevToolsSettings();
	const [sdkUrl, setSdkUrl] = useState("");

	// Follows the saved URL (on load, and when it changes elsewhere).
	const savedSdkUrl = settings?.sdkUrl;
	useEffect(() => {
		if (savedSdkUrl !== undefined) setSdkUrl(savedSdkUrl);
	}, [savedSdkUrl]);

	// Reloads the inspected page when the change affects how it loads. `update`
	// resolves once the new rules are in place, so the reload already uses them.
	const save = (changes: Parameters<typeof update>[0]) => {
		const before = settings;
		update(changes)
			.then((after) => {
				if (before) trackSettingChanges(before, after);
				if (before && changesPageLoad(before, after)) {
					chrome.devtools.inspectedWindow.reload();
				}
			})
			.catch((error) => {
				toast.error("Could not save the settings", {
					description: String(error),
				});
			});
	};

	const trimmedUrl = sdkUrl.trim();
	const urlIsValid = isValidSdkUrl(trimmedUrl);
	const urlError = trimmedUrl !== "" && !urlIsValid;

	// Saved when it is valid; an invalid one stays local and keeps the last saved URL.
	const saveUrl = () => {
		if (settings && urlIsValid && trimmedUrl !== settings.sdkUrl) {
			save({ sdkUrl: trimmedUrl });
		}
	};

	return (
		<Layout>
			<div className="flex h-full flex-col">
				<nav className="flex items-center justify-between px-1.5 py-1 border-b h-[33px] shrink-0">
					<div className="flex items-center min-w-0">
						<SidebarTrigger />
						<Divider />
						<SettingsIcon className="size-3 shrink-0" />
						<span className="ml-1.5 text-xs font-medium">Settings</span>
						<span className="ml-2 text-xs text-muted-foreground truncate hidden sm:inline">
							Apply to every website. Changes reload the page
						</span>
					</div>
					<Button
						variant="ghost"
						size="sm"
						className="h-6 text-xs"
						onClick={() => chrome.devtools.inspectedWindow.reload()}
					>
						<RotateCw className="size-3" />
						Reload page
					</Button>
				</nav>
				<div className="flex-1 overflow-y-auto p-4 flex justify-center">
					{settings && (
						<div className="w-full max-w-lg space-y-4">
							<SettingsGroup title="Debug">
								<SettingRow
									id="setting-force-sdk-from-url"
									title="Load NubeSDK from URL"
									description="Loads the NubeSDK vanilla-adapter from a specific URL instead of the current production version. Used to run tests against old or unreleased versions."
									checked={settings.forceSdkFromUrl}
									disabled={!urlIsValid}
									onCheckedChange={(checked) =>
										save(
											checked
												? {
														forceSdkFromUrl: true,
														forceSdkAutoSlots: false,
														sdkUrl: trimmedUrl,
													}
												: { forceSdkFromUrl: false, sdkUrl: trimmedUrl },
										)
									}
								>
									<Input
										type="url"
										aria-label="vanilla-adapter URL"
										aria-invalid={urlError}
										placeholder="https://nsk-cdn-static.tiendanube.com/vanilla-adapter-<version>.min.js"
										value={sdkUrl}
										onChange={(event) => setSdkUrl(event.target.value)}
										onBlur={saveUrl}
										onKeyDown={(event) => {
											if (event.key === "Enter") saveUrl();
										}}
										className="mt-2 h-8 font-mono text-xs"
									/>
									{urlError && (
										<p className="text-xs text-destructive">
											Enter an http or https URL.
										</p>
									)}
								</SettingRow>
							</SettingsGroup>
							<SettingsGroup title="Beta Features">
								<SettingRow
									id="setting-force-sdk-auto-slots"
									title="Activate NubeSDK auto-slots"
									description="Enables auto-slots mode for Open FTP or deprecated themes without SDK support. Use this to validate your app against this mode or generate adjustment scripts for existing stores."
									checked={settings.forceSdkAutoSlots}
									onCheckedChange={(checked) =>
										save(
											checked
												? { forceSdkAutoSlots: true, forceSdkFromUrl: false }
												: { forceSdkAutoSlots: false },
										)
									}
								/>
							</SettingsGroup>
						</div>
					)}
				</div>
			</div>
		</Layout>
	);
}

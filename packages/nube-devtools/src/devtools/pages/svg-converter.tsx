import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Divider } from "@/components/ui/divider";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useDevToolsTheme } from "@/contexts/devtools-theme-context";
import Layout from "@/devtools/components/layout";
import { useDynamicWidth } from "@/devtools/hooks";
import { convertSvgToNubeSDK, copyToClipboard, downloadFile } from "@/utils";
import { track } from "@/utils/analytics";
import { CodeXmlIcon, CopyIcon, DownloadIcon } from "lucide-react";
import { useState } from "react";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import tsx from "react-syntax-highlighter/dist/esm/languages/prism/tsx";
import {
	oneDark,
	oneLight,
} from "react-syntax-highlighter/dist/esm/styles/prism";
import { toast } from "sonner";

SyntaxHighlighter.registerLanguage("tsx", tsx);

export function SvgConverter() {
	const [inputSvg, setInputSvg] = useState<string>("");
	const [outputCode, setOutputCode] = useState<string>("");
	const { theme } = useDevToolsTheme();
	const isDarkMode = theme === "dark";
	const { width, containerRef } = useDynamicWidth();

	const handleSvgConversion = (svgString: string) => {
		try {
			const convertedCode = convertSvgToNubeSDK(svgString);
			// Once per pasted SVG, not on every keystroke that follows.
			if (convertedCode && !outputCode) track("svg_convert");
			setOutputCode(convertedCode);
		} catch (error) {
			toast.error("Conversion Error", {
				description: "Please check if the SVG is in valid format",
			});
		}
	};

	const handleCopy = async () => {
		track("svg_copy");
		try {
			await copyToClipboard(
				outputCode,
				(message) => toast.success("Copied!", { description: message }),
				(error) => toast.error("Error", { description: error }),
			);
		} catch (error) {
			console.error("Copy failed:", error);
		}
	};

	const handleDownload = () => {
		track("svg_download");
		downloadFile(outputCode, "SvgComponent.tsx", (message) =>
			toast.success("Download started", { description: message }),
		);
	};

	return (
		<Layout>
			<div className="flex h-full flex-col max-w-full overflow-hidden">
				<nav className="flex items-center justify-between px-1.5 py-1 border-b h-[33px] shrink-0">
					<div className="flex items-center min-w-0">
						<SidebarTrigger />
						<Divider />
						<Button
							disabled={!outputCode}
							variant="ghost"
							size="icon"
							className="h-6 w-6"
							title="Copy the converted code"
							onClick={handleCopy}
						>
							<CopyIcon className="size-3" />
						</Button>
						<Button
							disabled={!outputCode}
							variant="ghost"
							size="icon"
							className="h-6 w-6"
							title="Download the converted code"
							onClick={handleDownload}
						>
							<DownloadIcon className="size-3" />
						</Button>
						<Divider />
						<CodeXmlIcon className="size-3 shrink-0" />
						<span className="ml-1.5 text-xs font-medium">SVG Converter</span>
						<span className="ml-2 text-xs text-muted-foreground truncate hidden sm:inline">
							Convert SVG markup into a NubeSDK component
						</span>
					</div>
				</nav>
				<Card className="mt-4 ml-4 mr-4">
					<CardContent>
						<div className="flex flex-col md:flex-row gap-4 text-sm">
							<div className="flex items-start gap-3">
								<div className="w-6 h-6 rounded-full flex items-center justify-center font-semibold text-xs bg-blue-100 text-blue-600">
									1
								</div>
								<div>
									<h4 className="font-semibold mb-1">Paste SVG</h4>
									<p className="text-gray-500 text-xs">
										Paste the SVG code in the left panel
									</p>
								</div>
							</div>
							<div className="flex items-start gap-3">
								<div className="w-6 h-6 rounded-full flex items-center justify-center font-semibold text-xs bg-blue-100 text-blue-600">
									2
								</div>
								<div>
									<h4 className="font-semibold mb-1">Automatic conversion</h4>
									<p className="text-gray-500 text-xs">
										The code will be automatically converted to NubeSDK
									</p>
								</div>
							</div>
							<div className="flex items-start gap-3">
								<div className="w-6 h-6 rounded-full flex items-center justify-center font-semibold text-xs bg-blue-100 text-blue-600">
									3
								</div>
								<div>
									<h4 className="font-semibold mb-1">Copy or download</h4>
									<p className="text-gray-500 text-xs">
										Use the header buttons to copy or download the converted
										code
									</p>
								</div>
							</div>
						</div>
					</CardContent>
				</Card>
				<div className="h-full flex">
					<div className="w-1/2 p-4 h-full flex flex-col">
						<div className="flex-1 overflow-hidden">
							<textarea
								value={inputSvg}
								onChange={(e) => {
									setInputSvg(e.target.value);
									handleSvgConversion(e.target.value);
								}}
								placeholder="Paste your SVG code here..."
								className="h-full p-3 border rounded-md font-mono text-sm resize-none overflow-auto"
								style={{
									minHeight: "100%",
									maxHeight: "100%",
									maxWidth: "100%",
									minWidth: "100%",
								}}
							/>
						</div>
					</div>
					<div className="flex-1 p-4 flex flex-col min-w-0" ref={containerRef}>
						<div className="flex-1 border rounded-md relative overflow-hidden">
							<div className="h-full">
								<SyntaxHighlighter
									language="tsx"
									style={isDarkMode ? oneDark : oneLight}
									customStyle={{
										margin: 0,
										height: "100%",
										width: width > 0 ? `${width - 32}px` : "100%",
										fontSize: "14px",
										lineHeight: "1.5",
										padding: "12px",
										backgroundColor: isDarkMode ? "#1e1e1e" : "#f8f9fa",
										border: "none",
										wordWrap: "break-word",
										whiteSpace: "pre-wrap",
										wordBreak: "break-all",
										overflowWrap: "break-word",
										boxSizing: "border-box",
									}}
									showLineNumbers={true}
									wrapLines={true}
									wrapLongLines={true}
									className=""
								>
									{outputCode || "// Converted code will appear here..."}
								</SyntaxHighlighter>
							</div>
						</div>
					</div>
				</div>
			</div>
		</Layout>
	);
}

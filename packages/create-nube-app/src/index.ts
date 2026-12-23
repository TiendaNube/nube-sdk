#!/usr/bin/env node
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import * as prompts from "@clack/prompts";
import fs from "fs-extra";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function formatProjectName(text: string): string {
	return text.trim().toLowerCase().replace(/\s+/g, "-");
}

const execFileAsync = promisify(execFile);

const SUPPORTED_PKG_MANAGERS = ["npm", "yarn", "pnpm", "bun"] as const;
type PkgManager = (typeof SUPPORTED_PKG_MANAGERS)[number];
const DEFAULT_PKG_MANAGER: PkgManager = "npm";

function isSupportedPkgManager(name: string): name is PkgManager {
	return (SUPPORTED_PKG_MANAGERS as readonly string[]).includes(name);
}

/**
 * The user agent comes from the environment, so it is untrusted: only a known
 * package manager name is ever returned, anything else falls back to npm.
 */
function pkgManagerFromUserAgent(userAgent: string | undefined): PkgManager {
	const name = userAgent?.split(" ")[0]?.split("/")[0] ?? "";
	return isSupportedPkgManager(name) ? name : DEFAULT_PKG_MANAGER;
}

function isEmpty(path: string) {
	const files = fs.readdirSync(path);
	return files.length === 0 || (files.length === 1 && files[0] === ".git");
}

function handleInstallError(projectName: string, pkgManager: PkgManager): void {
	let message = "Try run:\n";
	message += `\n  cd ${projectName}`;
	switch (pkgManager) {
		case "yarn":
			message += "\n  yarn";
			message += "\n  yarn build";
			break;
		default:
			message += `\n  ${pkgManager} install`;
			break;
	}
	prompts.outro(message);
}

async function runInstall(pkgManager: PkgManager, cwd: string): Promise<void> {
	if (process.platform === "win32") {
		// npm, yarn and pnpm are .cmd shims on Windows, which Node refuses to
		// spawn without a shell. This is safe because PkgManager is an allowlist.
		await execFileAsync(`${pkgManager} install`, { cwd, shell: true });
		return;
	}
	await execFileAsync(pkgManager, ["install"], { cwd });
}

async function installDependencies(
	pkgManager: PkgManager,
	dest: string,
	projectName: string,
): Promise<boolean> {
	const spinner = prompts.spinner();
	spinner.start(`Installing dependencies using ${pkgManager}...`);
	try {
		await runInstall(pkgManager, dest);
		spinner.stop("📦 Dependencies installed!");
		return true;
	} catch (error) {
		spinner.stop("Dependencies failed to install.");
		handleInstallError(projectName, pkgManager);
		return false;
	}
}

async function initGit(dest: string): Promise<boolean> {
	const spinner = prompts.spinner();
	try {
		await execFileAsync("git", ["--version"]);
	} catch (error) {
		prompts.log.warn("Git not found. Skipping git initialization.");
		return true;
	}

	spinner.start("Initializing git...");
	try {
		await execFileAsync("git", ["init"], {
			cwd: dest,
		});
		spinner.stop("🌱 Git initialized!");
		return true;
	} catch (error) {
		spinner.stop("Git failed to initialize.");
		return false;
	}
}

async function copyTemplateFiles(src: string, dest: string): Promise<void> {
	await fs.copy(src, dest);

	// Rename gitignore to .gitignore (NPM ignores .gitignore files during publish)
	const gitignorePath = path.join(dest, "gitignore");
	const dotGitignorePath = path.join(dest, ".gitignore");

	if (await fs.pathExists(gitignorePath)) {
		await fs.move(gitignorePath, dotGitignorePath);
	}
}

function cancel(message = "Operation cancelled") {
	return prompts.cancel(message);
}

function validateProjectName(value: string): string | undefined {
	if (/[^a-zA-Z0-9\-_]/.test(value)) return "No special characters allowed!";
	return undefined;
}

async function main(): Promise<void> {
	const defaultValue = "my-nube-app";
	const pkgManager = pkgManagerFromUserAgent(process.env.npm_config_user_agent);

	prompts.intro("NubeSDK App");
	const promptProjectName = await prompts.text({
		message: "What is the project's name?",
		defaultValue,
		placeholder: defaultValue,
		validate: (value) => validateProjectName(value ?? defaultValue),
	});
	const projectName = formatProjectName(
		typeof promptProjectName === "string" ? promptProjectName : "",
	);
	if (prompts.isCancel(promptProjectName)) return cancel();

	const promptTemplateName = await prompts.select({
		message: "Select a template:",
		options: [
			{ label: "Minimal", value: "minimal" },
			{ label: "Minimal with UI", value: "minimal-ui" },
			{ label: "Minimal with UI in JSX", value: "minimal-ui-jsx" },
		],
	});
	const templateName = promptTemplateName as string;
	if (prompts.isCancel(promptTemplateName)) return cancel();

	const dest = path.resolve(process.cwd(), projectName);
	const src = path.join(__dirname, `../templates/${templateName}`);

	if (fs.existsSync(dest) && !isEmpty(dest)) {
		cancel(`Template directory "${projectName}" is not empty.`);
		return;
	}

	try {
		await copyTemplateFiles(src, dest);
	} catch (error) {
		cancel("Failed to copy template files.");
		return;
	}

	const shouldInitGit = await prompts.confirm({
		message: "Initialize git repository?",
		initialValue: true,
	});
	if (prompts.isCancel(shouldInitGit)) return cancel();

	if (shouldInitGit) {
		const gitSuccess = await initGit(dest);
		if (!gitSuccess) return;
	}

	const success = await installDependencies(pkgManager, dest, projectName);
	if (!success) return;

	let message = "🚀 Done. Now run:\n";
	message += `\n  cd ${projectName}`;
	message += `\n  ${pkgManager} run dev`;
	prompts.outro(message);
}

main();

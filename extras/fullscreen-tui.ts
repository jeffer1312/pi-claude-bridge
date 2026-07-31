import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CONFIG_PATH = join(homedir(), ".pi/agent/fullscreen-tui.json");
let active = false;

function loadEnabled(): boolean {
	try {
		if (!existsSync(CONFIG_PATH)) return false;
		return JSON.parse(readFileSync(CONFIG_PATH, "utf8"))?.enabled === true;
	} catch {
		return false;
	}
}

function saveEnabled(enabled: boolean): void {
	writeFileSync(CONFIG_PATH, JSON.stringify({ enabled }, null, "\t") + "\n");
}

function enterAltScreen(): void {
	if (active || !process.stdout.isTTY) return;
	// Alternate screen buffer: terminal scrollback no longer moves the composer
	// away from the live TUI. Similar to fullscreen TUIs.
	process.stdout.write("\x1b[?1049h\x1b[H\x1b[2J");
	active = true;
}

function leaveAltScreen(): void {
	if (!active || !process.stdout.isTTY) return;
	process.stdout.write("\x1b[?1049l");
	active = false;
}

export default function (pi: ExtensionAPI) {
	pi.on("session_start", async (_event, ctx) => {
		if (ctx.mode === "tui" && loadEnabled()) enterAltScreen();
	});

	pi.on("session_shutdown", async () => {
		leaveAltScreen();
	});

	process.once("exit", leaveAltScreen);
	process.once("SIGINT", () => {
		leaveAltScreen();
		process.exit(130);
	});
	process.once("SIGTERM", () => {
		leaveAltScreen();
		process.exit(143);
	});

	pi.registerCommand("fullscreen-on", {
		description: "Use terminal alternate screen so the composer stays on-screen while scrolling",
		handler: async (_args, ctx) => {
			saveEnabled(true);
			enterAltScreen();
			ctx.ui.notify(`Fullscreen TUI enabled. Config: ${CONFIG_PATH}`, "info");
		},
	});

	pi.registerCommand("fullscreen-off", {
		description: "Leave terminal alternate screen and restore normal scrollback mode",
		handler: async (_args, ctx) => {
			saveEnabled(false);
			leaveAltScreen();
			ctx.ui.notify(`Fullscreen TUI disabled. Config: ${CONFIG_PATH}`, "info");
		},
	});
}

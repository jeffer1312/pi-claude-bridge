import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { UserMessageComponent } from "@earendil-works/pi-coding-agent";
import { Image } from "@earendil-works/pi-tui";
import { existsSync, readFileSync } from "node:fs";
import { extname } from "node:path";

const PATCH_FLAG = Symbol.for("jefferson:no-user-box-patched");
const WRAPPED_RENDER = Symbol.for("jefferson:no-user-box-wrapped-render");
const ANSI_RE = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07]*(?:\x07|\x1b\\)/g;
const USER_BG = "\x1b[48;2;55;57;65m";
const USER_FG = "\x1b[38;2;235;232;245m";
const USER_MARKER = "\x1b[38;2;170;165;190m›\x1b[39m";
const RESET = "\x1b[0m";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp"]);
const MIME_BY_EXT: Record<string, string> = {
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".gif": "image/gif",
	".webp": "image/webp",
	".bmp": "image/bmp",
};

function stripAnsi(s: string): string {
	return s.replace(ANSI_RE, "");
}

function cleanBodyFromRenderedUser(lines: string[]): string[] {
	const plain = lines.map(stripAnsi);
	const hasBox =
		lines.length >= 3 &&
		/^╭.*╮\s*$/.test(plain[0] ?? "") &&
		/^╰.*╯\s*$/.test(plain[plain.length - 1] ?? "");

	const rawBody = hasBox ? lines.slice(1, -1) : lines;
	const rawPlain = hasBox ? plain.slice(1, -1) : plain;

	const body = rawBody.map((line, i) => {
		const p = rawPlain[i] ?? "";
		if (/^│/.test(p) && /│\s*$/.test(p)) {
			return p.replace(/^│\s?/, "").replace(/\s?│\s*$/, "").replace(/\s+$/, "");
		}
		return stripAnsi(line).replace(/\s+$/, "");
	});

	const first = body.findIndex((line) => line.trim().length > 0);
	if (first < 0) return [];
	let last = body.length - 1;
	while (last > first && body[last].trim().length === 0) last--;
	return body.slice(first, last + 1);
}

function findImagePaths(text: string): string[] {
	const matches = text.match(/(?:~|\/)[^\s`'"<>]+?\.(?:png|jpe?g|gif|webp|bmp)\b/gi) ?? [];
	const expanded = matches.map((p) => p.startsWith("~/") ? `${process.env.HOME}${p.slice(1)}` : p);
	return [...new Set(expanded)].filter((p) => IMAGE_EXTENSIONS.has(extname(p).toLowerCase()) && existsSync(p));
}

function removeImagePaths(text: string, paths: string[]): string {
	let result = text;
	for (const path of paths) {
		result = result.replaceAll(path, "");
		if (process.env.HOME && path.startsWith(process.env.HOME + "/")) {
			result = result.replaceAll("~" + path.slice(process.env.HOME.length), "");
		}
	}
	return result.replace(/\s+/g, " ").trim();
}

function renderInlineImage(path: string, width: number): string[] {
	try {
		const ext = extname(path).toLowerCase();
		const mimeType = MIME_BY_EXT[ext] ?? "image/png";
		const base64 = readFileSync(path).toString("base64");
		const image = new Image(
			base64,
			mimeType,
			{ fallbackColor: (s: string) => `${USER_BG}${USER_FG}${s}${RESET}` },
			{ maxWidthCells: Math.min(72, Math.max(24, width - 4)), filename: path },
		);
		return image.render(width).map((line) => line || "");
	} catch {
		return [`${USER_BG}${USER_FG}[imagem: ${path}]${RESET}`];
	}
}

function claudeLikeUserMessage(lines: string[], width: number): string[] {
	const body = cleanBodyFromRenderedUser(lines);
	if (body.length === 0) return [];
	if (body[0]?.trimStart().startsWith("›")) return body;

	const rawText = body.join(" ").trim();
	const imagePaths = findImagePaths(rawText);
	if (imagePaths.length > 0) {
		const textWithoutPaths = removeImagePaths(rawText, imagePaths);
		const headerText = textWithoutPaths || `${imagePaths.length} imagem${imagePaths.length > 1 ? "s" : ""}`;
		const rendered = [`${USER_BG}${USER_FG}${USER_MARKER} ${headerText}${RESET}`];
		for (const path of imagePaths) {
			rendered.push(...renderInlineImage(path, width));
		}
		return rendered;
	}

	return body.map((line, i) => {
		const text = line.trimEnd();
		if (!text) return "";
		const prefix = i === 0 ? `${USER_MARKER} ` : "  ";
		return `${USER_BG}${USER_FG}${prefix}${text}${RESET}`;
	});
}

function patchUserMessageRender() {
	const proto = UserMessageComponent.prototype as any;
	if (proto[PATCH_FLAG] && proto[WRAPPED_RENDER] === proto.render) return;
	const previousRender = proto.render;
	if (typeof previousRender !== "function") return;

	const wrapped = function noUserBoxRender(this: any, width: number) {
		const lines = previousRender.call(this, width);
		if (!Array.isArray(lines)) return lines;
		return claudeLikeUserMessage(lines, width);
	};

	proto.render = wrapped;
	proto[WRAPPED_RENDER] = wrapped;
	proto[PATCH_FLAG] = true;
}

export default function (pi: ExtensionAPI) {
	pi.on("session_start", async () => {
		patchUserMessageRender();
	});

	pi.registerCommand("user-box-off", {
		description: "Hide Claude-style user message boxes while keeping tool/diff UI",
		handler: async (_args, ctx) => {
			patchUserMessageRender();
			ctx.ui.notify("User message boxes disabled", "info");
		},
	});
}

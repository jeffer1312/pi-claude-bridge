/**
 * claude-ui-extras: toques de layout do Claude Code que o pi NÃO tem, cada um
 * togglável e DESLIGADO por padrão — ligar não quebra nada; desligar volta o pi puro.
 *
 * Hoje só há uma feature de valor real — o resto do visual Claude já é coberto por
 * pi-claude-code-ui (bullets ●/⎿, diffs, dots) e pelo próprio pi (spinner com verbos):
 *
 *  - terminalTitle: título da aba/terminal vira o assunto (primeiras palavras do
 *    primeiro prompt), como o Claude Code faz.
 *
 * Config: ~/.pi/agent/claude-ui-extras.json  { "terminalTitle": true }
 * Menu:   /claude-ui-extras  (liga/desliga na hora; persiste no JSON)
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const CONFIG_PATH = path.join(os.homedir(), ".pi/agent/claude-ui-extras.json");

type Features = { terminalTitle: boolean };
const DEFAULTS: Features = { terminalTitle: false };
const LABELS: Record<keyof Features, string> = {
	terminalTitle: "título do terminal = assunto da conversa (como no Claude)",
};

const state: Features = { ...DEFAULTS };

function loadConfig(): void {
	try {
		Object.assign(state, DEFAULTS, JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8")));
	} catch {
		Object.assign(state, DEFAULTS);
	}
}

function saveConfig(): void {
	fs.writeFileSync(CONFIG_PATH, `${JSON.stringify(state, null, 2)}\n`);
}

export default function (pi: ExtensionAPI) {
	loadConfig();
	let titleSet = false;

	pi.on("input", async (event: any, ctx: any) => {
		if (!state.terminalTitle || titleSet) return;
		const text = typeof event?.text === "string" ? event.text : "";
		const topic = text.replace(/\s+/g, " ").trim().slice(0, 42);
		if (topic && !topic.startsWith("/")) {
			try {
				ctx.ui.setTitle(`✳ ${topic}`);
				titleSet = true;
			} catch {}
		}
	});

	pi.registerCommand("claude-ui-extras", {
		description: "Liga/desliga toques de layout do Claude Code no pi",
		handler: async (_args, ctx) => {
			const keys = Object.keys(LABELS) as (keyof Features)[];
			const SAVE = "salvar";
			const CANCEL = "cancelar";
			const before = { ...state };
			while (true) {
				const options = [
					...keys.map((k) => `[${state[k] ? "x" : " "}] ${LABELS[k]}`),
					SAVE,
					CANCEL,
				];
				const choice = await ctx.ui.select("claude-ui-extras — enter alterna, salvar aplica", options);
				if (choice === undefined || choice === CANCEL) {
					Object.assign(state, before);
					return;
				}
				if (choice === SAVE) break;
				const key = keys[options.indexOf(choice)];
				if (key) state[key] = !state[key];
			}
			saveConfig();
			ctx.ui.notify(`salvo: ${keys.map((k) => `${k}=${state[k] ? "on" : "off"}`).join(" · ")}`, "info");
		},
	});
}

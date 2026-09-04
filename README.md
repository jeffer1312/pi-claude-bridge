# pi-claude-bridge

Toques de **aparência** do Claude Code dentro do [pi](https://pi.dev). Só isso, desde que a parte
de funcionamento mudou de casa: a ponte de agents/commands/skills (`claude-bridge.ts`), o painel de
tarefas (`claude-todo.ts`), o adaptador de hooks (`claude-hooks-adapter.ts`) e o `/rewind`
(`git-checkpoint.ts`) moram agora no [Hangar](https://github.com/jeffer1312/hangar), em
`scripts/pi/`, e o `install-claude-wrapper.sh` de lá os symlinka em `~/.pi/agent/extensions/`
junto das extensões do app. Este repo ficou com o que é visual e opcional.

## O que tem aqui

- `claude-ui-extras.ts` — título do terminal vira o assunto da conversa (`/claude-ui-extras`
  liga/desliga; config em `~/.pi/agent/claude-ui-extras.json`).
- `extras/no-user-box.ts` — mensagem do usuário estilo Claude Code (sem caixa, com imagem inline).
- `extras/fullscreen-tui.ts` — `/fullscreen-on|off`.
- `themes/` — `claude-dark` e `custom-dark`.
- `share/` — `settings.json`, `mcp.json` e `models.example.json` base pra máquina nova.

## Instalar

```bash
pi install git:github.com/jeffer1312/pi-claude-bridge
```

Dev local: symlink dos `.ts` em `~/.pi/agent/extensions/`. `extensions` no `settings.json`
**substitui** a lista do pacote, não soma:

```json
{
  "source": "git:github.com/jeffer1312/pi-claude-bridge",
  "extensions": [
    "./claude-ui-extras.ts",
    "./extras/no-user-box.ts",
    "./extras/fullscreen-tui.ts"
  ]
}
```

## Setup numa máquina nova (`share/`)

```bash
mkdir -p ~/.pi/agent
[ -f ~/.pi/agent/settings.json ] && cp ~/.pi/agent/settings.json ~/.pi/agent/settings.json.bak
cp share/settings.json  ~/.pi/agent/settings.json
cp share/mcp.json       ~/.pi/agent/mcp.json
```

Abre o pi e escolhe provider/modelo (`/login`, `/model`) — o `share/settings.json` de propósito
**não** fixa `defaultProvider`/`defaultModel`. `share/models.example.json` é só pra quem usa Kimi
(copie pra `~/.pi/agent/models.json` e ponha a chave em `$KIMI_API_KEY`).

> Nunca copie de outra máquina: `auth.json`, `models-store.json`, `sessions/`, `run-history.jsonl`, `trust.json`.

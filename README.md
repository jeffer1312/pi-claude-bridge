# pi-claude-bridge

Usa a config do Claude Code (`~/.claude`) dentro do [pi](https://pi.dev) sem duplicar nada, sem editar os originais e sem prender a modelo/provider.

## O que faz (a cada início de sessão, idempotente)

| Recurso Claude | Vira no pi | Conversão |
|---|---|---|
| `~/.claude/agents` + `plugins/marketplaces/*/agents` | agents do [pi-subagents](https://github.com/nicobailon/pi-subagents) em `~/.pi/agent/agents/claude-bridge/` | tools `["Read","Glob",...]` → `read, find, ...` (`WebSearch→web_search`, `WebFetch→fetch_content`, `Task→subagent`, `mcp__srv__tool→srv_tool`); `model: sonnet/opus/haiku/claude-*` removido → herda o modelo da sessão; `effort→thinking` |
| `~/.claude/commands` + `plugins/marketplaces/*/commands` | prompt templates nativos em `~/.pi/agent/prompts/` | `$ARGUMENTS`/`$1` já funcionam no pi; nunca sobrescreve prompt que não é da ponte |
| skills de plugin (superpowers, ecc — `plugins/cache/<mkt>/<plugin>/<versão>/skills`) | symlink `~/.pi/agent/skills-bridge/<plugin>` sempre na versão mais nova | o cache é de onde o Claude carrega de verdade — poda tipo ecc-slim (`skills-disabled/`) vale automaticamente pro pi |
| commands de plugin com poda (`cacheCommands`, default ecc) | prompts vêm do cache, não do clone do marketplace | só os commands ativos no Claude viram `/comando` no pi |
| memórias por projeto (`~/.claude/projects/<cwd-sanitizado>/memory/MEMORY.md`) | índice injetado no system prompt da sessão pi | corpo fica em disco; o modelo lê sob demanda com a tool read (o índice traz os caminhos) |

Agent com restrição de tools cujo mapeamento zere não é materializado (não roda irrestrito).

## Instalar

```bash
pi install git:github.com/jeffer1312/pi-claude-bridge
```

Dev local: symlink do `claude-bridge.ts` em `~/.pi/agent/extensions/`.

## Config (opcional): `~/.pi/agent/claude-bridge.json`

```json
{
  "enabled": true,
  "agents":   { "extraSources": [], "exclude": [], "modelMap": { "opus": "kimi-coding/k3" } },
  "commands": { "extraSources": [], "exclude": [] },
  "skillPlugins": ["superpowers"],
  "marketplaceSkills": ["ecc"]
}
```

## extras/ (não ativadas por padrão)

Extensões avulsas que completam a experiência Claude no pi — versionadas aqui, mas **fora** do `pi.extensions`: instalar o pacote não as ativa. Pra usar, symlink em `~/.pi/agent/extensions/`:

- `claude-hooks-adapter.ts` — roda os hooks do `~/.claude/settings.json` nos eventos do pi (PreToolUse/PostToolUse/SessionStart/UserPromptSubmit/Stop). Defaults opinados: allowlist embutida assume hooks em `~/.claude/hooks/`, `~/Projetos/skills/` e `rtk hook`; sobreponha em `~/.pi/agent/claude-hooks-adapter.json`.
- `no-user-box.ts` — mensagem do usuário estilo Claude Code (sem caixa, com imagem inline).
- `git-checkpoint.ts` — `/rewind` com checkpoints git.
- `fullscreen-tui.ts` — `/fullscreen-on|off`.

## Comandos

- `/claude-bridge` — resync manual + status (contagens, tools sem equivalente, conflitos pulados).
- `/claude-bridge-config` — menu estilo `/plugins` do Claude: liga/desliga cada fonte (agents/commands/skills por marketplace) e salva em `disabledSources`. Skills desligadas valem a partir da sessão seguinte (a lista já foi carregada na atual).

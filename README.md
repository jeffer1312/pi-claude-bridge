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

## Setup completo numa máquina nova (`share/`)

A ponte sozinha não inventa conteúdo: ela materializa o que já existe no **teu** `~/.claude` (tuas skills, teus agents, teus commands, teus hooks). Instalar em outra máquina não leva a config de ninguém junto — leva só o encanamento.

Pra sair do zero com o pi já parecido com o Claude Code:

```bash
pi install git:github.com/jeffer1312/pi-claude-bridge

# de dentro do repo clonado (ou baixando os arquivos de share/):
mkdir -p ~/.pi/agent
[ -f ~/.pi/agent/settings.json ] && cp ~/.pi/agent/settings.json ~/.pi/agent/settings.json.bak
cp share/settings.json  ~/.pi/agent/settings.json
cp share/mcp.json       ~/.pi/agent/mcp.json
```

Abre o pi e escolhe provider/modelo (`/login`, `/model`) — o `share/settings.json` de propósito **não** fixa `defaultProvider`/`defaultModel`.

O que cada arquivo traz:

| Arquivo | Pra quê |
|---|---|
| `share/settings.json` | pacotes (pi-code com a lista de extensões que não conflita, pi-subagents, web-access, esta ponte), temas, modos de saída de tool, skills apontando pro `~/.claude/skills` + `skills-bridge` |
| `share/mcp.json` | context7 (docs de biblioteca sob demanda) |
| `share/models.example.json` | **opcional**, só se usar Kimi: copie pra `~/.pi/agent/models.json` e ponha sua chave em `$KIMI_API_KEY`. Não usa Kimi? ignore |

Não existe `share/claude-hooks-adapter.json` de propósito: a allowlist embutida no `extras/claude-hooks-adapter.ts` já libera `~/.claude/hooks/`. Só crie `~/.pi/agent/claude-hooks-adapter.json` se seus hooks moram fora dali — e saiba que definir `allowPatterns` **substitui** a lista embutida inteira, não soma; um hook fora da sua lista simplesmente não roda, sem aviso.

### Ativar as `extras/`

`extensions` no `settings.json` **substitui** a lista do pacote, não soma. Pra ligar uma extra, troque a entrada `"git:github.com/jeffer1312/pi-claude-bridge"` por:

```json
{
  "source": "git:github.com/jeffer1312/pi-claude-bridge",
  "extensions": [
    "./claude-bridge.ts",
    "./claude-ui-extras.ts",
    "./claude-todo.ts",
    "./extras/no-user-box.ts",
    "./extras/git-checkpoint.ts",
    "./extras/fullscreen-tui.ts",
    "./extras/claude-hooks-adapter.ts"
  ]
}
```

As três primeiras têm que continuar na lista — sem elas a ponte não carrega.

> Nunca copie de outra máquina: `auth.json`, `models-store.json`, `sessions/`, `run-history.jsonl`, `trust.json`.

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

# Agento — Agent Workbench

[![Release](https://img.shields.io/badge/version-0.1.0--beta.1-blue.svg)](https://github.com/human-design-group/agento/releases)
[![Platform](https://img.shields.io/badge/platform-Cursor%20%7C%20VS%20Code-85BFD1.svg)](https://github.com/human-design-group/agento)
[![License](https://img.shields.io/badge/license-MIT-2ead25.svg)](LICENSE)

**Agento** is a multi-agent mission control & responsive grid extension for **Cursor** and **VS Code** by [Human Design Group](https://thehumandesigngroup.com).

Run parallel specialized AI agents side-by-side (`Architect`, `Developer`, `Reviewer`, `Researcher`, `QA Engineer`, `DevOps`), route tasks across panels with `@agent` mentions or **Team Mode**, connect any cloud or local model provider, and inspect real-time workspace Git status and configured MCP servers.

---

## Quick Start: Installing the Public Beta VSIX

1. Download **`agento-0.1.0-beta.1.vsix`** from the [GitHub Releases](https://github.com/human-design-group/agento/releases) page.
2. Install into Cursor or VS Code:

### Option A: From Cursor / VS Code UI
1. Open the **Extensions** view (`Cmd+Shift+X` on macOS / `Ctrl+Shift+X` on Windows & Linux).
2. Click the **`...`** (More Actions) menu at the top-right of the Extensions sidebar.
3. Select **Install from VSIX...** and choose `agento-0.1.0-beta.1.vsix`.
4. Run **Developer: Reload Window** (`Cmd+R` / `Ctrl+R`).

### Option B: From Terminal / PowerShell
```bash
# Cursor:
cursor --install-extension agento-0.1.0-beta.1.vsix --force

# VS Code:
code --install-extension agento-0.1.0-beta.1.vsix --force
```

---

## Launching & Onboarding (30 Seconds)

- **Keyboard Shortcut**: `Cmd+Alt+N` (macOS) or `Ctrl+Alt+N` (Windows/Linux)
- **Command Palette**: `Cmd+Shift+P` / `Ctrl+Shift+P` → **Agento: Open Agent Workbench**

On first launch, the **5-Step Onboarding Wizard** opens automatically:
1. **Welcome** — Overview of the multi-agent grid.
2. **System Discovery** — Live scan of installed CLIs (`git`, `cursor`, `ollama`, `gh`, etc.) and local gateways.
3. **Model Provider Setup** — Choose your provider, enter your API key (or select **Ollama** / **LM Studio** for zero-key local inference), and click **Test Connection**:
   - **OpenRouter** (`https://openrouter.ai/api/v1`)
   - **Anthropic Direct** (`https://api.anthropic.com`)
   - **OpenAI Direct** (`https://api.openai.com/v1`)
   - **Google Gemini** (`https://generativelanguage.googleapis.com`)
   - **Ollama Local** (`http://127.0.0.1:11434`)
   - **LM Studio / Custom OpenAI-Compatible**
   - All API keys are stored encrypted in your OS Keychain via VS Code `SecretStorage`.
4. **Operating Mode & Agents** — Pick **Independent Specialist** or **Autonomous Team** mode and choose your active panels.
5. **Launch** — Open the workbench.

---

## Key Features

- **Responsive Multi-Agent Layouts**: Switch between 2x2 Grid, Vertical Columns, Horizontal Rows, 3-Column Split, and 1x1 Focus Mode with draggable resize gutters and drag-and-drop panel reordering.
- **`@agent` Mention Routing**: Type `@developer review this` or `@reviewer` in any panel's composer to autocomplete and route tasks directly to another agent panel.
- **Autonomous Team Mode & A2A Tooling**: Appoint a Team Lead who can decompose tasks and delegate to peer agents via `agento_send_message` and `agento_list_agents`, or broadcast prompts to the whole team.
- **Live MCP Discovery**: Automatically inspects `~/.cursor/mcp.json`, `~/.vscode/mcp.json`, `.mcp.json`, and Claude/VS Code MCP configs (read-only, never exposing env vars/secrets) in the panel drawer's **Portals** tab.
- **Real Workspace Git Status**: Live branch, modified (`*`), staged (`+`), untracked (`!`), and divergence (`?`) counters from your open workspace, plus in-place **Session Forking** and **Markdown Transcript Export**.
- **Remote Companion Bridge (Port 4545)**: Built-in HTTP/WebSocket bridge (`/api/info`, `/api/a2a/agents`, `/api/a2a/send`).

---

## Building from Source

```bash
npm install
npm run typecheck
npm run build
npm run package
```

---

## License

MIT © [Human Design Group](https://thehumandesigngroup.com)

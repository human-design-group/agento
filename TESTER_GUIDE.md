# Agento — Public Beta Tester Guide (macOS, Windows & Linux)

Welcome to the **Agento** (`v0.1.0-beta.2`) public beta by **Human Design Group**.

---

## 1. Prerequisites
- **Cursor** or **VS Code** (`1.85.0` or higher).
- An API key for **OpenRouter**, **Anthropic**, **OpenAI**, or **Google Gemini** — **or** a local **Ollama** / **LM Studio** server running on your machine.

---

## 2. Installation

Download **`agento-0.1.0-beta.2.vsix`** from [GitHub Releases](https://github.com/human-design-group/agento/releases).

### Option A: Cursor / VS Code UI
1. Press `Cmd+Shift+X` (macOS) or `Ctrl+Shift+X` (Windows/Linux) to open **Extensions**.
2. Click **`...`** (top-right of Extensions panel) → **Install from VSIX...**.
3. Select `agento-0.1.0-beta.2.vsix`.
4. Run **Developer: Reload Window** (`Cmd+R` / `Ctrl+R`).

### Option B: Terminal / PowerShell
```bash
cursor --install-extension agento-0.1.0-beta.2.vsix --force
```

---

## 3. Opening & Configuring Agento
1. Open the Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`) and run **Agento: Open Agent Workbench** (or press `Cmd+Option+N` / `Ctrl+Alt+N`).
2. Follow the **5-Step Onboarding Wizard** to select your model provider, paste your API key (stored in your OS Keychain via `SecretStorage`), and click **Test Connection**.

---

## 4. Workflows to Test
1. **Multi-Panel Layouts & Drag-to-Reorder**: Switch between Grid, Vertical, Horizontal, Split-3, and Focus layouts; drag resize gutters and panel headers.
2. **Multi-Turn Chat & Model Switching**: Chat in any panel, switch models from the composer pill, delete or retry messages, and export Markdown transcripts via the `...` menu.
3. **`@agent` Mention Routing**: Type `@` in any composer to autocomplete peer agents (e.g., `@reviewer check this for edge cases`) and route across panels.
4. **Team Mode**: Switch to **Team Mode** in the top bar to designate a Team Lead (`LEAD` badge) and test **Broadcast** or Lead-to-Member delegation.
5. **Live MCP Portals & Diagnostics**: Open a panel's hamburger drawer → **Portals** to see your configured MCP servers, and open **Settings ⚙️ → Diagnostics & Backup** to verify live provider and workspace checks.

---

## 5. Reporting Issues
Please open an issue at [github.com/human-design-group/agento/issues](https://github.com/human-design-group/agento/issues) with your OS, Cursor/VS Code version, active provider, and any console errors from `Help → Toggle Developer Tools → Console`.

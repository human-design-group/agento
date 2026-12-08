import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execSync } from 'child_process';
import { DiscoveredMcpServer, GitStatusInfo } from '../webview/types/workbench';

export type { DiscoveredMcpServer };

export interface DetectedCli {
  id: string;
  name: string;
  executable: string;
  installed: boolean;
  path?: string;
  version?: string;
  supportsOAuth?: boolean;
  authNote?: string;
  installHint?: string;
}

export interface DetectedGateway {
  id: string;
  name: string;
  url: string;
  active: boolean;
  type: 'omniroute' | 'ollama' | 'localai' | 'cloud';
  modelCount?: number;
}

export interface SystemScanReport {
  clis: DetectedCli[];
  gateways: DetectedGateway[];
  mcpServers: DiscoveredMcpServer[];
  activeCombos: string[];
  activeModels: string[];
}

export class SystemScanner {
  private getAugmentedPath(): string {
    const extraPaths = [
      path.join(os.homedir(), '.local', 'bin'),
      path.join(os.homedir(), '.npm-global', 'bin'),
      '/usr/local/bin',
      '/opt/homebrew/bin',
      '/usr/bin',
      '/bin',
      '/usr/sbin',
      '/sbin',
    ];
    const existing = process.env.PATH || '';
    return `${extraPaths.join(':')}:${existing}`;
  }

  public scanClis(): DetectedCli[] {
    const candidates: {
      id: string;
      name: string;
      executable: string;
      altExecutables?: string[];
      supportsOAuth?: boolean;
      authNote?: string;
      installHint?: string;
    }[] = [
      {
        id: 'claude',
        name: 'Claude Code CLI',
        executable: 'claude',
        supportsOAuth: true,
        authNote: 'Uses Claude Pro/Max or Console OAuth',
        installHint: 'npm i -g @anthropic-ai/claude-code',
      },
      {
        id: 'codex',
        name: 'ChatGPT / OpenAI Codex CLI',
        executable: 'codex',
        supportsOAuth: true,
        authNote: 'Uses ChatGPT / OpenAI OAuth',
        installHint: 'npm i -g @openai/codex',
      },
      {
        id: 'gemini-cli',
        name: 'Gemini CLI',
        executable: 'gemini',
        supportsOAuth: true,
        authNote: 'Uses Google Account OAuth (free tier available)',
        installHint: 'npm i -g @google/gemini-cli',
      },
      {
        id: 'cursor-agent',
        name: 'Cursor Agent CLI',
        executable: 'cursor-agent',
        altExecutables: ['agent'],
        supportsOAuth: true,
        authNote: 'Uses Cursor subscription OAuth',
        installHint: 'curl https://cursor.com/install -fsS | bash',
      },
      {
        id: 'opencode',
        name: 'OpenCode CLI',
        executable: 'opencode',
        supportsOAuth: true,
        authNote: 'Supports GitHub Copilot, Claude & OpenAI OAuth',
        installHint: 'npm i -g opencode-ai',
      },
      {
        id: 'hermes',
        name: 'Hermes Agent CLI',
        executable: 'hermes',
        supportsOAuth: true,
        authNote: 'Hermes multi-profile agent harness',
        installHint: 'pip install hermes-agent',
      },
      {
        id: 'openclaw',
        name: 'OpenClaw CLI',
        executable: 'openclaw',
        supportsOAuth: true,
        authNote: 'OpenClaw agent runtime CLI',
        installHint: 'npm i -g openclaw',
      },
      {
        id: 'antigravity',
        name: 'AntiGravity CLI',
        executable: 'agy',
        supportsOAuth: true,
        authNote: 'Google AntiGravity CLI',
        installHint: 'Install AntiGravity IDE CLI',
      },
      {
        id: 'cline',
        name: 'Cline CLI',
        executable: 'cline',
        supportsOAuth: true,
        authNote: 'Autonomous coding CLI',
        installHint: 'npm i -g cline',
      },
      {
        id: 'aider',
        name: 'Aider CLI',
        executable: 'aider',
        supportsOAuth: false,
        authNote: 'Git-native AI pair programmer',
        installHint: 'pip install aider-chat',
      },
      {
        id: 'ollama',
        name: 'Ollama Local LLM',
        executable: 'ollama',
        supportsOAuth: false,
        authNote: '100% local, zero API key required',
        installHint: 'brew install ollama',
      },
      {
        id: 'gh',
        name: 'GitHub CLI',
        executable: 'gh',
        supportsOAuth: true,
        authNote: 'GitHub OAuth for repos & PRs',
        installHint: 'brew install gh',
      },
      {
        id: 'git',
        name: 'Git Version Control',
        executable: 'git',
        supportsOAuth: false,
        installHint: 'xcode-select --install',
      },
    ];

    const envPath = this.getAugmentedPath();

    return candidates.map((item) => {
      const execNames = [item.executable, ...(item.altExecutables || [])];
      let foundPath: string | undefined = undefined;

      for (const execName of execNames) {
        const homeLocal = path.join(os.homedir(), '.local', 'bin', execName);
        const usrLocal = path.join('/usr/local/bin', execName);
        const homebrew = path.join('/opt/homebrew/bin', execName);

        if (fs.existsSync(homeLocal)) foundPath = homeLocal;
        else if (fs.existsSync(usrLocal)) foundPath = usrLocal;
        else if (fs.existsSync(homebrew)) foundPath = homebrew;

        if (!foundPath) {
          try {
            const res = execSync(`PATH="${envPath}" which ${execName}`, {
              encoding: 'utf8',
              stdio: ['ignore', 'pipe', 'ignore'],
              timeout: 1000,
            }).trim();
            if (res && fs.existsSync(res)) {
              foundPath = res;
            }
          } catch {
            // not found
          }
        }
        if (foundPath) break;
      }

      return {
        id: item.id,
        name: item.name,
        executable: item.executable,
        installed: !!foundPath,
        path: foundPath,
        supportsOAuth: item.supportsOAuth,
        authNote: item.authNote,
        installHint: item.installHint,
      };
    });
  }

  /**
   * Computes real Git status for the user's open workspace folder.
   */
  public getWorkspaceGitStatus(workspaceRoot?: string): GitStatusInfo {
    const folderPath = workspaceRoot && fs.existsSync(workspaceRoot) ? workspaceRoot : '';
    const folderName = folderPath ? path.basename(folderPath) : 'No Workspace';

    if (!folderPath) {
      return {
        workspace: folderName,
        worktree: 'local',
        branch: 'no-workspace',
        modified: 0,
        staged: 0,
        untracked: 0,
        divergence: 0,
      };
    }

    try {
      const branch = execSync('git rev-parse --abbrev-ref HEAD', {
        cwd: folderPath,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 2000,
      }).trim() || 'HEAD';

      const porcelain = execSync('git status --porcelain', {
        cwd: folderPath,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 2000,
      });

      let modified = 0;
      let staged = 0;
      let untracked = 0;
      for (const line of porcelain.split('\n')) {
        if (!line || line.length < 2) continue;
        const x = line[0];
        const y = line[1];
        if (x === '?' && y === '?') {
          untracked += 1;
        } else {
          if (x !== ' ' && x !== '?') staged += 1;
          if (y !== ' ' && y !== '?') modified += 1;
        }
      }

      let divergence = 0;
      try {
        const revCount = execSync('git rev-list --left-right --count HEAD...@{u}', {
          cwd: folderPath,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
          timeout: 1500,
        }).trim();
        const parts = revCount.split(/\s+/).map((n) => parseInt(n, 10) || 0);
        if (parts.length === 2) divergence = parts[0] + parts[1];
      } catch {
        // No upstream configured
      }

      return {
        workspace: folderName,
        worktree: folderName,
        branch,
        modified,
        staged,
        untracked,
        divergence,
      };
    } catch {
      return {
        workspace: folderName,
        worktree: 'local',
        branch: 'no-git',
        modified: 0,
        staged: 0,
        untracked: 0,
        divergence: 0,
      };
    }
  }

  public async scanGateways(): Promise<DetectedGateway[]> {
    const gateways: DetectedGateway[] = [];

    // 1. OmniRoute Gateway (only if installed locally or responding on 20128)
    const omniUrl = 'http://127.0.0.1:20128';
    const dbPath = path.join(os.homedir(), '.omniroute', 'storage.sqlite');
    let omniActive = false;
    try {
      const resp = await fetch(omniUrl, { signal: AbortSignal.timeout(800) });
      if (resp.status < 500) omniActive = true;
    } catch {
      omniActive = false;
    }
    if (omniActive || fs.existsSync(dbPath)) {
      gateways.push({
        id: 'omniroute',
        name: 'OmniRoute Local Gateway',
        url: omniUrl,
        active: omniActive,
        type: 'omniroute',
      });
    }

    // 2. Ollama Gateway (11434)
    const ollamaUrl = 'http://127.0.0.1:11434';
    let ollamaActive = false;
    let ollamaModels = 0;
    try {
      const oResp = await fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(1000) });
      if (oResp.ok) {
        ollamaActive = true;
        const oJson = (await oResp.json()) as any;
        ollamaModels = oJson?.models?.length || 0;
      }
    } catch {}

    gateways.push({
      id: 'ollama',
      name: 'Ollama Local Daemon',
      url: ollamaUrl,
      active: ollamaActive,
      type: 'ollama',
      modelCount: ollamaModels,
    });

    // 3. LocalAI / LM Studio (1234)
    let localAiActive = false;
    try {
      const lResp = await fetch('http://127.0.0.1:1234/v1/models', { signal: AbortSignal.timeout(800) });
      if (lResp.ok) localAiActive = true;
    } catch {}

    gateways.push({
      id: 'lmstudio',
      name: 'LM Studio / LocalAI Server',
      url: 'http://127.0.0.1:1234',
      active: localAiActive,
      type: 'localai',
    });

    return gateways;
  }

  /**
   * Discovers configured MCP servers across standard workspace and user IDE/CLI JSON configs.
   * Read-only and credential-safe: never exposes env blocks or query tokens.
   */
  public discoverMcpServers(workspaceRoots: string[] = []): DiscoveredMcpServer[] {
    const home = os.homedir();
    const candidates: { filePath: string; sourceLabel: string }[] = [];

    for (const root of workspaceRoots) {
      if (!root) continue;
      candidates.push(
        { filePath: path.join(root, '.cursor', 'mcp.json'), sourceLabel: 'workspace/.cursor/mcp.json' },
        { filePath: path.join(root, '.vscode', 'mcp.json'), sourceLabel: 'workspace/.vscode/mcp.json' },
        { filePath: path.join(root, '.mcp.json'), sourceLabel: 'workspace/.mcp.json' }
      );
    }

    candidates.push(
      { filePath: path.join(home, '.cursor', 'mcp.json'), sourceLabel: '~/.cursor/mcp.json' },
      { filePath: path.join(home, '.vscode', 'mcp.json'), sourceLabel: '~/.vscode/mcp.json' },
      { filePath: path.join(home, '.claude.json'), sourceLabel: '~/.claude.json' },
      { filePath: path.join(home, '.claude', 'settings.json'), sourceLabel: '~/.claude/settings.json' },
      { filePath: path.join(home, '.gemini', 'antigravity', 'mcp_config.json'), sourceLabel: '~/.gemini/antigravity/mcp_config.json' },
      { filePath: path.join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json'), sourceLabel: 'Claude Desktop' },
      { filePath: path.join(home, 'Library', 'Application Support', 'Cursor', 'User', 'mcp.json'), sourceLabel: 'Cursor User' },
      { filePath: path.join(home, 'Library', 'Application Support', 'Code', 'User', 'mcp.json'), sourceLabel: 'VS Code User' },
      { filePath: path.join(home, '.config', 'Code', 'User', 'mcp.json'), sourceLabel: '~/.config/Code/User/mcp.json' },
      { filePath: path.join(home, '.config', 'Cursor', 'User', 'mcp.json'), sourceLabel: '~/.config/Cursor/User/mcp.json' }
    );

    if (process.env.APPDATA) {
      candidates.push(
        { filePath: path.join(process.env.APPDATA, 'Claude', 'claude_desktop_config.json'), sourceLabel: 'Claude Desktop' },
        { filePath: path.join(process.env.APPDATA, 'Code', 'User', 'mcp.json'), sourceLabel: 'VS Code User' },
        { filePath: path.join(process.env.APPDATA, 'Cursor', 'User', 'mcp.json'), sourceLabel: 'Cursor User' }
      );
    }

    const discovered = new Map<string, DiscoveredMcpServer>();

    for (const candidate of candidates) {
      if (!fs.existsSync(candidate.filePath)) continue;
      try {
        const raw = fs.readFileSync(candidate.filePath, 'utf8');
        const parsed = JSON.parse(raw) as any;
        const serversObj = parsed?.mcpServers || parsed?.servers;
        if (!serversObj || typeof serversObj !== 'object') continue;

        for (const [name, cfg] of Object.entries<any>(serversObj)) {
          if (!name || !cfg || typeof cfg !== 'object') continue;
          if (discovered.has(name)) continue;

          const rawUrl = typeof cfg.url === 'string' ? cfg.url : typeof cfg.serverUrl === 'string' ? cfg.serverUrl : '';
          let transport: DiscoveredMcpServer['transport'] = 'unknown';
          if (cfg.command) {
            transport = 'stdio';
          } else if (rawUrl) {
            transport = rawUrl.toLowerCase().includes('sse') ? 'sse' : 'http';
          }

          let safeCommandOrUrl: string | undefined;
          if (cfg.command) {
            safeCommandOrUrl = path.basename(String(cfg.command));
          } else if (rawUrl) {
            try {
              safeCommandOrUrl = new URL(rawUrl).origin;
            } catch {
              safeCommandOrUrl = undefined;
            }
          }

          const enabled = cfg.disabled !== true;
          const isCapabilityBroker = name === 'nah-garage-door';
          const description = isCapabilityBroker
            ? 'SSoT Capability Broker (stdio)'
            : `${transport} · ${candidate.sourceLabel}`;

          discovered.set(name, {
            name,
            source: candidate.sourceLabel,
            transport,
            commandOrUrl: safeCommandOrUrl,
            description,
            isCapabilityBroker,
            enabled,
          });
        }
      } catch {
        // Ignore malformed or unreadable config files
      }
    }

    return Array.from(discovered.values()).sort((a, b) => {
      if (a.isCapabilityBroker && !b.isCapabilityBroker) return -1;
      if (!a.isCapabilityBroker && b.isCapabilityBroker) return 1;
      return a.name.localeCompare(b.name);
    });
  }

  /**
   * Counts non-hidden worktree directories under the configured worktree root.
   */
  public countWorktrees(worktreeRoot: string): { exists: boolean; path: string; count: number } {
    const rawPath = worktreeRoot || '~/worktrees';
    const expanded = rawPath.startsWith('~')
      ? path.join(os.homedir(), rawPath.slice(1))
      : rawPath;

    if (!fs.existsSync(expanded)) {
      return { exists: false, path: rawPath, count: 0 };
    }

    try {
      const entries = fs.readdirSync(expanded, { withFileTypes: true });
      const count = entries.filter((e) => e.isDirectory() && !e.name.startsWith('.')).length;
      return { exists: true, path: rawPath, count };
    } catch {
      return { exists: false, path: rawPath, count: 0 };
    }
  }

  public async generateReport(workspaceRoots: string[] = []): Promise<SystemScanReport> {
    const clis = this.scanClis();
    const gateways = await this.scanGateways();
    const mcpServers = this.discoverMcpServers(workspaceRoots);

    return {
      clis,
      gateways,
      mcpServers,
      activeCombos: [],
      activeModels: [],
    };
  }
}

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { spawn, execSync } from 'child_process';
import { AgentHarnessId, CustomHarnessConfig, ProviderType as WebviewProviderType } from '../webview/types/workbench';

export interface DiscoveredAgent {
  key: string;
  name: string;
  runtime: string;
  role: string;
  detected: boolean;
  defaultModel: string;
}

export interface ModelCatalog {
  combos: string[];
  models: string[];
}

export type ProviderType = WebviewProviderType;

export interface ProviderConfig {
  type: ProviderType;
  baseUrl?: string;
  apiKey?: string;
  defaultModel?: string;
  authMethod?: 'oauth' | 'apikey' | 'local' | 'cli';
  accountLabel?: string;
}

export interface ProviderTestResult {
  ok: boolean;
  message: string;
  latencyMs: number;
  models?: string[];
}

export interface TeamExecutionContext {
  leadKey: string;
  memberKeys: string[];
  projectFolder: string;
}

export interface DelegationEvent {
  from: string;
  to: string;
  task: string;
  reply?: string;
  tokens?: number;
  latencyMs?: number;
  status: 'running' | 'done' | 'error';
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ExecuteMessageOptions {
  teamContext?: TeamExecutionContext;
  onDelegation?: (event: DelegationEvent) => void;
  history?: ChatHistoryTurn[];
  harness?: AgentHarnessId;
  customHarness?: CustomHarnessConfig;
  cwd?: string;
}

export interface AgentExecutionResult {
  content: string;
  thinking?: string;
  toolCalls?: { name: string; status: 'running' | 'done' | 'error'; summary?: string }[];
  tokens: number;
  latencyMs: number;
}

export const WORKBENCH_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'agento_send_message',
      description: 'Delegate a task or send a message to another agent in the Agento workbench (e.g. architect, developer, reviewer, researcher, tester, devops). The recipient agent executes the task and returns their response.',
      parameters: {
        type: 'object',
        properties: {
          recipient: {
            type: 'string',
            description: 'The key/name of the agent to message (e.g. "architect", "developer", "reviewer", "researcher", "tester", "devops")',
          },
          task: {
            type: 'string',
            description: 'The specific task, instruction, or query for the recipient agent to perform.',
          },
        },
        required: ['recipient', 'task'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'agento_list_agents',
      description: 'List all available agents currently configured in the Agento workbench and their capabilities.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
];

export class AgentBackend {
  private omniRouteKey: string = '';
  private omniRouteBaseUrl: string = 'http://127.0.0.1:20128';
  private providerConfig: ProviderConfig = {
    type: 'openrouter',
    baseUrl: 'https://openrouter.ai/api/v1',
  };

  constructor() {
    this.loadOmniRouteKey();
    this.detectInitialProvider();
  }

  public setProviderConfig(config: ProviderConfig): void {
    this.providerConfig = { ...this.providerConfig, ...config };
    if (config.baseUrl && config.type === 'omniroute') {
      this.omniRouteBaseUrl = config.baseUrl;
    }
  }

  public getProviderConfig(): ProviderConfig {
    return { ...this.providerConfig };
  }

  public getDefaultModelForProvider(type: ProviderType = this.providerConfig.type): string {
    switch (type) {
      case 'github-models':
        return 'gpt-4o';
      case 'anthropic':
        return 'claude-3-5-sonnet-20241022';
      case 'openai':
        return 'gpt-4o';
      case 'gemini':
        return 'gemini-2.5-flash';
      case 'ollama':
        return this.providerConfig.defaultModel || 'llama3.2';
      case 'lmstudio':
        return this.providerConfig.defaultModel || 'local-model';
      case 'omniroute':
        return 'nah-general-combo';
      case 'custom':
        return this.providerConfig.defaultModel || 'gpt-4o';
      case 'openrouter':
      default:
        return 'anthropic/claude-3.5-sonnet';
    }
  }

  private detectInitialProvider(): void {
    const omniDb = path.join(os.homedir(), '.omniroute', 'storage.sqlite');
    if (fs.existsSync(omniDb)) {
      this.providerConfig = {
        type: 'omniroute',
        baseUrl: 'http://127.0.0.1:20128',
      };
      return;
    }

    this.providerConfig = {
      type: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1',
    };
  }

  private loadOmniRouteKey(): string {
    if (this.omniRouteKey) return this.omniRouteKey;
    try {
      const envPath = path.join(os.homedir(), '.omniroute', '.env');
      if (fs.existsSync(envPath)) {
        const lines = fs.readFileSync(envPath, 'utf8').split('\n');
        for (const line of lines) {
          if (line.startsWith('OMNIROUTE_API_KEY=')) {
            this.omniRouteKey = line.split('=')[1].trim();
            break;
          }
        }
      }
    } catch (e) {
      console.warn('[AgentBackend] Failed to load OmniRoute key from .env:', e);
    }
    return this.omniRouteKey;
  }

  private findHermesBinary(): string {
    const candidates = [
      path.join(os.homedir(), '.local', 'bin', 'hermes'),
      '/usr/local/bin/hermes',
      '/opt/homebrew/bin/hermes',
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        return p;
      }
    }
    return 'hermes';
  }

  private getAugmentedEnv(): NodeJS.ProcessEnv {
    const extraPaths = [
      path.join(__dirname, '..', 'bin'),
      path.join(__dirname, 'bin'),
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
    return {
      ...process.env,
      PATH: `${extraPaths.join(':')}:${existing}`,
      TERM: 'dumb',
      HERMES_ACCEPT_HOOKS: '1',
    };
  }

  /**
   * Reads canonical active combos directly from OmniRoute SQLite database.
   */
  private getOmniRouteCombosFromSqlite(): string[] {
    const dbPath = path.join(os.homedir(), '.omniroute', 'storage.sqlite');
    if (!fs.existsSync(dbPath)) return [];
    try {
      const stdout = execSync(
        `/usr/bin/sqlite3 "${dbPath}" "SELECT name FROM combos ORDER BY sort_order ASC;"`,
        { encoding: 'utf8', timeout: 3000 }
      );
      return stdout
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.includes('╭') && !l.includes('│') && !l.includes('╞') && !l.includes('╰') && l !== 'name');
    } catch (err) {
      console.warn('[AgentBackend] SQLite query for combos failed:', err);
      return [];
    }
  }

  /**
   * Discovers configured engineering agents for the workbench.
   */
  public discoverAgents(): DiscoveredAgent[] {
    const defaultModel = this.getDefaultModelForProvider();

    const canonicalMap: Record<string, { name: string; runtime: string; role: string; defaultModel: string }> = {
      architect: {
        name: 'Architect',
        runtime: 'api',
        role: 'System Design & Architecture',
        defaultModel,
      },
      developer: {
        name: 'Developer',
        runtime: 'api',
        role: 'Implementation & Refactoring',
        defaultModel,
      },
      reviewer: {
        name: 'Reviewer',
        runtime: 'api',
        role: 'Code Review & Security',
        defaultModel,
      },
      researcher: {
        name: 'Researcher',
        runtime: 'api',
        role: 'Debugging & Research',
        defaultModel,
      },
      tester: {
        name: 'QA Engineer',
        runtime: 'api',
        role: 'Testing & Verification',
        defaultModel,
      },
      devops: {
        name: 'DevOps',
        runtime: 'api',
        role: 'CI/CD & Infrastructure',
        defaultModel,
      },
    };

    return Object.entries(canonicalMap).map(([key, info]) => ({
      key,
      name: info.name,
      runtime: info.runtime,
      role: info.role,
      detected: true,
      defaultModel: info.defaultModel,
    }));
  }

  /**
   * Fetches available models for the currently configured provider.
   */
  public async fetchModels(): Promise<ModelCatalog> {
    const type = this.providerConfig.type;

    if (type === 'github-models') {
      return {
        combos: [],
        models: [
          'gpt-4o',
          'gpt-4o-mini',
          'o3-mini',
          'DeepSeek-R1',
          'Meta-Llama-3.3-70B-Instruct',
        ],
      };
    }

    if (type === 'openrouter') {
      const curated = [
        'anthropic/claude-3.5-sonnet',
        'anthropic/claude-3.7-sonnet',
        'openai/gpt-4o',
        'openai/o3-mini',
        'google/gemini-2.5-pro-preview',
        'google/gemini-2.5-flash',
        'deepseek/deepseek-r1',
        'meta-llama/llama-3.3-70b-instruct',
      ];
      return { combos: [], models: curated };
    }

    if (type === 'anthropic') {
      return {
        combos: [],
        models: [
          'claude-3-7-sonnet-20250219',
          'claude-3-5-sonnet-20241022',
          'claude-3-5-haiku-20241022',
        ],
      };
    }

    if (type === 'openai') {
      const fallback = ['gpt-4o', 'gpt-4o-mini', 'o3-mini'];
      if (!this.providerConfig.apiKey) return { combos: [], models: fallback };
      try {
        const base = (this.providerConfig.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
        const resp = await fetch(`${base}/models`, {
          headers: { Authorization: `Bearer ${this.providerConfig.apiKey}` },
          signal: AbortSignal.timeout(3000),
        });
        if (resp.ok) {
          const json = (await resp.json()) as any;
          const live = (json.data || [])
            .map((m: any) => m.id as string)
            .filter((id: string) => /^(gpt-|o1|o3|o4)/.test(id) && !id.includes('audio') && !id.includes('realtime'))
            .slice(0, 20);
          if (live.length > 0) return { combos: [], models: live };
        }
      } catch {
        // fallback
      }
      return { combos: [], models: fallback };
    }

    if (type === 'gemini') {
      return {
        combos: [],
        models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
      };
    }

    if (type === 'ollama') {
      const base = (this.providerConfig.baseUrl || 'http://127.0.0.1:11434').replace(/\/v1\/?$/, '').replace(/\/+$/, '');
      try {
        const resp = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(2500) });
        if (resp.ok) {
          const json = (await resp.json()) as any;
          const live = (json.models || []).map((m: any) => m.name as string).filter(Boolean);
          if (live.length > 0) return { combos: [], models: live };
        }
      } catch {
        // fallback
      }
      return { combos: [], models: ['llama3.2', 'qwen2.5-coder', 'deepseek-r1'] };
    }

    if (type === 'lmstudio' || type === 'custom') {
      const base = (this.providerConfig.baseUrl || 'http://127.0.0.1:1234').replace(/\/+$/, '');
      const modelsUrl = base.endsWith('/v1') ? `${base}/models` : `${base}/v1/models`;
      try {
        const resp = await fetch(modelsUrl, {
          headers: this.providerConfig.apiKey ? { Authorization: `Bearer ${this.providerConfig.apiKey}` } : {},
          signal: AbortSignal.timeout(2500),
        });
        if (resp.ok) {
          const json = (await resp.json()) as any;
          const live = (json.data || []).map((m: any) => m.id as string).filter(Boolean).slice(0, 25);
          if (live.length > 0) return { combos: [], models: live };
        }
      } catch {
        // fallback
      }
      return { combos: [], models: [this.providerConfig.defaultModel || 'local-model'] };
    }

    // OmniRoute path (when explicitly selected or detected)
    const sqliteCombos = this.getOmniRouteCombosFromSqlite();
    const key = this.loadOmniRouteKey();
    let apiCombos: string[] = [];

    try {
      const resp = await fetch(`${this.omniRouteBaseUrl}/v1/models`, {
        headers: key ? { Authorization: `Bearer ${key}` } : {},
        signal: AbortSignal.timeout(2500),
      });

      if (resp.ok) {
        const json = (await resp.json()) as any;
        const rawList: string[] = (json.data || []).map((m: any) => m.id);
        apiCombos = rawList.filter((id) => !id.includes('embedding'));
      }
    } catch {
      // ignore
    }

    const merged = Array.from(new Set([...sqliteCombos, ...apiCombos]));
    return {
      combos: merged,
      models: merged.length > 0 ? [] : ['nah-general-combo'],
    };
  }

  /**
   * Executes a message query against the selected agent.
   * If it's a Hermes agent, tries CLI execution first with timeout.
   * Falls back to OmniRoute chat completions with full persona context.
   */
  public async executeMessage(
    agentKey: string,
    prompt: string,
    modelName?: string,
    depth: number = 0,
    options?: ExecuteMessageOptions
  ): Promise<AgentExecutionResult> {
    const startTime = Date.now();
    const cleanKey = agentKey.replace('agent-', '');

    // Universal engineering personas
    const personas: Record<string, string> = {
      architect: 'You are the System Architect agent in Agento Workbench. Focus on system design, module boundaries, API contracts, scalability, and trade-off analysis. Be concise, concrete, and technical. You can use agento_send_message to delegate subtasks to peer agents (developer, reviewer, researcher, tester, devops).',
      developer: 'You are the Lead Developer agent in Agento Workbench. Focus on clean, production-quality implementation, refactoring, and bug fixes. Provide exact code and concrete steps. You can use agento_send_message to coordinate with peer agents.',
      reviewer: 'You are the Code Reviewer & Security Specialist agent in Agento Workbench. Focus on correctness, edge cases, security vulnerabilities, performance, and maintainability. Be thorough and evidence-based. You can use agento_send_message to ask peer agents for fixes or context.',
      researcher: 'You are the Technical Researcher & Debugger agent in Agento Workbench. Focus on root-cause analysis, library/API investigation, and synthesizing clear answers. You can use agento_send_message to collaborate with peer agents.',
      tester: 'You are the QA & Verification Engineer agent in Agento Workbench. Focus on test strategy, edge-case coverage, reproduction steps, and verification gates. You can use agento_send_message to coordinate with peer agents.',
      devops: 'You are the DevOps & Infrastructure agent in Agento Workbench. Focus on CI/CD pipelines, Docker, deployments, observability, and environment reliability. You can use agento_send_message to coordinate with peer agents.',
    };

    let systemPrompt = personas[cleanKey] || `You are the ${cleanKey} agent in Agento Workbench. You have access to agento_send_message to collaborate with peer agents.`;

    if (options?.teamContext) {
      const { leadKey, memberKeys, projectFolder } = options.teamContext;
      const cleanLead = leadKey.replace('agent-', '');
      const memberTags = memberKeys.map((k) => `@${k.replace('agent-', '')}`).join(', ');
      if (cleanKey === cleanLead) {
        systemPrompt += `\n\n[TEAM MODE — LEAD]: You are currently acting as TEAM LEAD in Agento Team Mode for project '${projectFolder}'. Active team members: ${memberTags}. Decompose the user's goal, delegate subtasks to relevant teammates using agento_send_message(recipient, task), and synthesize their responses into a unified result.`;
      } else {
        systemPrompt += `\n\n[TEAM MODE — MEMBER]: You are collaborating in Agento Team Mode for project '${projectFolder}' under Team Lead @${cleanLead}. Active team: ${memberTags}.`;
      }
    }

    if (options?.customHarness && depth === 0) {
      return this.runCustomHarness(options.customHarness, cleanKey, prompt, systemPrompt, options.cwd, startTime, depth, options);
    }

    if (options?.harness && options.harness !== 'api' && options.harness !== 'ollama' && depth === 0) {
      return this.runCliHarness(options.harness, prompt, systemPrompt, options.cwd, startTime);
    }

    const effectiveModel = modelName?.trim() || this.getDefaultModelForProvider();

    if (this.providerConfig.type === 'omniroute') {
      return this.queryOmniRoute(cleanKey, systemPrompt, prompt, effectiveModel, startTime, depth, options);
    }

    if (this.providerConfig.type === 'anthropic') {
      if (!this.providerConfig.apiKey) {
        return {
          content: `[${cleanKey.toUpperCase()}]: Anthropic API key is not configured yet. Open Setup Wizard or Settings to add your API key (or sign in with GitHub / OpenRouter OAuth).`,
          thinking: 'Missing Anthropic API key.',
          toolCalls: [{ name: 'Setup Required', status: 'error', summary: 'Configure Provider or OAuth' }],
          tokens: 0,
          latencyMs: Date.now() - startTime,
        };
      }
      return this.queryAnthropicDirect(cleanKey, systemPrompt, prompt, effectiveModel, startTime, options?.history);
    }

    const requiresKey = ['github-models', 'openrouter', 'openai', 'gemini'].includes(this.providerConfig.type);
    if (requiresKey && !this.providerConfig.apiKey) {
      return {
        content: `[${cleanKey.toUpperCase()}]: ${this.providerConfig.type.toUpperCase()} authentication is not configured yet. Click "Open Setup Wizard" or "Sign in with GitHub" in the top banner to connect.`,
        thinking: `Missing ${this.providerConfig.type} credentials.`,
        toolCalls: [{ name: 'Setup Required', status: 'error', summary: 'Configure Provider or OAuth' }],
        tokens: 0,
        latencyMs: Date.now() - startTime,
      };
    }

    return this.queryOpenAICompatible(this.providerConfig, cleanKey, systemPrompt, prompt, effectiveModel, startTime, depth, options);
  }

  private findCliBinary(candidates: string[]): string | null {
    const extraDirs = [
      path.join(os.homedir(), '.local', 'bin'),
      path.join(os.homedir(), '.npm-global', 'bin'),
      '/usr/local/bin',
      '/opt/homebrew/bin',
    ];
    for (const bin of candidates) {
      for (const dir of extraDirs) {
        const full = path.join(dir, bin);
        if (fs.existsSync(full)) return full;
      }
      try {
        const resolved = execSync(`PATH="${this.getAugmentedEnv().PATH}" which ${bin}`, {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
          timeout: 1000,
        }).trim();
        if (resolved && fs.existsSync(resolved)) return resolved;
      } catch {
        // continue
      }
    }
    return null;
  }

  private runCliHarness(
    harness: AgentHarnessId,
    prompt: string,
    systemPrompt: string,
    cwd: string | undefined,
    startTime: number,
    timeoutMs: number = 90000
  ): Promise<AgentExecutionResult> {
    const specMap: Record<string, { bins: string[]; args: (p: string) => string[]; label: string }> = {
      claude: {
        bins: ['claude'],
        args: (p) => ['-p', p, '--output-format', 'text'],
        label: 'Claude Code CLI',
      },
      codex: {
        bins: ['codex'],
        args: (p) => ['exec', p],
        label: 'ChatGPT / OpenAI Codex CLI',
      },
      'gemini-cli': {
        bins: ['gemini'],
        args: (p) => ['-p', p],
        label: 'Gemini CLI',
      },
      'cursor-agent': {
        bins: ['cursor-agent', 'agent'],
        args: (p) => ['-p', p],
        label: 'Cursor Agent CLI',
      },
      opencode: {
        bins: ['opencode'],
        args: (p) => ['run', p],
        label: 'OpenCode CLI',
      },
      hermes: {
        bins: ['hermes'],
        args: (p) => ['chat', '-q', p, '--oneshot', '-Q'],
        label: 'Hermes Agent CLI',
      },
      openclaw: {
        bins: ['openclaw'],
        args: (p) => ['agent', '--message', p],
        label: 'OpenClaw CLI',
      },
      antigravity: {
        bins: ['agy'],
        args: (p) => ['chat', '-p', p],
        label: 'AntiGravity CLI',
      },
      cline: {
        bins: ['cline'],
        args: (p) => ['-p', p],
        label: 'Cline CLI',
      },
      aider: {
        bins: ['aider'],
        args: (p) => ['--message', p, '--yes-always', '--no-auto-commits'],
        label: 'Aider CLI',
      },
    };

    const spec = specMap[harness];
    if (!spec) {
      return Promise.resolve({
        content: `Unknown CLI harness "${harness}". Switch this panel to API / OAuth in Settings.`,
        toolCalls: [{ name: 'Harness Error', status: 'error', summary: harness }],
        tokens: 0,
        latencyMs: Date.now() - startTime,
      });
    }

    const binPath = this.findCliBinary(spec.bins);
    if (!binPath) {
      return Promise.resolve({
        content: `${spec.label} was not found on your PATH. Install it or switch this panel to API / OAuth in Settings → Agents & Harnesses.`,
        toolCalls: [{ name: 'Setup Required', status: 'error', summary: `${spec.label} not installed` }],
        tokens: 0,
        latencyMs: Date.now() - startTime,
      });
    }

    const combinedPrompt = `${systemPrompt}\n\nUser request:\n${prompt}`;

    return new Promise((resolve) => {
      let finished = false;
      const proc = spawn(binPath, spec.args(combinedPrompt), {
        cwd: cwd && fs.existsSync(cwd) ? cwd : os.homedir(),
        env: this.getAugmentedEnv(),
        shell: false,
      });

      let stdout = '';
      let stderr = '';

      const timer = setTimeout(() => {
        if (!finished) {
          finished = true;
          proc.kill('SIGTERM');
          resolve({
            content: `${spec.label} timed out after ${Math.round(timeoutMs / 1000)}s.`,
            toolCalls: [{ name: spec.label, status: 'error', summary: 'Timed out' }],
            tokens: 0,
            latencyMs: Date.now() - startTime,
          });
        }
      }, timeoutMs);

      proc.stdout.on('data', (d) => (stdout += d.toString()));
      proc.stderr.on('data', (d) => (stderr += d.toString()));

      proc.on('close', (code) => {
        clearTimeout(timer);
        if (finished) return;
        finished = true;
        const cleanOut = stdout.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '').trim();
        const cleanErr = stderr.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '').trim();
        const latencyMs = Date.now() - startTime;

        if (code === 0 && cleanOut) {
          resolve({
            content: cleanOut,
            thinking: `Executed via ${spec.label} (${path.basename(binPath)}).`,
            toolCalls: [{ name: spec.label, status: 'done', summary: 'CLI execution complete' }],
            tokens: Math.ceil(cleanOut.length / 4),
            latencyMs,
          });
        } else {
          resolve({
            content: `${spec.label} exited with code ${code}${cleanErr ? `: ${cleanErr.slice(0, 300)}` : ''}. If you haven't signed in yet, click "Sign in via Terminal" in Settings → Agents & Harnesses.`,
            toolCalls: [{ name: 'Setup Required', status: 'error', summary: `${spec.label} auth/exec failed` }],
            tokens: 0,
            latencyMs,
          });
        }
      });

      proc.on('error', (err) => {
        clearTimeout(timer);
        if (finished) return;
        finished = true;
        resolve({
          content: `Failed to launch ${spec.label}: ${err.message}`,
          toolCalls: [{ name: 'Setup Required', status: 'error', summary: err.message }],
          tokens: 0,
          latencyMs: Date.now() - startTime,
        });
      });
    });
  }

  public tokenizeCustomArgs(template: string, prompt: string): string[] {
    const tokens: string[] = [];
    const regex = /"([^"]*)"|'([^']*)'|(\S+)/g;
    let match: RegExpExecArray | null;
    let replaced = false;
    while ((match = regex.exec(template)) !== null) {
      const raw = match[1] ?? match[2] ?? match[3] ?? '';
      if (raw.includes('{prompt}')) {
        tokens.push(raw.replace(/\{prompt\}/g, prompt));
        replaced = true;
      } else {
        tokens.push(raw);
      }
    }
    if (!replaced) {
      tokens.push(prompt);
    }
    return tokens;
  }

  private async runCustomHarness(
    custom: CustomHarnessConfig,
    agentKey: string,
    prompt: string,
    systemPrompt: string,
    cwd: string | undefined,
    startTime: number,
    depth: number,
    options?: ExecuteMessageOptions
  ): Promise<AgentExecutionResult> {
    if (custom.kind === 'http') {
      if (!custom.baseUrl) {
        return {
          content: `Custom endpoint "${custom.name}" is missing a Base URL.`,
          toolCalls: [{ name: 'Setup Required', status: 'error', summary: 'Missing Base URL' }],
          tokens: 0,
          latencyMs: Date.now() - startTime,
        };
      }
      return this.queryOpenAICompatible(
        {
          type: 'custom',
          baseUrl: custom.baseUrl,
          apiKey: custom.apiKey,
          defaultModel: custom.model || 'local-model',
        },
        agentKey,
        systemPrompt,
        prompt,
        custom.model || 'local-model',
        startTime,
        depth,
        options
      );
    }

    const cmd = custom.command?.trim();
    if (!cmd) {
      return {
        content: `Custom CLI harness "${custom.name}" is missing a command path.`,
        toolCalls: [{ name: 'Setup Required', status: 'error', summary: 'Missing CLI command' }],
        tokens: 0,
        latencyMs: Date.now() - startTime,
      };
    }

    const binPath = path.isAbsolute(cmd) ? (fs.existsSync(cmd) ? cmd : null) : this.findCliBinary([cmd]);
    if (!binPath) {
      return {
        content: `Custom CLI "${cmd}" was not found on PATH.`,
        toolCalls: [{ name: 'Setup Required', status: 'error', summary: `${cmd} not found` }],
        tokens: 0,
        latencyMs: Date.now() - startTime,
      };
    }

    const combinedPrompt = `${systemPrompt}\n\nUser request:\n${prompt}`;
    const args = this.tokenizeCustomArgs(custom.argsTemplate || '{prompt}', combinedPrompt);

    return new Promise((resolve) => {
      let finished = false;
      const proc = spawn(binPath, args, {
        cwd: cwd && fs.existsSync(cwd) ? cwd : os.homedir(),
        env: this.getAugmentedEnv(),
        shell: false,
      });
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        if (!finished) {
          finished = true;
          proc.kill('SIGTERM');
          resolve({
            content: `${custom.name} timed out after 90s.`,
            toolCalls: [{ name: custom.name, status: 'error', summary: 'Timed out' }],
            tokens: 0,
            latencyMs: Date.now() - startTime,
          });
        }
      }, 90000);
      proc.stdout.on('data', (d) => (stdout += d.toString()));
      proc.stderr.on('data', (d) => (stderr += d.toString()));
      proc.on('close', (code) => {
        clearTimeout(timer);
        if (finished) return;
        finished = true;
        const cleanOut = stdout.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '').trim();
        const cleanErr = stderr.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '').trim();
        if (code === 0 && cleanOut) {
          resolve({
            content: cleanOut,
            thinking: `Executed via custom CLI "${custom.name}" (${path.basename(binPath)}).`,
            toolCalls: [{ name: custom.name, status: 'done', summary: 'Custom CLI complete' }],
            tokens: Math.ceil(cleanOut.length / 4),
            latencyMs: Date.now() - startTime,
          });
        } else {
          resolve({
            content: `${custom.name} exited with code ${code}${cleanErr ? `: ${cleanErr.slice(0, 300)}` : ''}.`,
            toolCalls: [{ name: custom.name, status: 'error', summary: `Exit ${code}` }],
            tokens: 0,
            latencyMs: Date.now() - startTime,
          });
        }
      });
      proc.on('error', (err) => {
        clearTimeout(timer);
        if (finished) return;
        finished = true;
        resolve({
          content: `Failed to launch ${custom.name}: ${err.message}`,
          toolCalls: [{ name: custom.name, status: 'error', summary: err.message }],
          tokens: 0,
          latencyMs: Date.now() - startTime,
        });
      });
    });
  }

  private getDefaultModelForAgent(key: string): string {
    switch (key) {
      case 'omo':
        return 'nah-coding-combo';
      case 'gravito':
        return 'nah-services-combo';
      case 'humano':
        return 'nah-reasoning-combo';
      case 'astro':
        return 'astro-primary';
      case 'curso':
        return 'curso-operations';
      case 'uno':
      default:
        return 'nah-general-combo';
    }
  }

  private runHermesCli(
    profile: string,
    prompt: string,
    modelName?: string,
    timeoutMs: number = 65000
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let resolved = false;
      const hermesBin = this.findHermesBinary();
      const env = this.getAugmentedEnv();

      // Programmatic non-interactive execution: hermes -p <profile> chat [-m <model>] -q "<prompt>" --oneshot -Q
      const args = ['-p', profile, 'chat'];
      if (modelName && !modelName.startsWith('OmniRoute -') && !modelName.includes('undefined')) {
        args.push('-m', modelName);
      }
      args.push('-q', prompt, '--oneshot', '-Q');

      const proc = spawn(hermesBin, args, { env });

      let stdout = '';
      let stderr = '';

      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          proc.kill('SIGTERM');
          reject(new Error(`Hermes CLI timed out after ${timeoutMs}ms`));
        }
      }, timeoutMs);

      proc.stdout.on('data', (d) => {
        stdout += d.toString();
      });

      proc.stderr.on('data', (d) => {
        stderr += d.toString();
      });

      proc.on('close', (code) => {
        clearTimeout(timer);
        if (resolved) return;
        resolved = true;

        if (code === 0 && stdout.trim().length > 0) {
          const parsed = this.parseHermesOutput(stdout);
          resolve(parsed);
        } else {
          reject(new Error(`Hermes CLI exited with code ${code}: ${stderr || stdout}`));
        }
      });

      proc.on('error', (err) => {
        clearTimeout(timer);
        if (resolved) return;
        resolved = true;
        reject(err);
      });
    });
  }

  private parseHermesOutput(raw: string): string {
    // Strip ANSI escape sequences
    const clean = raw.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '').replace(/\r/g, '');
    const lines = clean.split('\n');

    // Filter out session resumption headers, metadata lines, and border lines
    const contentLines: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (
        line.startsWith('─────') ||
        line.startsWith('Resume this session with:') ||
        line.startsWith('Session:') ||
        line.startsWith('Title:') ||
        line.startsWith('Duration:') ||
        line.startsWith('Messages:') ||
        line.startsWith('session_id:') ||
        line.startsWith('Last progress:') ||
        line.startsWith('[nah-behave]') ||
        line.startsWith('Query:') ||
        line.includes('Failed to start wake word') ||
        line.includes('Wake-word microphone is already owned')
      ) {
        continue;
      }
      contentLines.push(lines[i]);
    }

    const result = contentLines.join('\n').trim();
    return result.length > 0 ? result : raw.trim();
  }

  private async handleToolCallsLoop(
    url: string,
    headers: Record<string, string>,
    model: string,
    maxTokens: number,
    agentKey: string,
    systemPrompt: string,
    prompt: string,
    choiceMessage: any,
    depth: number,
    startTime: number,
    options?: ExecuteMessageOptions
  ): Promise<AgentExecutionResult | null> {
    const executedToolCalls: { name: string; status: 'running' | 'done' | 'error'; summary?: string }[] = [];
    const followUpMessages: any[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt },
      choiceMessage,
    ];

    for (const tc of choiceMessage.tool_calls) {
      if (tc.function?.name === 'agento_send_message') {
        try {
          const args = JSON.parse(tc.function.arguments || '{}');
          const targetAgent = args.recipient?.toLowerCase()?.replace('@', '') || 'omo';
          const subTask = args.task || 'Please provide status update.';
          executedToolCalls.push({
            name: `Delegated to @${targetAgent}`,
            status: 'running',
            summary: subTask.slice(0, 60),
          });
          options?.onDelegation?.({ from: agentKey, to: targetAgent, task: subTask, status: 'running' });

          const subResult = await this.executeMessage(targetAgent, subTask, undefined, depth + 1, options);

          executedToolCalls[executedToolCalls.length - 1].status = 'done';
          executedToolCalls[executedToolCalls.length - 1].summary = `Completed: ${subResult.content.slice(0, 70)}...`;
          options?.onDelegation?.({
            from: agentKey,
            to: targetAgent,
            task: subTask,
            reply: subResult.content,
            tokens: subResult.tokens,
            latencyMs: subResult.latencyMs,
            status: 'done',
          });

          followUpMessages.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: `Response from @${targetAgent}: ${subResult.content}`,
          });
        } catch (err: any) {
          executedToolCalls.push({
            name: 'Delegation Error',
            status: 'error',
            summary: err.message?.slice(0, 60),
          });
          followUpMessages.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: `Error communicating with agent: ${err.message}`,
          });
        }
      } else if (tc.function?.name === 'agento_list_agents') {
        const roster = this.discoverAgents().map((a) => `@${a.key}: ${a.name} (${a.role})`);
        executedToolCalls.push({
          name: 'List Workbench Agents',
          status: 'done',
          summary: `${roster.length} agents discovered`,
        });
        followUpMessages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(roster),
        });
      }
    }

    try {
      const synthResp = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: followUpMessages,
          max_tokens: maxTokens,
        }),
      });

      if (synthResp.ok) {
        const synthData = (await synthResp.json()) as any;
        const synthChoice = synthData.choices?.[0];
        const synthContent = synthChoice?.message?.content || choiceMessage?.content;
        return {
          content: synthContent,
          thinking: `Orchestrated cross-agent delegation loop with ${executedToolCalls.length} tool invocation(s).`,
          toolCalls: executedToolCalls,
          tokens: synthData.usage?.total_tokens || 350,
          latencyMs: Date.now() - startTime,
        };
      }
    } catch (synthErr) {
      console.warn('[AgentBackend] Tool synthesis turn failed:', synthErr);
    }
    return null;
  }

  private async queryOmniRoute(
    agentKey: string,
    systemPrompt: string,
    prompt: string,
    model: string,
    startTime: number,
    depth: number = 0,
    options?: ExecuteMessageOptions
  ): Promise<AgentExecutionResult> {
    const key = this.loadOmniRouteKey();
    const url = `${this.omniRouteBaseUrl}/v1/chat/completions`;

    // Resilient fallback candidate chain if requested model returns 400/429/500/503
    const candidateModels = [
      model,
      'curso-operations',
      'nah-general-combo',
      'astro-primary',
      'nah-services-combo',
      'static-best-coding',
    ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

    let lastError: Error | null = null;

    const historyMsgs = (options?.history || []).slice(-20);
    const messagesPayload = [
      { role: 'system', content: systemPrompt },
      ...historyMsgs,
      { role: 'user', content: prompt },
    ];

    for (const currentModel of candidateModels) {
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(key ? { Authorization: `Bearer ${key}` } : {}),
          },
          body: JSON.stringify({
            model: currentModel,
            messages: messagesPayload,
            tools: WORKBENCH_TOOLS,
            max_tokens: 2048,
          }),
        });

        if (!resp.ok) {
          const errText = await resp.text();
          console.warn(`[AgentBackend] Model ${currentModel} returned HTTP ${resp.status}: ${errText.slice(0, 100)}`);
          lastError = new Error(`HTTP ${resp.status}: ${errText.slice(0, 80)}`);
          continue; // try next candidate in chain
        }

        const data = (await resp.json()) as any;
        const choice = data.choices?.[0];

        // Handle Tool Calls (A2A / Function Calling)
        if (choice?.message?.tool_calls && choice.message.tool_calls.length > 0 && depth < 3) {
          const synthResult = await this.handleToolCallsLoop(
            url,
            { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
            currentModel,
            2048,
            agentKey,
            systemPrompt,
            prompt,
            choice.message,
            depth,
            startTime,
            options
          );
          if (synthResult) return synthResult;
        }

        let content = choice?.message?.content || choice?.message?.reasoning_content || 'Response processed successfully.';

        if (!choice?.message?.content && choice?.message?.reasoning_content) {
          const rawReason = choice.message.reasoning_content;
          const cleanReason = rawReason.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
          content = cleanReason.length > 0 ? cleanReason : rawReason;
        }

        const tokens = data.usage?.total_tokens || Math.ceil((prompt.length + content.length) / 4);
        const latencyMs = Date.now() - startTime;
        const usedFallback = currentModel !== model;

        return {
          content,
          thinking: usedFallback
            ? `Routed via resilient fallback combo [${currentModel}] (requested [${model}] unavailable).`
            : choice?.message?.reasoning_content
            ? `Reasoning model deliberation: ${choice.message.reasoning_content.slice(0, 150)}...`
            : `Deliberated via model [${currentModel}] on OmniRoute gateway.`,
          toolCalls: [{ name: 'OmniRoute Gateway', status: 'done', summary: `Model: ${currentModel}` }],
          tokens,
          latencyMs,
        };
      } catch (err: any) {
        lastError = err;
        console.warn(`[AgentBackend] Network/dispatch error for model ${currentModel}:`, err.message);
      }
    }

    const latencyMs = Date.now() - startTime;
    return {
      content: `[${agentKey.toUpperCase()}]: Welcome to Agento! Local model gateway at port 20128 is offline. Open Settings (gear icon) or the Walkthrough to configure an API key (OpenRouter, Anthropic, OpenAI) or local AI (Ollama).`,
      thinking: `Fallback handler invoked for ${agentKey}. OmniRoute unreachable (${lastError?.message || 'offline'}).`,
      toolCalls: [{ name: 'Setup Required', status: 'error', summary: 'Configure Provider in Settings' }],
      tokens: 40,
      latencyMs,
    };
  }

  /**
   * Tests connection to a model provider (OpenRouter, OpenAI, Anthropic, Gemini, Ollama, LM Studio, OmniRoute).
   */
  public async testConnection(config: ProviderConfig): Promise<ProviderTestResult> {
    const start = Date.now();
    try {
      if (config.type === 'anthropic') {
        if (!config.apiKey) {
          return { ok: false, message: 'Anthropic API key is required.', latencyMs: 0 };
        }
        const resp = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': config.apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: 'claude-3-haiku-20240307',
            max_tokens: 5,
            messages: [{ role: 'user', content: 'Ping' }],
          }),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return { ok: true, message: `Connected to Anthropic API (${latencyMs}ms)`, latencyMs, models: ['claude-3-7-sonnet', 'claude-3-5-sonnet', 'claude-3-haiku'] };
        }
        const err = await resp.text();
        return { ok: false, message: `Anthropic error (HTTP ${resp.status}): ${err.slice(0, 100)}`, latencyMs };
      }

      if (config.type === 'ollama') {
        const base = config.baseUrl || 'http://localhost:11434';
        const resp = await fetch(`${base}/api/tags`);
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const json = (await resp.json()) as any;
          const models = (json.models || []).map((m: any) => m.name);
          return {
            ok: true,
            message: `Connected to local Ollama (${latencyMs}ms). ${models.length} model(s) available.`,
            latencyMs,
            models,
          };
        }
        return { ok: false, message: `Ollama returned HTTP ${resp.status}. Ensure Ollama is running.`, latencyMs };
      }

      if (config.type === 'lmstudio') {
        const base = config.baseUrl || 'http://localhost:1234';
        const resp = await fetch(`${base}/v1/models`);
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const json = (await resp.json()) as any;
          const models = (json.data || []).map((m: any) => m.id);
          return {
            ok: true,
            message: `Connected to local LM Studio (${latencyMs}ms). ${models.length} model(s) active.`,
            latencyMs,
            models,
          };
        }
        return { ok: false, message: `LM Studio returned HTTP ${resp.status}. Ensure local server is started.`, latencyMs };
      }

      if (config.type === 'github-models') {
        if (!config.apiKey) {
          return { ok: false, message: 'Sign in with GitHub OAuth to use GitHub Models.', latencyMs: 0 };
        }
        const resp = await fetch('https://models.inference.ai.azure.com/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            max_tokens: 1,
            messages: [{ role: 'user', content: 'ping' }],
          }),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return {
            ok: true,
            message: `Connected to GitHub Models (${latencyMs}ms)`,
            latencyMs,
            models: ['gpt-4o', 'gpt-4o-mini', 'o3-mini', 'DeepSeek-R1', 'Meta-Llama-3.3-70B-Instruct'],
          };
        }
        const err = await resp.text();
        return { ok: false, message: `GitHub Models error (HTTP ${resp.status}): ${err.slice(0, 100)}`, latencyMs };
      }

      if (config.type === 'openrouter') {
        if (!config.apiKey) {
          return { ok: false, message: 'OpenRouter API key is required.', latencyMs: 0 };
        }
        const resp = await fetch('https://openrouter.ai/api/v1/models', {
          headers: { Authorization: `Bearer ${config.apiKey}` },
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const json = (await resp.json()) as any;
          const count = (json.data || []).length;
          return {
            ok: true,
            message: `Connected to OpenRouter (${latencyMs}ms) — ${count}+ models available.`,
            latencyMs,
            models: ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o', 'google/gemini-2.0-flash-001', 'deepseek/deepseek-r1'],
          };
        }
        return { ok: false, message: `OpenRouter returned HTTP ${resp.status}. Check API key.`, latencyMs };
      }

      if (config.type === 'openai') {
        if (!config.apiKey) {
          return { ok: false, message: 'OpenAI API key is required.', latencyMs: 0 };
        }
        const resp = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${config.apiKey}` },
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return {
            ok: true,
            message: `Connected to OpenAI API (${latencyMs}ms).`,
            latencyMs,
            models: ['gpt-4o', 'gpt-4o-mini', 'o3-mini', 'o1'],
          };
        }
        return { ok: false, message: `OpenAI returned HTTP ${resp.status}. Check API key.`, latencyMs };
      }

      if (config.type === 'gemini') {
        if (!config.apiKey) {
          return { ok: false, message: 'Gemini API key is required.', latencyMs: 0 };
        }
        const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/models', {
          headers: { Authorization: `Bearer ${config.apiKey}` },
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return {
            ok: true,
            message: `Connected to Google Gemini (${latencyMs}ms).`,
            latencyMs,
            models: ['gemini-2.0-flash', 'gemini-2.5-pro', 'gemini-1.5-pro'],
          };
        }
        return { ok: false, message: `Gemini returned HTTP ${resp.status}. Check API key.`, latencyMs };
      }

      // Default: OmniRoute / Custom endpoint
      const base = config.baseUrl || this.omniRouteBaseUrl;
      const key = config.apiKey || this.loadOmniRouteKey();
      const resp = await fetch(`${base}/v1/models`, {
        headers: key ? { Authorization: `Bearer ${key}` } : {},
      });
      const latencyMs = Date.now() - start;
      if (resp.ok) {
        const json = (await resp.json()) as any;
        const count = (json.data || []).length;
        return {
          ok: true,
          message: `Connected to gateway (${latencyMs}ms) — ${count} route(s) active.`,
          latencyMs,
          models: (json.data || []).map((m: any) => m.id).slice(0, 20),
        };
      }
      return { ok: false, message: `Gateway at ${base} returned HTTP ${resp.status}.`, latencyMs };
    } catch (err: any) {
      return { ok: false, message: `Connection error: ${err.message || 'Host unreachable'}`, latencyMs: Date.now() - start };
    }
  }

  private async queryAnthropicDirect(
    agentKey: string,
    systemPrompt: string,
    prompt: string,
    model: string,
    startTime: number,
    history?: ChatHistoryTurn[]
  ): Promise<AgentExecutionResult> {
    const key = this.providerConfig.apiKey;
    const targetModel = model.includes('claude') ? model : 'claude-3-5-sonnet-20241022';
    const historyMsgs = (history || []).slice(-20);
    try {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key || '',
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: targetModel,
          max_tokens: 2048,
          system: systemPrompt,
          messages: [...historyMsgs, { role: 'user', content: prompt }],
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 100)}`);
      }

      const data = (await resp.json()) as any;
      const content = data.content?.[0]?.text || 'Response received.';
      const tokens = (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0);
      const latencyMs = Date.now() - startTime;

      return {
        content,
        thinking: `Deliberated directly via Anthropic [${targetModel}].`,
        toolCalls: [{ name: 'Anthropic Direct', status: 'done', summary: targetModel }],
        tokens: tokens || Math.ceil((prompt.length + content.length) / 4),
        latencyMs,
      };
    } catch (err: any) {
      return {
        content: `[${agentKey.toUpperCase()}]: Direct Anthropic call failed: ${err.message}. Check API key in Settings.`,
        thinking: `Direct Anthropic error: ${err.message}`,
        toolCalls: [{ name: 'Anthropic API', status: 'error', summary: 'Call failed' }],
        tokens: 30,
        latencyMs: Date.now() - startTime,
      };
    }
  }

  private async queryOpenAICompatible(
    config: ProviderConfig,
    agentKey: string,
    systemPrompt: string,
    prompt: string,
    model: string,
    startTime: number,
    depth: number = 0,
    options?: ExecuteMessageOptions
  ): Promise<AgentExecutionResult> {
    let baseUrl = config.baseUrl || 'https://api.openai.com/v1';
    if (config.type === 'github-models') baseUrl = 'https://models.inference.ai.azure.com';
    else if (config.type === 'openrouter') baseUrl = 'https://openrouter.ai/api/v1';
    else if (config.type === 'ollama') baseUrl = 'http://localhost:11434/v1';
    else if (config.type === 'lmstudio') baseUrl = 'http://localhost:1234/v1';
    else if (config.type === 'gemini') baseUrl = 'https://generativelanguage.googleapis.com/v1beta/openai';

    const url = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

    let targetModel = model;
    if (config.type === 'openrouter' && (model.includes('combo') || model.includes('primary'))) {
      targetModel = 'anthropic/claude-3.5-sonnet';
    } else if (config.type === 'openai' && (model.includes('combo') || model.includes('primary'))) {
      targetModel = 'gpt-4o';
    } else if (config.type === 'gemini' && (model.includes('combo') || model.includes('primary'))) {
      targetModel = 'gemini-2.0-flash';
    }

    const historyMsgs = (options?.history || []).slice(-20);
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: targetModel,
          messages: [
            { role: 'system', content: systemPrompt },
            ...historyMsgs,
            { role: 'user', content: prompt },
          ],
          tools: WORKBENCH_TOOLS,
          max_tokens: 2048,
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 100)}`);
      }

      const data = (await resp.json()) as any;
      const choice = data.choices?.[0];

      // Handle Tool Calls (A2A / Function Calling)
      if (choice?.message?.tool_calls && choice.message.tool_calls.length > 0 && depth < 3) {
        const synthResult = await this.handleToolCallsLoop(
          url,
          { 'Content-Type': 'application/json', ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) },
          targetModel,
          1024,
          agentKey,
          systemPrompt,
          prompt,
          choice.message,
          depth,
          startTime,
          options
        );
        if (synthResult) return synthResult;
      }

      const content = choice?.message?.content || choice?.message?.reasoning_content || 'Response processed.';
      const tokens = data.usage?.total_tokens || Math.ceil((prompt.length + content.length) / 4);
      const latencyMs = Date.now() - startTime;

      return {
        content,
        thinking: `Processed via ${config.type.toUpperCase()} [${targetModel}].`,
        toolCalls: [{ name: `${config.type.toUpperCase()} API`, status: 'done', summary: targetModel }],
        tokens,
        latencyMs,
      };
    } catch (err: any) {
      return {
        content: `[${agentKey.toUpperCase()}]: ${config.type.toUpperCase()} call failed (${err.message}). Check connection settings.`,
        thinking: `Provider dispatch error: ${err.message}`,
        toolCalls: [{ name: `${config.type.toUpperCase()} Error`, status: 'error', summary: err.message.slice(0, 30) }],
        tokens: 30,
        latencyMs: Date.now() - startTime,
      };
    }
  }
}

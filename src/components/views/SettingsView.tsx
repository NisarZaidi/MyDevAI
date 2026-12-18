import { RotateCcw } from 'lucide-react';
import type {
  AssistantSettings,
  IntegrationStatus,
  MCPServerConfig,
  ModelId,
  ThinkingLevel,
} from '../../types/assistant.ts';

interface SettingsViewProps {
  settings: AssistantSettings;
  mcpServers: MCPServerConfig[];
  integrations: IntegrationStatus[];
  onUpdateSettings: (partial: Partial<AssistantSettings>) => Promise<void>;
  onToggleMcp: (id: string, enabled: boolean) => Promise<void>;
  onResetWorkspace: () => Promise<void>;
}

export function SettingsView({
  settings,
  mcpServers,
  integrations,
  onUpdateSettings,
  onToggleMcp,
  onResetWorkspace,
}: SettingsViewProps) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Workspace Settings
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Configure model behavior, voice dictation, active MCP tool servers, and inspect
            infrastructure adapter bindings.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetWorkspace}
          className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#151922] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1C222E] hover:text-white whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Sample Workspace
        </button>
      </div>

      {/* Assistant & Model Configuration */}
      <section className="rounded-xl border border-white/[0.08] bg-[#11151E] p-5">
        <h2 className="font-display text-base font-semibold text-white">
          Model &amp; Interaction Preferences
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-model" className="mb-1.5 block text-xs font-medium text-slate-300">
              Default Model
            </label>
            <select
              id="settings-model"
              value={settings.defaultModel}
              onChange={(e) => onUpdateSettings({ defaultModel: e.target.value as ModelId })}
              className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Balanced Reasoning)</option>
              <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (Fast)</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-thinking" className="mb-1.5 block text-xs font-medium text-slate-300">
              Reasoning Depth (Hydrogen)
            </label>
            <select
              id="settings-thinking"
              value={settings.thinkingLevel}
              onChange={(e) =>
                onUpdateSettings({ thinkingLevel: e.target.value as ThinkingLevel })
              }
              className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="low">Low — Fast Iteration</option>
              <option value="medium">Medium — Balanced Architecture</option>
              <option value="high">High — Deep Debugging</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-voice-lang" className="mb-1.5 block text-xs font-medium text-slate-300">
              Voice Dictation Locale
            </label>
            <select
              id="settings-voice-lang"
              value={settings.voiceLanguage}
              onChange={(e) => onUpdateSettings({ voiceLanguage: e.target.value })}
              className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="en-US">English (US)</option>
              <option value="en-GB">English (UK)</option>
              <option value="de-DE">German</option>
              <option value="fr-FR">French</option>
              <option value="es-ES">Spanish</option>
              <option value="ja-JP">Japanese</option>
            </select>
          </div>

          <div className="flex flex-col justify-center gap-3 pt-2">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-slate-200">
              <span>Automatic Vector Memory Retrieval</span>
              <input
                type="checkbox"
                checked={settings.autoMemoryRetrieval}
                onChange={(e) => onUpdateSettings({ autoMemoryRetrieval: e.target.checked })}
                className="h-4 w-4 rounded border-white/20 bg-[#0B0D11] accent-[#3B82F6]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-slate-200">
              <span>Press Enter to Send (Shift+Enter for newline)</span>
              <input
                type="checkbox"
                checked={settings.enterToSend}
                onChange={(e) => onUpdateSettings({ enterToSend: e.target.checked })}
                className="h-4 w-4 rounded border-white/20 bg-[#0B0D11] accent-[#3B82F6]"
              />
            </label>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="settings-system-prompt" className="mb-1.5 block text-xs font-medium text-slate-300">
              Base System Instructions
            </label>
            <textarea
              id="settings-system-prompt"
              rows={3}
              value={settings.systemPrompt}
              onChange={(e) => onUpdateSettings({ systemPrompt: e.target.value })}
              className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* MCP Servers */}
      <section className="rounded-xl border border-white/[0.08] bg-[#11151E] p-5">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-white">
            Model Context Protocol (MCP) Servers
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Toggle active MCP manifests exposed to the assistant context during code and
            infrastructure planning.
          </p>
        </div>

        <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {mcpServers.map((server) => (
            <div
              key={server.id}
              className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-white">{server.name}</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {server.transport} · {server.tools.join(', ')}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">{server.description}</p>
              </div>

              <button
                type="button"
                onClick={() => onToggleMcp(server.id, !server.enabled)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  server.enabled
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                    : 'border-white/[0.1] bg-white/[0.04] text-slate-400 hover:text-white'
                }`}
              >
                {server.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Infrastructure Adapter Readiness */}
      <section className="rounded-xl border border-white/[0.08] bg-[#11151E] p-5">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-white">
            Backend Adapter Architecture
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Decoupled server adapters ready for PostgreSQL, pgvector, Cloudflare R2, and external
            MCP gateways via environment variables.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Subsystem</th>
                <th className="py-2.5 pr-4 font-medium">Adapter Interface</th>
                <th className="py-2.5 pr-4 font-medium">Binding Env</th>
                <th className="py-2.5 font-medium text-right">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {integrations.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-slate-200">{item.name}</div>
                    <div className="mt-0.5 text-slate-500">{item.description}</div>
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-300">{item.adapter}</td>
                  <td className="py-3 pr-4 font-mono text-slate-400">{item.envVar}</td>
                  <td className="py-3 text-right whitespace-nowrap">
                    <span
                      className={
                        item.mode === 'Live' ? 'text-emerald-400 font-medium' : 'text-sky-400'
                      }
                    >
                      {item.mode}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

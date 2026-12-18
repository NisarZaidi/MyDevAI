import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatComposer } from './components/chat/ChatComposer.tsx';
import { MessageList } from './components/chat/MessageList.tsx';
import { WelcomeScreen } from './components/chat/WelcomeScreen.tsx';
import { TopBar } from './components/layout/TopBar.tsx';
import { Sidebar } from './components/sidebar/Sidebar.tsx';
import { MemoryView } from './components/views/MemoryView.tsx';
import { ProjectsView } from './components/views/ProjectsView.tsx';
import { SettingsView } from './components/views/SettingsView.tsx';
import { apiClient } from './lib/apiClient.ts';
import type {
  ActiveSidebarView,
  AssistantSettings,
  Attachment,
  Conversation,
  IntegrationStatus,
  MCPServerConfig,
  MemoryEntry,
  Message,
  ModelId,
  Project,
} from './types/assistant.ts';

const STORAGE_KEY = 'mydevai_workspace_v1';

interface CachedWorkspace {
  conversations: Conversation[];
  projects: Project[];
  memories: MemoryEntry[];
  settings: AssistantSettings;
}

const FALLBACK_SETTINGS: AssistantSettings = {
  defaultModel: 'gemini-4-hydrogen',
  thinkingLevel: 'medium',
  systemPrompt:
    'You are MyDevAI, a sharp senior software engineering assistant. Give accurate, maintainable code, concise architectural reasoning, and clean Markdown formatting.',
  autoMemoryRetrieval: true,
  streamResponses: true,
  enterToSend: true,
  voiceLanguage: 'en-US',
};

export default function App() {
  const [loading, setLoading] = useState(true);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [activeView, setActiveView] = useState<ActiveSidebarView>('chats');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [settings, setSettings] = useState<AssistantSettings>(FALLBACK_SETTINGS);
  const [mcpServers, setMcpServers] = useState<MCPServerConfig[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [draftProjectId, setDraftProjectId] = useState<string | null>(null);
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [composerText, setComposerText] = useState('');
  const [draftAttachments, setDraftAttachments] = useState<Attachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Load initial workspace from backend + merge with localStorage if user previously customized
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const boot = await apiClient.bootstrap();
        if (!active) return;

        const rawCache = localStorage.getItem(STORAGE_KEY);
        if (rawCache) {
          try {
            const parsed = JSON.parse(rawCache) as Partial<CachedWorkspace>;
            const convs = parsed.conversations?.length ? parsed.conversations : boot.conversations;
            setConversations(convs);
            setProjects(parsed.projects?.length ? parsed.projects : boot.projects);
            setMemories(parsed.memories?.length ? parsed.memories : boot.memories);
            setSettings(parsed.settings ?? boot.settings);
            setActiveConversationId(convs[0]?.id ?? null);
          } catch {
            setConversations(boot.conversations);
            setProjects(boot.projects);
            setMemories(boot.memories);
            setSettings(boot.settings);
            setActiveConversationId(boot.conversations[0]?.id ?? null);
          }
        } else {
          setConversations(boot.conversations);
          setProjects(boot.projects);
          setMemories(boot.memories);
          setSettings(boot.settings);
          setActiveConversationId(boot.conversations[0]?.id ?? null);
        }

        setMcpServers(boot.mcpServers);
        setIntegrations(boot.integrations);
      } catch (err) {
        console.error('Failed to bootstrap MyDevAI:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  // Persist workspace snapshot to localStorage (strip oversized base64 images to avoid quota issues)
  useEffect(() => {
    if (loading) return;
    try {
      const sanitizedConversations = conversations.map((conv) => ({
        ...conv,
        messages: conv.messages.map((msg) => ({
          ...msg,
          attachments: msg.attachments?.map((att) => ({
            ...att,
            base64Data: undefined,
            previewUrl: undefined,
          })),
        })),
      }));
      const snapshot: CachedWorkspace = {
        conversations: sanitizedConversations,
        projects,
        memories,
        settings,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }, [conversations, projects, memories, settings, loading]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId),
    [conversations, activeConversationId],
  );

  const effectiveProjectId = activeConversation
    ? activeConversation.projectId
    : draftProjectId;

  const activeProject = useMemo(
    () => projects.find((p) => p.id === effectiveProjectId),
    [projects, effectiveProjectId],
  );

  const activeMemoryCount = useMemo(
    () =>
      memories.filter(
        (m) => m.enabled && (m.projectId === null || m.projectId === effectiveProjectId),
      ).length,
    [memories, effectiveProjectId],
  );

  const handleNewChat = useCallback((projectId?: string | null) => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setActiveConversationId(null);
    setDraftProjectId(projectId ?? null);
    setComposerText('');
    setDraftAttachments([]);
    setActiveView('chats');
  }, []);

  // Global Cmd/Ctrl + N shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewChat(projectFilter);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNewChat, projectFilter]);

  const sendMessage = async (
    overridePrompt?: string,
    existingConv?: Conversation,
    historyOverride?: Message[],
  ) => {
    const promptText = (overridePrompt ?? composerText).trim();
    const attachmentsToSend = overridePrompt ? [] : draftAttachments;

    if (!promptText && attachmentsToSend.length === 0) return;
    if (isStreaming) return;

    const now = new Date().toISOString();
    let targetConv = existingConv ?? activeConversation;
    let targetId = targetConv?.id ?? `conv-${crypto.randomUUID().slice(0, 8)}`;

    const userMsg: Message = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      conversationId: targetId,
      role: 'user',
      content: promptText,
      attachments: attachmentsToSend,
      createdAt: now,
    };

    const assistantMsgId = `msg-${crypto.randomUUID().slice(0, 8)}`;
    const placeholderAssistant: Message = {
      id: assistantMsgId,
      conversationId: targetId,
      role: 'assistant',
      content: '',
      modelUsed: settings.defaultModel,
      createdAt: now,
    };

    const priorHistory = historyOverride ?? targetConv?.messages ?? [];

    if (!targetConv) {
      const newConv: Conversation = {
        id: targetId,
        title: promptText.slice(0, 48) || 'New engineering chat',
        projectId: draftProjectId,
        createdAt: now,
        updatedAt: now,
        messages: [userMsg, placeholderAssistant],
      };
      targetConv = newConv;
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(targetId);
      void apiClient.createConversation({
        id: newConv.id,
        title: newConv.title,
        projectId: newConv.projectId,
        createdAt: newConv.createdAt,
        messages: [],
      });
    } else {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? {
                ...c,
                updatedAt: now,
                messages: [...priorHistory, userMsg, placeholderAssistant],
              }
            : c,
        ),
      );
    }

    if (!overridePrompt) {
      setComposerText('');
      setDraftAttachments([]);
    }

    setIsStreaming(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await apiClient.streamChat(
        {
          conversationId: targetId,
          prompt: promptText,
          attachments: attachmentsToSend,
          model: settings.defaultModel,
          thinkingLevel: settings.thinkingLevel,
          projectId: targetConv.projectId,
          historyOverride: priorHistory,
          memoriesOverride: memories,
          projectOverride: projects.find((p) => p.id === targetConv?.projectId),
          systemPromptOverride: settings.systemPrompt,
          autoMemory: settings.autoMemoryRetrieval,
        },
        {
          signal: controller.signal,
          onChunk: (chunk) => {
            if (chunk.type === 'meta') {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, memoriesApplied: chunk.memoriesApplied }
                            : m,
                        ),
                      }
                    : c,
                ),
              );
            } else if (chunk.type === 'delta') {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetId
                    ? {
                        ...c,
                        updatedAt: new Date().toISOString(),
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, content: m.content + chunk.text }
                            : m,
                        ),
                      }
                    : c,
                ),
              );
            } else if (chunk.type === 'title') {
              setConversations((prev) =>
                prev.map((c) => (c.id === targetId ? { ...c, title: chunk.title } : c)),
              );
            } else if (chunk.type === 'error') {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, content: chunk.error, isError: true }
                            : m,
                        ),
                      }
                    : c,
                ),
              );
            }
          },
        },
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        const message =
          err instanceof Error ? err.message : 'Unable to complete AI request.';
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: message, isError: true } : m,
                  ),
                }
              : c,
          ),
        );
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  };

  const handleRegenerate = () => {
    if (!activeConversation || isStreaming) return;
    const msgs = [...activeConversation.messages];
    if (msgs.length === 0) return;

    // Remove trailing assistant message(s) and re-send the last user message
    while (msgs.length > 0 && msgs[msgs.length - 1].role === 'assistant') {
      msgs.pop();
    }
    const lastUser = msgs[msgs.length - 1];
    if (!lastUser || lastUser.role !== 'user') return;

    const historyBeforeUser = msgs.slice(0, -1);
    void sendMessage(lastUser.content, activeConversation, historyBeforeUser);
  };

  const handleTogglePin = async (id: string, pinned: boolean) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, pinned } : c)));
    await apiClient.updateConversation(id, { pinned }).catch(() => {});
  };

  const handleDeleteConversation = async (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
    await apiClient.deleteConversation(id).catch(() => {});
  };

  const handleSelectProjectForConversation = async (projectId: string | null) => {
    if (!activeConversation) {
      setDraftProjectId(projectId);
      return;
    }
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? { ...c, projectId } : c)),
    );
    await apiClient.updateConversation(activeConversation.id, { projectId }).catch(() => {});
  };

  const handleExportConversation = () => {
    if (!activeConversation) return;
    const lines = [
      `# ${activeConversation.title}`,
      activeProject ? `Project: ${activeProject.name}` : '',
      '',
      ...activeConversation.messages.map(
        (m) => `## ${m.role === 'user' ? 'User' : 'MyDevAI'}\n\n${m.content}\n`,
      ),
    ];
    const blob = new Blob([lines.filter(Boolean).join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeConversation.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleChangeModel = async (model: ModelId) => {
    setSettings((prev) => ({ ...prev, defaultModel: model }));
    await apiClient.updateSettings({ defaultModel: model }).catch(() => {});
  };

  const handleCreateProject = async (payload: Omit<Project, 'id' | 'createdAt'>) => {
    const created = await apiClient.createProject(payload);
    setProjects((prev) => [created, ...prev]);
  };

  const handleUpdateProject = async (id: string, payload: Partial<Project>) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...payload } : p)));
    await apiClient.updateProject(id, payload).catch(() => {});
  };

  const handleDeleteProject = async (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setConversations((prev) =>
      prev.map((c) => (c.projectId === id ? { ...c, projectId: null } : c)),
    );
    if (projectFilter === id) setProjectFilter(null);
    if (draftProjectId === id) setDraftProjectId(null);
    await apiClient.deleteProject(id).catch(() => {});
  };

  const handleCreateMemory = async (
    payload: Omit<MemoryEntry, 'id' | 'createdAt' | 'updatedAt'>,
  ) => {
    const created = await apiClient.createMemory(payload);
    setMemories((prev) => [created, ...prev]);
  };

  const handleUpdateMemory = async (id: string, payload: Partial<MemoryEntry>) => {
    const updatedAt = new Date().toISOString();
    setMemories((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...payload, updatedAt } : m)),
    );
    await apiClient.updateMemory(id, payload).catch(() => {});
  };

  const handleDeleteMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    await apiClient.deleteMemory(id).catch(() => {});
  };

  const handleUpdateSettings = async (partial: Partial<AssistantSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    await apiClient.updateSettings(partial).catch(() => {});
  };

  const handleToggleMcp = async (id: string, enabled: boolean) => {
    setMcpServers((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
    await apiClient.toggleMcpServer(id, enabled).catch(() => {});
  };

  const handleResetWorkspace = async () => {
    localStorage.removeItem(STORAGE_KEY);
    await apiClient.resetWorkspace();
    const boot = await apiClient.bootstrap();
    setConversations(boot.conversations);
    setProjects(boot.projects);
    setMemories(boot.memories);
    setSettings(boot.settings);
    setMcpServers(boot.mcpServers);
    setIntegrations(boot.integrations);
    setActiveConversationId(boot.conversations[0]?.id ?? null);
    setActiveView('chats');
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#0B0D11] text-[#E8ECF2]">
      <Sidebar
        isOpen={sidebarOpenMobile}
        onCloseMobile={() => setSidebarOpenMobile(false)}
        activeView={activeView}
        onSelectView={setActiveView}
        conversations={conversations}
        projects={projects}
        activeConversationId={activeConversationId}
        activeProjectFilter={projectFilter}
        onChangeProjectFilter={setProjectFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectConversation={(id) => setActiveConversationId(id)}
        onNewChat={handleNewChat}
        onTogglePin={(id, pinned) => void handleTogglePin(id, pinned)}
        onDeleteConversation={(id) => void handleDeleteConversation(id)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          onOpenMobileSidebar={() => setSidebarOpenMobile(true)}
          activeView={activeView}
          activeConversation={activeConversation}
          activeProject={activeProject}
          selectedModel={settings.defaultModel}
          onChangeModel={(model) => void handleChangeModel(model)}
          onExportConversation={handleExportConversation}
        />

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {loading ? (
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-4 px-6">
              <div className="h-7 w-64 rounded-lg bg-white/[0.06]" />
              <div className="h-4 w-96 max-w-full rounded-lg bg-white/[0.04]" />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="h-24 rounded-xl bg-white/[0.04]" />
                <div className="h-24 rounded-xl bg-white/[0.04]" />
              </div>
            </div>
          ) : activeView === 'projects' ? (
            <ProjectsView
              projects={projects}
              conversations={conversations}
              onCreateProject={handleCreateProject}
              onUpdateProject={handleUpdateProject}
              onDeleteProject={handleDeleteProject}
              onStartChatInProject={(projectId) => handleNewChat(projectId)}
              onOpenConversation={(convId) => {
                setActiveConversationId(convId);
                setActiveView('chats');
              }}
            />
          ) : activeView === 'memory' ? (
            <MemoryView
              memories={memories}
              projects={projects}
              onCreateMemory={handleCreateMemory}
              onUpdateMemory={handleUpdateMemory}
              onDeleteMemory={handleDeleteMemory}
            />
          ) : activeView === 'settings' ? (
            <SettingsView
              settings={settings}
              mcpServers={mcpServers}
              integrations={integrations}
              onUpdateSettings={handleUpdateSettings}
              onToggleMcp={handleToggleMcp}
              onResetWorkspace={handleResetWorkspace}
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex flex-1 flex-col overflow-y-auto">
                {activeConversation && activeConversation.messages.length > 0 ? (
                  <MessageList
                    messages={activeConversation.messages}
                    isStreaming={isStreaming}
                    onRegenerate={handleRegenerate}
                  />
                ) : (
                  <WelcomeScreen
                    activeProject={activeProject}
                    activeMemoryCount={activeMemoryCount}
                    onSelectPrompt={(prompt) => void sendMessage(prompt)}
                  />
                )}
              </div>

              <div className="shrink-0 bg-gradient-to-t from-[#0B0D11] via-[#0B0D11] to-transparent pt-2">
                <ChatComposer
                  value={composerText}
                  onChange={setComposerText}
                  attachments={draftAttachments}
                  onAddAttachment={(att) =>
                    setDraftAttachments((prev) => [...prev, att])
                  }
                  onRemoveAttachment={(id) =>
                    setDraftAttachments((prev) => prev.filter((a) => a.id !== id))
                  }
                  onSend={() => void sendMessage()}
                  onStop={handleStopStreaming}
                  isStreaming={isStreaming}
                  enterToSend={settings.enterToSend}
                  voiceLanguage={settings.voiceLanguage}
                  projects={projects}
                  selectedProjectId={effectiveProjectId}
                  onSelectProject={(pid) => void handleSelectProjectForConversation(pid)}
                  activeMemoryCount={activeMemoryCount}
                  autoMemoryRetrieval={settings.autoMemoryRetrieval}
                />
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

import type {
  AssistantSettings,
  Attachment,
  ChatStreamChunk,
  Conversation,
  MCPServerConfig,
  MemoryEntry,
  Message,
  ModelId,
  Project,
  ThinkingLevel,
  WorkspaceBootstrap,
} from '../types/assistant.ts';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || `Request failed (${response.status})`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const apiClient = {
  bootstrap(): Promise<WorkspaceBootstrap> {
    return requestJson('/api/bootstrap');
  },

  createConversation(payload: Partial<Conversation>): Promise<Conversation> {
    return requestJson('/api/conversations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateConversation(
    id: string,
    payload: Partial<Pick<Conversation, 'title' | 'projectId' | 'pinned'>>,
  ): Promise<Conversation> {
    return requestJson(`/api/conversations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteConversation(id: string): Promise<void> {
    return requestJson(`/api/conversations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  createProject(payload: Omit<Project, 'id' | 'createdAt'>): Promise<Project> {
    return requestJson('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProject(id: string, payload: Partial<Project>): Promise<Project> {
    return requestJson(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteProject(id: string): Promise<void> {
    return requestJson(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  createMemory(payload: Omit<MemoryEntry, 'id' | 'createdAt' | 'updatedAt'>): Promise<MemoryEntry> {
    return requestJson('/api/memories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMemory(id: string, payload: Partial<MemoryEntry>): Promise<MemoryEntry> {
    return requestJson(`/api/memories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteMemory(id: string): Promise<void> {
    return requestJson(`/api/memories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  updateSettings(payload: Partial<AssistantSettings>): Promise<AssistantSettings> {
    return requestJson('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  toggleMcpServer(id: string, enabled: boolean): Promise<MCPServerConfig> {
    return requestJson(`/api/mcp/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    });
  },

  stageAttachment(payload: Omit<Attachment, 'storageKey'>): Promise<Attachment> {
    return requestJson('/api/attachments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  resetWorkspace(): Promise<{ ok: boolean }> {
    return requestJson('/api/workspace/reset', { method: 'POST' });
  },

  async streamChat(
    params: {
      conversationId: string;
      prompt: string;
      attachments: Attachment[];
      model: ModelId;
      thinkingLevel: ThinkingLevel;
      projectId: string | null;
      historyOverride: Message[];
      memoriesOverride: MemoryEntry[];
      projectOverride?: Project;
      systemPromptOverride: string;
      autoMemory: boolean;
    },
    handlers: {
      onChunk: (chunk: ChatStreamChunk) => void;
      signal?: AbortSignal;
    },
  ): Promise<void> {
    const response = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: handlers.signal,
    });

    if (!response.ok || !response.body) {
      const errText = await response.text().catch(() => 'Stream request failed');
      throw new Error(errText);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split('\n\n');
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        const line = frame
          .split('\n')
          .find((l) => l.startsWith('data: '));
        if (!line) continue;
        try {
          const parsed = JSON.parse(line.slice(6)) as ChatStreamChunk;
          handlers.onChunk(parsed);
        } catch {
          // Ignore incomplete JSON frames
        }
      }
    }
  },
};

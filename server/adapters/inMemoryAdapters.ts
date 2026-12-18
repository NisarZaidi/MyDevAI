import crypto from 'node:crypto';
import type {
  AssistantSettings,
  Attachment,
  Conversation,
  MCPServerConfig,
  MemoryEntry,
  Message,
  Project,
} from '../../src/types/assistant.ts';
import {
  DEFAULT_SETTINGS,
  SEED_CONVERSATIONS,
  SEED_MCP_SERVERS,
  SEED_MEMORIES,
  SEED_PROJECTS,
} from '../seedData.ts';
import type {
  DatabaseAdapter,
  MCPRegistryAdapter,
  ObjectStorageAdapter,
  VectorMemoryAdapter,
} from './interfaces.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class InMemoryDatabaseAdapter implements DatabaseAdapter {
  private conversations: Conversation[] = clone(SEED_CONVERSATIONS);
  private projects: Project[] = clone(SEED_PROJECTS);
  private memories: MemoryEntry[] = clone(SEED_MEMORIES);
  private settings: AssistantSettings = clone(DEFAULT_SETTINGS);

  async listConversations(): Promise<Conversation[]> {
    return clone(this.conversations).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    const found = this.conversations.find((c) => c.id === id);
    return found ? clone(found) : undefined;
  }

  async saveConversation(conversation: Conversation): Promise<Conversation> {
    const idx = this.conversations.findIndex((c) => c.id === conversation.id);
    if (idx >= 0) {
      this.conversations[idx] = clone(conversation);
    } else {
      this.conversations.unshift(clone(conversation));
    }
    return clone(conversation);
  }

  async deleteConversation(id: string): Promise<void> {
    this.conversations = this.conversations.filter((c) => c.id !== id);
  }

  async appendMessage(conversationId: string, message: Message): Promise<Message> {
    const conv = this.conversations.find((c) => c.id === conversationId);
    if (!conv) {
      throw new Error(`Conversation ${conversationId} not found`);
    }
    conv.messages.push(clone(message));
    conv.updatedAt = message.createdAt;
    return clone(message);
  }

  async listProjects(): Promise<Project[]> {
    return clone(this.projects);
  }

  async saveProject(project: Project): Promise<Project> {
    const idx = this.projects.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      this.projects[idx] = clone(project);
    } else {
      this.projects.unshift(clone(project));
    }
    return clone(project);
  }

  async deleteProject(id: string): Promise<void> {
    this.projects = this.projects.filter((p) => p.id !== id);
    this.conversations = this.conversations.map((c) =>
      c.projectId === id ? { ...c, projectId: null } : c,
    );
  }

  async listMemories(): Promise<MemoryEntry[]> {
    return clone(this.memories).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async saveMemory(memory: MemoryEntry): Promise<MemoryEntry> {
    const idx = this.memories.findIndex((m) => m.id === memory.id);
    if (idx >= 0) {
      this.memories[idx] = clone(memory);
    } else {
      this.memories.unshift(clone(memory));
    }
    return clone(memory);
  }

  async deleteMemory(id: string): Promise<void> {
    this.memories = this.memories.filter((m) => m.id !== id);
  }

  async getSettings(): Promise<AssistantSettings> {
    return clone(this.settings);
  }

  async updateSettings(partial: Partial<AssistantSettings>): Promise<AssistantSettings> {
    this.settings = { ...this.settings, ...partial };
    return clone(this.settings);
  }

  async resetWorkspace(): Promise<void> {
    this.conversations = clone(SEED_CONVERSATIONS);
    this.projects = clone(SEED_PROJECTS);
    this.memories = clone(SEED_MEMORIES);
    this.settings = clone(DEFAULT_SETTINGS);
  }
}

export class HybridVectorMemoryAdapter implements VectorMemoryAdapter {
  async retrieveRelevant(
    query: string,
    memories: MemoryEntry[],
    projectId: string | null,
    limit = 4,
  ): Promise<MemoryEntry[]> {
    const tokens = query
      .toLowerCase()
      .split(/[^a-z0-9_]+/)
      .filter((t) => t.length > 2);

    const eligible = memories.filter(
      (m) => m.enabled && (m.projectId === null || m.projectId === projectId),
    );

    const scored = eligible.map((memory) => {
      const haystack = `${memory.title} ${memory.content} ${memory.category}`.toLowerCase();
      let score = memory.projectId && memory.projectId === projectId ? 2 : 0.5;
      for (const token of tokens) {
        if (haystack.includes(token)) {
          score += 1.5;
        }
      }
      if (memory.category === 'Constraint') {
        score += 1;
      }
      return { memory, score };
    });

    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => item.memory);
  }
}

export class LocalObjectStorageAdapter implements ObjectStorageAdapter {
  private objects = new Map<string, Attachment>();

  async putObject(attachment: Omit<Attachment, 'storageKey'>): Promise<Attachment> {
    const safeName = attachment.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = `r2-ready/${new Date().toISOString().slice(0, 10)}/${crypto
      .randomUUID()
      .slice(0, 8)}-${safeName}`;
    const stored: Attachment = { ...attachment, storageKey };
    this.objects.set(storageKey, stored);
    return stored;
  }

  async deleteObject(storageKey: string): Promise<void> {
    this.objects.delete(storageKey);
  }
}

export class InMemoryMCPRegistryAdapter implements MCPRegistryAdapter {
  private servers: MCPServerConfig[] = clone(SEED_MCP_SERVERS);

  async listServers(): Promise<MCPServerConfig[]> {
    return clone(this.servers);
  }

  async toggleServer(id: string, enabled: boolean): Promise<MCPServerConfig | undefined> {
    const target = this.servers.find((s) => s.id === id);
    if (!target) return undefined;
    target.enabled = enabled;
    return clone(target);
  }

  async buildContextSummary(): Promise<string> {
    const active = this.servers.filter((s) => s.enabled);
    if (active.length === 0) return '';
    return active
      .map((s) => `- ${s.name} (${s.transport}): tools [${s.tools.join(', ')}]`)
      .join('\n');
  }
}

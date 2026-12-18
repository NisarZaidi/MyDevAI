import type {
  AssistantSettings,
  Attachment,
  Conversation,
  MCPServerConfig,
  MemoryEntry,
  Message,
  Project,
} from '../../src/types/assistant.ts';

/**
 * Repository abstraction designed to be backed by PostgreSQL (Drizzle / Prisma)
 * without changing route handlers or frontend contracts.
 */
export interface DatabaseAdapter {
  listConversations(): Promise<Conversation[]>;
  getConversation(id: string): Promise<Conversation | undefined>;
  saveConversation(conversation: Conversation): Promise<Conversation>;
  deleteConversation(id: string): Promise<void>;
  appendMessage(conversationId: string, message: Message): Promise<Message>;

  listProjects(): Promise<Project[]>;
  saveProject(project: Project): Promise<Project>;
  deleteProject(id: string): Promise<void>;

  listMemories(): Promise<MemoryEntry[]>;
  saveMemory(memory: MemoryEntry): Promise<MemoryEntry>;
  deleteMemory(id: string): Promise<void>;

  getSettings(): Promise<AssistantSettings>;
  updateSettings(partial: Partial<AssistantSettings>): Promise<AssistantSettings>;

  resetWorkspace(): Promise<void>;
}

/**
 * Vector Memory abstraction ready for PostgreSQL pgvector + gemini-embedding-2.
 */
export interface VectorMemoryAdapter {
  retrieveRelevant(
    query: string,
    memories: MemoryEntry[],
    projectId: string | null,
    limit?: number,
  ): Promise<MemoryEntry[]>;
}

/**
 * Object Storage abstraction ready for Cloudflare R2 (S3-compatible API).
 */
export interface ObjectStorageAdapter {
  putObject(attachment: Omit<Attachment, 'storageKey'>): Promise<Attachment>;
  deleteObject(storageKey: string): Promise<void>;
}

/**
 * Model Context Protocol (MCP) registry abstraction for external tool servers.
 */
export interface MCPRegistryAdapter {
  listServers(): Promise<MCPServerConfig[]>;
  toggleServer(id: string, enabled: boolean): Promise<MCPServerConfig | undefined>;
  buildContextSummary(): Promise<string>;
}

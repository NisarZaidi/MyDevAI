export type MessageRole = 'user' | 'assistant' | 'system';

export type ThinkingLevel = 'low' | 'medium' | 'high';

export type ModelId = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'code' | 'document' | 'image';
  /** Plain text content for code/text files so it can be passed as context */
  textContent?: string;
  /** Base64 payload (without data URL prefix) for multimodal image inputs */
  base64Data?: string;
  /** Storage key returned by the ObjectStorageAdapter (R2-ready) */
  storageKey?: string;
  previewUrl?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  attachments?: Attachment[];
  modelUsed?: ModelId;
  memoriesApplied?: string[];
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
  pinned?: boolean;
  messages: Message[];
}

export interface Project {
  id: string;
  name: string;
  description: string;
  stack: string;
  systemPrompt: string;
  accentColor: string;
  createdAt: string;
}

export interface MemoryEntry {
  id: string;
  title: string;
  content: string;
  category: 'Preference' | 'Architecture' | 'Workflow' | 'Constraint';
  enabled: boolean;
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MCPServerConfig {
  id: string;
  name: string;
  transport: 'stdio' | 'sse';
  endpoint: string;
  description: string;
  tools: string[];
  enabled: boolean;
}

export interface AssistantSettings {
  defaultModel: ModelId;
  thinkingLevel: ThinkingLevel;
  systemPrompt: string;
  autoMemoryRetrieval: boolean;
  streamResponses: boolean;
  enterToSend: boolean;
  voiceLanguage: string;
}

export interface IntegrationStatus {
  id: 'ai' | 'postgres' | 'vector' | 'r2' | 'mcp';
  name: string;
  adapter: string;
  mode: 'Live' | 'Ready (In-Memory Adapter)';
  envVar: string;
  description: string;
}

export interface WorkspaceBootstrap {
  conversations: Conversation[];
  projects: Project[];
  memories: MemoryEntry[];
  settings: AssistantSettings;
  mcpServers: MCPServerConfig[];
  integrations: IntegrationStatus[];
}

export type ActiveSidebarView = 'chats' | 'projects' | 'memory' | 'settings';

export type ChatStreamChunk =
  | { type: 'meta'; memoriesApplied: string[] }
  | { type: 'delta'; text: string }
  | { type: 'title'; title: string }
  | { type: 'done'; messageId: string }
  | { type: 'error'; error: string };

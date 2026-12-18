import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  HybridVectorMemoryAdapter,
  InMemoryDatabaseAdapter,
  InMemoryMCPRegistryAdapter,
  LocalObjectStorageAdapter,
} from './server/adapters/inMemoryAdapters.ts';
import { getIntegrationStatuses } from './server/seedData.ts';
import { generateConversationTitle, streamAssistantReply } from './server/services/aiProvider.ts';
import type {
  Attachment,
  ChatStreamChunk,
  Conversation,
  MemoryEntry,
  Message,
  ModelId,
  Project,
  ThinkingLevel,
  WorkspaceBootstrap,
} from './src/types/assistant.ts';

const db = new InMemoryDatabaseAdapter();
const vectorMemory = new HybridVectorMemoryAdapter();
const objectStorage = new LocalObjectStorageAdapter();
const mcpRegistry = new InMemoryMCPRegistryAdapter();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Health & Bootstrap
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'mydevai-api' });
  });

  app.get('/api/bootstrap', async (_req, res) => {
    const [conversations, projects, memories, settings, mcpServers] = await Promise.all([
      db.listConversations(),
      db.listProjects(),
      db.listMemories(),
      db.getSettings(),
      mcpRegistry.listServers(),
    ]);
    const payload: WorkspaceBootstrap = {
      conversations,
      projects,
      memories,
      settings,
      mcpServers,
      integrations: getIntegrationStatuses(),
    };
    res.json(payload);
  });

  // Conversations CRUD
  app.get('/api/conversations', async (_req, res) => {
    res.json(await db.listConversations());
  });

  app.post('/api/conversations', async (req, res) => {
    const now = new Date().toISOString();
    const conv: Conversation = {
      id: req.body.id || `conv-${crypto.randomUUID().slice(0, 8)}`,
      title: req.body.title || 'New engineering chat',
      projectId: req.body.projectId ?? null,
      pinned: Boolean(req.body.pinned),
      createdAt: req.body.createdAt || now,
      updatedAt: now,
      messages: Array.isArray(req.body.messages) ? req.body.messages : [],
    };
    res.status(201).json(await db.saveConversation(conv));
  });

  app.patch('/api/conversations/:id', async (req, res) => {
    const existing = await db.getConversation(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    const updated: Conversation = {
      ...existing,
      ...(typeof req.body.title === 'string' ? { title: req.body.title } : {}),
      ...(req.body.projectId !== undefined ? { projectId: req.body.projectId } : {}),
      ...(typeof req.body.pinned === 'boolean' ? { pinned: req.body.pinned } : {}),
      updatedAt: new Date().toISOString(),
    };
    res.json(await db.saveConversation(updated));
  });

  app.delete('/api/conversations/:id', async (req, res) => {
    await db.deleteConversation(req.params.id);
    res.status(204).end();
  });

  // Projects CRUD
  app.get('/api/projects', async (_req, res) => {
    res.json(await db.listProjects());
  });

  app.post('/api/projects', async (req, res) => {
    const project: Project = {
      id: req.body.id || `proj-${crypto.randomUUID().slice(0, 8)}`,
      name: String(req.body.name || 'Untitled Project').trim(),
      description: String(req.body.description || '').trim(),
      stack: String(req.body.stack || 'TypeScript').trim(),
      systemPrompt: String(req.body.systemPrompt || '').trim(),
      accentColor: String(req.body.accentColor || '#3B82F6'),
      createdAt: new Date().toISOString(),
    };
    res.status(201).json(await db.saveProject(project));
  });

  app.patch('/api/projects/:id', async (req, res) => {
    const all = await db.listProjects();
    const existing = all.find((p) => p.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const updated: Project = {
      ...existing,
      ...(typeof req.body.name === 'string' ? { name: req.body.name.trim() } : {}),
      ...(typeof req.body.description === 'string'
        ? { description: req.body.description.trim() }
        : {}),
      ...(typeof req.body.stack === 'string' ? { stack: req.body.stack.trim() } : {}),
      ...(typeof req.body.systemPrompt === 'string'
        ? { systemPrompt: req.body.systemPrompt.trim() }
        : {}),
      ...(typeof req.body.accentColor === 'string' ? { accentColor: req.body.accentColor } : {}),
    };
    res.json(await db.saveProject(updated));
  });

  app.delete('/api/projects/:id', async (req, res) => {
    await db.deleteProject(req.params.id);
    res.status(204).end();
  });

  // Memories CRUD
  app.get('/api/memories', async (_req, res) => {
    res.json(await db.listMemories());
  });

  app.post('/api/memories', async (req, res) => {
    const now = new Date().toISOString();
    const memory: MemoryEntry = {
      id: req.body.id || `mem-${crypto.randomUUID().slice(0, 8)}`,
      title: String(req.body.title || 'Untitled Memory').trim(),
      content: String(req.body.content || '').trim(),
      category: req.body.category || 'Preference',
      enabled: req.body.enabled ?? true,
      projectId: req.body.projectId ?? null,
      createdAt: now,
      updatedAt: now,
    };
    res.status(201).json(await db.saveMemory(memory));
  });

  app.patch('/api/memories/:id', async (req, res) => {
    const all = await db.listMemories();
    const existing = all.find((m) => m.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Memory not found' });
      return;
    }
    const updated: MemoryEntry = {
      ...existing,
      ...(typeof req.body.title === 'string' ? { title: req.body.title.trim() } : {}),
      ...(typeof req.body.content === 'string' ? { content: req.body.content.trim() } : {}),
      ...(req.body.category ? { category: req.body.category } : {}),
      ...(typeof req.body.enabled === 'boolean' ? { enabled: req.body.enabled } : {}),
      ...(req.body.projectId !== undefined ? { projectId: req.body.projectId } : {}),
      updatedAt: new Date().toISOString(),
    };
    res.json(await db.saveMemory(updated));
  });

  app.delete('/api/memories/:id', async (req, res) => {
    await db.deleteMemory(req.params.id);
    res.status(204).end();
  });

  // Settings & MCP
  app.patch('/api/settings', async (req, res) => {
    res.json(await db.updateSettings(req.body));
  });

  app.patch('/api/mcp/:id', async (req, res) => {
    const updated = await mcpRegistry.toggleServer(req.params.id, Boolean(req.body.enabled));
    if (!updated) {
      res.status(404).json({ error: 'MCP server not found' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/workspace/reset', async (_req, res) => {
    await db.resetWorkspace();
    res.json({ ok: true });
  });

  // Attachment staging endpoint (R2-ready ObjectStorageAdapter)
  app.post('/api/attachments', async (req, res) => {
    const body = req.body as Omit<Attachment, 'storageKey'>;
    if (!body?.name || !body?.mimeType) {
      res.status(400).json({ error: 'Invalid attachment payload' });
      return;
    }
    const stored = await objectStorage.putObject(body);
    res.status(201).json(stored);
  });

  // Streaming AI Chat endpoint (SSE)
  app.post('/api/chat/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (chunk: ChatStreamChunk) => {
      res.write(`data: ${JSON.stringify(chunk)}\n\n`);
    };

    try {
      const {
        conversationId,
        prompt,
        attachments = [],
        model,
        thinkingLevel,
        projectId = null,
        historyOverride,
        memoriesOverride,
        projectOverride,
        systemPromptOverride,
        autoMemory = true,
      } = req.body as {
        conversationId: string;
        prompt: string;
        attachments?: Attachment[];
        model?: ModelId;
        thinkingLevel?: ThinkingLevel;
        projectId?: string | null;
        historyOverride?: Message[];
        memoriesOverride?: MemoryEntry[];
        projectOverride?: Project;
        systemPromptOverride?: string;
        autoMemory?: boolean;
      };

      if (!prompt?.trim() && attachments.length === 0) {
        sendEvent({ type: 'error', error: 'Message content or attachment is required.' });
        res.end();
        return;
      }

      const [settings, projects, storedMemories, mcpSummary, existingConv] = await Promise.all([
        db.getSettings(),
        db.listProjects(),
        db.listMemories(),
        mcpRegistry.buildContextSummary(),
        conversationId ? db.getConversation(conversationId) : Promise.resolve(undefined),
      ]);

      const activeProject =
        projectOverride ?? projects.find((p) => p.id === (existingConv?.projectId ?? projectId));
      const allMemories = memoriesOverride ?? storedMemories;
      const relevantMemories = autoMemory
        ? await vectorMemory.retrieveRelevant(
            prompt || attachments.map((a) => a.name).join(' '),
            allMemories,
            activeProject?.id ?? projectId,
            4,
          )
        : [];

      const memoriesApplied = relevantMemories.map((m) => m.title);
      sendEvent({ type: 'meta', memoriesApplied });

      // Process attachments via storage adapter if not already keyed
      const storedAttachments = await Promise.all(
        attachments.map((att) =>
          att.storageKey ? Promise.resolve(att) : objectStorage.putObject(att),
        ),
      );

      // Ensure conversation exists in server repository
      let conv = existingConv;
      const now = new Date().toISOString();
      if (!conv && conversationId) {
        conv = await db.saveConversation({
          id: conversationId,
          title: 'New engineering chat',
          projectId: activeProject?.id ?? projectId ?? null,
          createdAt: now,
          updatedAt: now,
          messages: historyOverride ? [...historyOverride] : [],
        });
      }

      const history = historyOverride ?? conv?.messages ?? [];
      const isFirstMessage = history.length === 0;

      const userMsg: Message = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        conversationId,
        role: 'user',
        content: prompt,
        attachments: storedAttachments,
        createdAt: now,
      };
      if (conv) {
        await db.appendMessage(conv.id, userMsg);
      }

      const selectedModel = model ?? settings.defaultModel;
      const selectedThinking = thinkingLevel ?? settings.thinkingLevel;

      const assistantText = await streamAssistantReply({
        model: selectedModel,
        thinkingLevel: selectedThinking,
        baseSystemPrompt: systemPromptOverride ?? settings.systemPrompt,
        project: activeProject,
        memories: relevantMemories,
        mcpSummary,
        history,
        userMessage: prompt,
        attachments: storedAttachments,
        onDelta: (text) => {
          sendEvent({ type: 'delta', text });
        },
      });

      const assistantMsgId = `msg-${crypto.randomUUID().slice(0, 8)}`;
      if (conv) {
        await db.appendMessage(conv.id, {
          id: assistantMsgId,
          conversationId: conv.id,
          role: 'assistant',
          content: assistantText,
          modelUsed: selectedModel,
          memoriesApplied,
          createdAt: new Date().toISOString(),
        });
      }

      if (isFirstMessage && prompt.trim()) {
        const title = await generateConversationTitle(prompt);
        if (conv) {
          await db.saveConversation({ ...conv, title, updatedAt: new Date().toISOString() });
        }
        sendEvent({ type: 'title', title });
      }

      sendEvent({ type: 'done', messageId: assistantMsgId });
      res.end();
    } catch (err) {
      const rawMessage =
        err instanceof Error ? err.message : 'Unexpected error while contacting Gemini API.';
      let friendly = rawMessage;
      if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
        friendly =
          'API key rejected or missing. Please verify GEMINI_API_KEY in the Settings > Secrets panel.';
      } else if (rawMessage.includes('RESOURCE_EXHAUSTED')) {
        friendly =
          'Quota limit reached (429). Try switching to Gemini 3.5 Flash Lite or check your billing quota in Settings > Secrets.';
      }
      sendEvent({ type: 'error', error: friendly });
      res.end();
    }
  });

  // Mount Vite dev middleware or static dist
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production bundle not found. Run npm run build.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MyDevAI server listening on http://0.0.0.0:${port}`);
  });
}

startServer();

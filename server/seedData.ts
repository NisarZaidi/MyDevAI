import type {
  AssistantSettings,
  Conversation,
  IntegrationStatus,
  MCPServerConfig,
  MemoryEntry,
  Project,
} from '../src/types/assistant.ts';

const now = Date.now();
const hour = 3600 * 1000;
const day = 24 * hour;

export const SEED_PROJECTS: Project[] = [
  {
    id: 'proj-core-api',
    name: 'Core Platform API',
    description: 'TypeScript backend services, Postgres connection pooling, and rate-limiting middleware.',
    stack: 'TypeScript · Node.js · PostgreSQL · Drizzle',
    systemPrompt:
      'Focus on type-safe TypeScript, clean separation of repository and service layers, parameterized SQL queries, and deterministic error handling.',
    accentColor: '#3B82F6',
    createdAt: new Date(now - 12 * day).toISOString(),
  },
  {
    id: 'proj-vector-rag',
    name: 'Vector Memory & RAG',
    description: 'Semantic retrieval pipeline using pgvector HNSW indexes and hybrid reranking.',
    stack: 'pgvector · Embeddings · Hybrid Search',
    systemPrompt:
      'Optimize for low-latency cosine similarity queries, chunk boundary preservation, and clear citation metadata.',
    accentColor: '#10B981',
    createdAt: new Date(now - 8 * day).toISOString(),
  },
  {
    id: 'proj-r2-edge',
    name: 'Cloudflare R2 Edge',
    description: 'Presigned upload workers, object lifecycle policies, and edge asset caching.',
    stack: 'Cloudflare Workers · R2 · S3 SDK',
    systemPrompt:
      'Prioritize zero-egress R2 patterns, strict MIME validation, and short-lived presigned URLs.',
    accentColor: '#F59E0B',
    createdAt: new Date(now - 4 * day).toISOString(),
  },
];

export const SEED_MEMORIES: MemoryEntry[] = [
  {
    id: 'mem-ts-strict',
    title: 'Strict TypeScript & Zod Validation',
    content:
      'Always prefer strict TypeScript interfaces, explicit return types on exported service functions, and runtime schema validation at API boundaries.',
    category: 'Constraint',
    enabled: true,
    projectId: null,
    createdAt: new Date(now - 10 * day).toISOString(),
    updatedAt: new Date(now - 2 * day).toISOString(),
  },
  {
    id: 'mem-postgres-pool',
    title: 'PostgreSQL Pool & Parameterized Queries',
    content:
      'Production database targets PostgreSQL 16 with pgvector. Never concatenate user input into SQL; use parameterized queries or Drizzle query builders.',
    category: 'Architecture',
    enabled: true,
    projectId: 'proj-core-api',
    createdAt: new Date(now - 7 * day).toISOString(),
    updatedAt: new Date(now - 1 * day).toISOString(),
  },
  {
    id: 'mem-concise-code',
    title: 'Production-Ready Code Style',
    content:
      'Return complete, copy-pasteable TypeScript modules without placeholder TODOs. Explain architectural trade-offs concisely before or after code blocks.',
    category: 'Preference',
    enabled: true,
    projectId: null,
    createdAt: new Date(now - 5 * day).toISOString(),
    updatedAt: new Date(now - 1 * day).toISOString(),
  },
  {
    id: 'mem-r2-presign',
    title: 'Cloudflare R2 Attachment Strategy',
    content:
      'Store binary attachments in Cloudflare R2 using deterministic tenant-prefixed keys and store only metadata + storageKey in Postgres.',
    category: 'Workflow',
    enabled: true,
    projectId: 'proj-r2-edge',
    createdAt: new Date(now - 3 * day).toISOString(),
    updatedAt: new Date(now - 12 * hour).toISOString(),
  },
];

export const SEED_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-pgvector-hybrid',
    title: 'Hybrid pgvector + full-text memory retrieval',
    projectId: 'proj-vector-rag',
    pinned: true,
    createdAt: new Date(now - 3 * hour).toISOString(),
    updatedAt: new Date(now - 2 * hour).toISOString(),
    messages: [
      {
        id: 'msg-1',
        conversationId: 'conv-pgvector-hybrid',
        role: 'user',
        content:
          'Design a PostgreSQL query that combines `pgvector` cosine distance with `tsvector` keyword ranking using Reciprocal Rank Fusion (RRF) for our developer memory store.',
        createdAt: new Date(now - 3 * hour).toISOString(),
      },
      {
        id: 'msg-2',
        conversationId: 'conv-pgvector-hybrid',
        role: 'assistant',
        modelUsed: 'gemini-4-hydrogen',
        memoriesApplied: ['Strict TypeScript & Zod Validation', 'Production-Ready Code Style'],
        createdAt: new Date(now - 2.9 * hour).toISOString(),
        content: `Using **Reciprocal Rank Fusion (RRF)** lets you combine dense semantic similarity from \`pgvector\` with exact symbol/identifier matches from PostgreSQL full-text search without calibrating incompatible score scales.

### Why RRF works well for developer memory
- **Exact identifiers** (table names, error codes, env vars) are captured by \`tsvector\` + GIN indexing.
- **Conceptual intent** ("how do we handle auth retries?") is captured by \`embedding <=> $1\` HNSW search.
- RRF score \`1 / (k + rank)\` (typically \`k = 60\`) cleanly rewards items ranking high in either or both lists.

\`\`\`sql
WITH semantic_search AS (
  SELECT
    id,
    title,
    content,
    ROW_NUMBER() OVER (ORDER BY embedding <=> $1::vector) AS rank_ix
  FROM memories
  WHERE enabled = TRUE
    AND ($2::text IS NULL OR project_id = $2 OR project_id IS NULL)
  ORDER BY embedding <=> $1::vector
  LIMIT 25
),
keyword_search AS (
  SELECT
    id,
    title,
    content,
    ROW_NUMBER() OVER (
      ORDER BY ts_rank_cd(
        to_tsvector('english', title || ' ' || content),
        websearch_to_tsquery('english', $3)
      ) DESC
    ) AS rank_ix
  FROM memories
  WHERE enabled = TRUE
    AND to_tsvector('english', title || ' ' || content) @@ websearch_to_tsquery('english', $3)
    AND ($2::text IS NULL OR project_id = $2 OR project_id IS NULL)
  LIMIT 25
)
SELECT
  COALESCE(s.id, k.id) AS id,
  COALESCE(s.title, k.title) AS title,
  COALESCE(s.content, k.content) AS content,
  COALESCE(1.0 / (60 + s.rank_ix), 0.0) +
  COALESCE(1.0 / (60 + k.rank_ix), 0.0) AS rrf_score
FROM semantic_search s
FULL OUTER JOIN keyword_search k ON s.id = k.id
ORDER BY rrf_score DESC
LIMIT 8;
\`\`\`

| Index | Column | Purpose |
| :--- | :--- | :--- |
| \`HNSW (vector_cosine_ops)\` | \`embedding\` | Sub-10ms approximate cosine nearest neighbors |
| \`GIN\` | \`to_tsvector('english', ...)\` | Exact technical token & phrase matching |

> **Tip:** Keep \`LIMIT 25\` inside both CTEs so the \`FULL OUTER JOIN\` only evaluates top candidates rather than scanning the full table.`,
      },
    ],
  },
  {
    id: 'conv-r2-presign',
    title: 'Cloudflare R2 presigned upload handler',
    projectId: 'proj-r2-edge',
    createdAt: new Date(now - 26 * hour).toISOString(),
    updatedAt: new Date(now - 25 * hour).toISOString(),
    messages: [
      {
        id: 'msg-3',
        conversationId: 'conv-r2-presign',
        role: 'user',
        content:
          'Write a clean TypeScript service interface and Cloudflare R2 implementation for uploading chat attachments with MIME validation and deterministic object keys.',
        createdAt: new Date(now - 26 * hour).toISOString(),
      },
      {
        id: 'msg-4',
        conversationId: 'conv-r2-presign',
        role: 'assistant',
        modelUsed: 'gemini-4-hydrogen',
        memoriesApplied: ['Cloudflare R2 Attachment Strategy', 'Strict TypeScript & Zod Validation'],
        createdAt: new Date(now - 25.9 * hour).toISOString(),
        content: `Here is a clean \`ObjectStorageAdapter\` implementation tailored for Cloudflare R2's S3-compatible endpoint, keeping storage keys isolated per conversation and enforcing an explicit MIME allowlist before issuing signed URLs.

\`\`\`typescript
import { z } from 'zod';

const UploadRequestSchema = z.object({
  conversationId: z.string().min(1),
  fileName: z.string().min(1).max(180),
  mimeType: z.enum([
    'text/plain',
    'text/markdown',
    'application/json',
    'image/png',
    'image/jpeg',
    'image/webp',
  ]),
  sizeBytes: z.number().int().positive().max(15 * 1024 * 1024),
});

export type UploadRequest = z.infer<typeof UploadRequestSchema>;

export function buildR2ObjectKey(conversationId: string, fileName: string): string {
  const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const timestamp = new Date().toISOString().slice(0, 10);
  const nonce = crypto.randomUUID().slice(0, 8);
  return \`attachments/\${conversationId}/\${timestamp}/\${nonce}-\${sanitized}\`;
}
\`\`\`

### Integration checklist
1. Bind \`CLOUDFLARE_R2_ACCOUNT_ID\`, \`CLOUDFLARE_R2_ACCESS_KEY_ID\`, and \`CLOUDFLARE_R2_SECRET_ACCESS_KEY\` exclusively on the server.
2. Persist only \`storageKey\`, \`mimeType\`, and \`sizeBytes\` in the \`messages.attachments\` JSONB column.
3. Configure an R2 CORS rule allowing \`PUT\` solely from your application origin.`,
      },
    ],
  },
  {
    id: 'conv-rate-limiter',
    title: 'Sliding window rate limiter for API routes',
    projectId: 'proj-core-api',
    createdAt: new Date(now - 3 * day).toISOString(),
    updatedAt: new Date(now - 3 * day).toISOString(),
    messages: [
      {
        id: 'msg-5',
        conversationId: 'conv-rate-limiter',
        role: 'user',
        content:
          'Show a minimal, dependency-free TypeScript sliding window rate limiter middleware for Express routes that can later be backed by Redis or Postgres.',
        createdAt: new Date(now - 3 * day).toISOString(),
      },
      {
        id: 'msg-6',
        conversationId: 'conv-rate-limiter',
        role: 'assistant',
        modelUsed: 'gemini-4-hydrogen',
        memoriesApplied: ['Strict TypeScript & Zod Validation'],
        createdAt: new Date(now - 3 * day + 60000).toISOString(),
        content: `Here is an interface-first Express middleware using a sliding-window counter. Swapping to Redis later only requires replacing \`RateLimitStore\`.

\`\`\`typescript
import type { NextFunction, Request, Response } from 'express';

export interface RateLimitStore {
  increment(key: string, windowMs: number): Promise<{ count: number; resetAt: number }>;
}

export class MemoryRateLimitStore implements RateLimitStore {
  private buckets = new Map<string, { timestamps: number[] }>();

  async increment(key: string, windowMs: number) {
    const now = Date.now();
    const cutoff = now - windowMs;
    const entry = this.buckets.get(key) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
    entry.timestamps.push(now);
    this.buckets.set(key, entry);

    const oldest = entry.timestamps[0] ?? now;
    return { count: entry.timestamps.length, resetAt: oldest + windowMs };
  }
}

export function createRateLimiter(store: RateLimitStore, maxRequests = 60, windowMs = 60_000) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const clientKey = req.ip || 'unknown';
    const { count, resetAt } = await store.increment(clientKey, windowMs);

    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - count)));

    if (count > maxRequests) {
      res.status(429).json({
        error: 'Too many requests',
        retryAfterMs: Math.max(0, resetAt - Date.now()),
      });
      return;
    }

    next();
  };
}
\`\`\`

This keeps route handlers decoupled from storage mechanics while exposing standard \`X-RateLimit-*\` headers.`,
      },
    ],
  },
];

export const SEED_MCP_SERVERS: MCPServerConfig[] = [
  {
    id: 'mcp-postgres',
    name: 'PostgreSQL Schema Inspector',
    transport: 'stdio',
    endpoint: 'npx @modelcontextprotocol/server-postgres',
    description: 'Read-only schema introspection and EXPLAIN ANALYZE query planning.',
    tools: ['list_tables', 'describe_table', 'explain_query'],
    enabled: true,
  },
  {
    id: 'mcp-filesystem',
    name: 'Workspace Filesystem',
    transport: 'stdio',
    endpoint: 'npx @modelcontextprotocol/server-filesystem',
    description: 'Scoped read access to repository files and configuration manifests.',
    tools: ['read_file', 'search_files', 'list_directory'],
    enabled: true,
  },
  {
    id: 'mcp-github',
    name: 'GitHub Repository Context',
    transport: 'sse',
    endpoint: 'https://mcp.example.internal/github',
    description: 'Pull request diffs, issue lookup, and commit history inspection.',
    tools: ['get_pull_request', 'list_commits', 'search_code'],
    enabled: false,
  },
  {
    id: 'mcp-cloudflare',
    name: 'Cloudflare R2 & Workers',
    transport: 'sse',
    endpoint: 'https://mcp.example.internal/cloudflare',
    description: 'Inspect R2 bucket policies, Worker routes, and KV namespaces.',
    tools: ['list_buckets', 'get_worker_routes', 'tail_logs'],
    enabled: false,
  },
];

export const DEFAULT_SETTINGS: AssistantSettings = {
  defaultModel: 'gemini-4-hydrogen',
  thinkingLevel: 'medium',
  systemPrompt:
    'You are MyDevAI, a sharp senior software engineering assistant. Give accurate, maintainable code, concise architectural reasoning, and clean Markdown formatting with language-tagged fenced code blocks.',
  autoMemoryRetrieval: true,
  streamResponses: true,
  enterToSend: true,
  voiceLanguage: 'en-US',
};

export function getIntegrationStatuses(): IntegrationStatus[] {
  return [
    {
      id: 'ai',
      name: 'Gemini Interactions Engine',
      adapter: 'GeminiInteractionsProvider (@google/genai)',
      mode: process.env.GEMINI_API_KEY ? 'Live' : 'Ready (In-Memory Adapter)',
      envVar: 'GEMINI_API_KEY',
      description: 'Server-side streaming via ai.interactions.create with multimodal attachment support.',
    },
    {
      id: 'postgres',
      name: 'PostgreSQL Persistence',
      adapter: 'DatabaseAdapter (InMemory → Postgres/Drizzle)',
      mode: process.env.DATABASE_URL ? 'Live' : 'Ready (In-Memory Adapter)',
      envVar: 'DATABASE_URL',
      description: 'Repository interface decoupled from routes; migration SQL included in server/adapters.',
    },
    {
      id: 'vector',
      name: 'Vector Memory Store',
      adapter: 'VectorMemoryAdapter (Hybrid Lexical → pgvector)',
      mode: process.env.VECTOR_INDEX_NAMESPACE ? 'Live' : 'Ready (In-Memory Adapter)',
      envVar: 'VECTOR_INDEX_NAMESPACE',
      description: 'Ranks project-scoped and global memories before injecting context into prompts.',
    },
    {
      id: 'r2',
      name: 'Cloudflare R2 Object Storage',
      adapter: 'ObjectStorageAdapter (Local → S3/R2)',
      mode: process.env.CLOUDFLARE_R2_BUCKET ? 'Live' : 'Ready (In-Memory Adapter)',
      envVar: 'CLOUDFLARE_R2_BUCKET',
      description: 'Generates deterministic attachment storage keys and isolates binary payloads.',
    },
    {
      id: 'mcp',
      name: 'Model Context Protocol (MCP)',
      adapter: 'MCPRegistryAdapter (Stdio / SSE Ready)',
      mode: process.env.MCP_GATEWAY_URL ? 'Live' : 'Ready (In-Memory Adapter)',
      envVar: 'MCP_GATEWAY_URL',
      description: 'Registers external tool manifests and injects active tool capabilities into context.',
    },
  ];
}

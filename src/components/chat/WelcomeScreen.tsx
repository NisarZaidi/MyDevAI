import { ArrowUpRight } from 'lucide-react';
import type { Project } from '../../types/assistant.ts';

interface WelcomeScreenProps {
  activeProject?: Project;
  activeMemoryCount: number;
  onSelectPrompt: (prompt: string) => void;
}

const STARTER_PROMPTS = [
  {
    title: 'PostgreSQL + pgvector Schema',
    subtitle: 'Design a hybrid semantic + full-text memory table with HNSW indexing.',
    prompt:
      'Design a production PostgreSQL schema with pgvector HNSW indexes and a TypeScript repository class for storing and querying developer chat memories.',
  },
  {
    title: 'Typed API Route Handler',
    subtitle: 'Build a Next.js / Express TypeScript endpoint with Zod validation.',
    prompt:
      'Write a clean TypeScript API route handler with Zod request validation, structured error responses, and clean service layer separation.',
  },
  {
    title: 'Cloudflare R2 Upload Pipeline',
    subtitle: 'Generate presigned attachment upload keys with MIME allowlisting.',
    prompt:
      'Implement a Cloudflare R2 attachment upload service in TypeScript with deterministic object keys, MIME validation, and a clean ObjectStorageAdapter interface.',
  },
  {
    title: 'MCP Server Tool Manifest',
    subtitle: 'Define read-only database inspection tools for an MCP server.',
    prompt:
      'Draft an MCP (Model Context Protocol) server tool manifest in TypeScript exposing safe read-only PostgreSQL schema inspection and EXPLAIN tools.',
  },
];

export function WelcomeScreen({
  activeProject,
  activeMemoryCount,
  onSelectPrompt,
}: WelcomeScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <div className="mb-8">
        <div className="mb-3 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
          <span>{activeProject ? activeProject.name : 'Global Engineering Workspace'}</span>
          <span aria-hidden="true">·</span>
          <span>{activeMemoryCount} active memories</span>
        </div>

        <h1 className="font-display text-3xl font-semibold tracking-tight text-white [text-wrap:balance] sm:text-4xl">
          What are we engineering today?
        </h1>
        <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-400">
          {activeProject
            ? `${activeProject.description} Stack context: ${activeProject.stack}.`
            : 'Ask architectural questions, debug TypeScript and SQL, or attach source files and screenshots for focused analysis.'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {STARTER_PROMPTS.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onSelectPrompt(item.prompt)}
            className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#11151E] p-4 text-left transition-colors hover:border-white/[0.16] hover:bg-[#151A25] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-display text-sm font-semibold text-slate-100 group-hover:text-white">
                {item.title}
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-400" />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.subtitle}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

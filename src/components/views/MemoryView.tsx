import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MemoryEntry, Project } from '../../types/assistant.ts';

interface MemoryViewProps {
  memories: MemoryEntry[];
  projects: Project[];
  onCreateMemory: (
    payload: Omit<MemoryEntry, 'id' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onUpdateMemory: (id: string, payload: Partial<MemoryEntry>) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
}

const CATEGORIES: MemoryEntry['category'][] = [
  'Preference',
  'Architecture',
  'Workflow',
  'Constraint',
];

export function MemoryView({
  memories,
  projects,
  onCreateMemory,
  onUpdateMemory,
  onDeleteMemory,
}: MemoryViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | MemoryEntry['category']>('All');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryEntry['category']>('Preference');
  const [projectId, setProjectId] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.id, p.name);
    return map;
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memories.filter((m) => {
      if (categoryFilter !== 'All' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [memories, categoryFilter, search]);

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory('Preference');
    setProjectId('');
    setIsFormOpen(true);
  };

  const openEdit = (memory: MemoryEntry) => {
    setEditingId(memory.id);
    setTitle(memory.title);
    setContent(memory.content);
    setCategory(memory.category);
    setProjectId(memory.projectId ?? '');
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || saving) return;
    setSaving(true);
    try {
      if (editingId) {
        await onUpdateMemory(editingId, {
          title: title.trim(),
          content: content.trim(),
          category,
          projectId: projectId || null,
        });
      } else {
        await onCreateMemory({
          title: title.trim(),
          content: content.trim(),
          category,
          enabled: true,
          projectId: projectId || null,
        });
      }
      setIsFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Developer Memory
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Persistent engineering conventions, constraints, and stack facts automatically
            retrieved by the Vector Memory Adapter and injected into relevant conversations.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2563EB] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <Plus className="h-4 w-4" />
          Add Memory
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#12161F] p-1 border border-white/[0.07]">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-[#1D2432] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter memories..."
            className="w-full rounded-lg border border-white/[0.08] bg-[#12161F] py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-500/60 focus:outline-none"
          />
        </div>
      </div>

      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="mt-5 rounded-xl border border-white/[0.1] bg-[#12161F] p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              {editingId ? 'Edit Memory Entry' : 'New Memory Entry'}
            </h2>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Prefer Drizzle ORM with strict Zod schemas"
                className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MemoryEntry['category'])}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Scope</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="">Global (All Workspaces)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Memory Content
              </label>
              <textarea
                required
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Describe the rule, architecture decision, or preference..."
                className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="rounded-lg border border-white/[0.1] px-3.5 py-1.5 text-sm text-slate-300 hover:bg-white/[0.06]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#3B82F6] px-4 py-1.5 text-sm font-medium text-white hover:bg-[#2563EB] disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingId ? 'Save Memory' : 'Store Memory'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Memory List */}
      <div className="mt-5 divide-y divide-white/[0.07] rounded-xl border border-white/[0.08] bg-[#11151E]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No matching memories found.
          </div>
        ) : (
          filtered.map((mem) => {
            const scopeName = mem.projectId
              ? projectMap.get(mem.projectId) ?? 'Project'
              : 'Global';
            return (
              <div
                key={mem.id}
                className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between ${
                  mem.enabled ? '' : 'opacity-55'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">{mem.title}</h3>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{mem.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{scopeName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Updated {new Date(mem.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{mem.content}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateMemory(mem.id, { enabled: !mem.enabled })}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      mem.enabled
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                        : 'border-white/[0.1] bg-white/[0.04] text-slate-400 hover:text-white'
                    }`}
                  >
                    {mem.enabled ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(mem)}
                    aria-label={`Edit ${mem.title}`}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMemory(mem.id)}
                    aria-label={`Delete ${mem.title}`}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

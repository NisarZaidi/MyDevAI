import { FolderPlus, MessageSquarePlus, Pencil, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { Conversation, Project } from '../../types/assistant.ts';

interface ProjectsViewProps {
  projects: Project[];
  conversations: Conversation[];
  onCreateProject: (payload: Omit<Project, 'id' | 'createdAt'>) => Promise<void>;
  onUpdateProject: (id: string, payload: Partial<Project>) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onStartChatInProject: (projectId: string) => void;
  onOpenConversation: (conversationId: string) => void;
}

const ACCENT_CHOICES = ['#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];

export function ProjectsView({
  projects,
  conversations,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onStartChatInProject,
  onOpenConversation,
}: ProjectsViewProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [stack, setStack] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [accentColor, setAccentColor] = useState(ACCENT_CHOICES[0]);
  const [saving, setSaving] = useState(false);

  const openCreateForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setStack('TypeScript · Next.js · PostgreSQL');
    setSystemPrompt('');
    setAccentColor(ACCENT_CHOICES[0]);
    setIsFormOpen(true);
  };

  const openEditForm = (project: Project) => {
    setEditingId(project.id);
    setName(project.name);
    setDescription(project.description);
    setStack(project.stack);
    setSystemPrompt(project.systemPrompt);
    setAccentColor(project.accentColor);
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      if (editingId) {
        await onUpdateProject(editingId, {
          name: name.trim(),
          description: description.trim(),
          stack: stack.trim(),
          systemPrompt: systemPrompt.trim(),
          accentColor,
        });
      } else {
        await onCreateProject({
          name: name.trim(),
          description: description.trim(),
          stack: stack.trim(),
          systemPrompt: systemPrompt.trim(),
          accentColor,
        });
      }
      setIsFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Project Workspaces
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Group conversations by codebase or service, and attach tailored stack context and
            system instructions to every chat inside a project.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2563EB] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <FolderPlus className="h-4 w-4" />
          New Project
        </button>
      </div>

      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-xl border border-white/[0.1] bg-[#12161F] p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              {editingId ? 'Edit Project Workspace' : 'Create Project Workspace'}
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
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Project Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Auth Microservice"
                className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Primary Stack
              </label>
              <input
                type="text"
                value={stack}
                onChange={(e) => setStack(e.target.value)}
                placeholder="Next.js · PostgreSQL · Cloudflare R2"
                className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary of what this workspace covers"
                className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Project System Instructions
              </label>
              <textarea
                rows={3}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Custom instructions injected into every conversation in this project..."
                className="w-full rounded-lg border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Workspace Marker</span>
                <div className="flex items-center gap-1.5">
                  {ACCENT_CHOICES.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setAccentColor(color)}
                      aria-label={`Select color ${color}`}
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        accentColor === color
                          ? 'scale-110 border-white'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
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
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Project'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {projects.length === 0 ? (
        <div className="mt-10 rounded-xl border border-white/[0.08] bg-[#12161F] p-10 text-center">
          <p className="text-sm text-slate-300">No project workspaces created yet.</p>
          <p className="mt-1 text-xs text-slate-500">
            Create a workspace to organize chats and attach project-specific instructions.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const projectChats = conversations.filter((c) => c.projectId === project.id);
            return (
              <section
                key={project.id}
                className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#11151E] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ backgroundColor: project.accentColor }}
                        />
                        <h2 className="truncate font-display text-base font-semibold text-white">
                          {project.name}
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {project.stack || 'General engineering'} ·{' '}
                        <span className="tabular-nums">
                          {projectChats.length}{' '}
                          {projectChats.length === 1 ? 'conversation' : 'conversations'}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(project)}
                        aria-label={`Edit ${project.name}`}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project.id)}
                        aria-label={`Delete ${project.name}`}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {project.description && (
                    <p className="mt-3 text-sm leading-relaxed text-slate-300">
                      {project.description}
                    </p>
                  )}

                  {project.systemPrompt && (
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                      Instructions: {project.systemPrompt}
                    </p>
                  )}

                  {projectChats.length > 0 && (
                    <div className="mt-4 border-t border-white/[0.06] pt-3">
                      <div className="mb-1.5 text-[11px] font-medium text-slate-500">
                        Recent Threads
                      </div>
                      <ul className="space-y-1">
                        {projectChats.slice(0, 3).map((chat) => (
                          <li key={chat.id}>
                            <button
                              type="button"
                              onClick={() => onOpenConversation(chat.id)}
                              className="w-full truncate rounded-md px-2 py-1 text-left text-xs text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white"
                            >
                              {chat.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-end border-t border-white/[0.06] pt-3.5">
                  <button
                    type="button"
                    onClick={() => onStartChatInProject(project.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#171C26] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1E2532] hover:text-white whitespace-nowrap"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5 text-sky-400" />
                    New Chat in Project
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

import {
  Brain,
  FolderKanban,
  MessageSquare,
  PanelLeftClose,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import type { ActiveSidebarView, Conversation, Project } from '../../types/assistant.ts';

interface SidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  activeView: ActiveSidebarView;
  onSelectView: (view: ActiveSidebarView) => void;
  conversations: Conversation[];
  projects: Project[];
  activeConversationId: string | null;
  activeProjectFilter: string | null;
  onChangeProjectFilter: (projectId: string | null) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectConversation: (id: string) => void;
  onNewChat: (projectId?: string | null) => void;
  onTogglePin: (id: string, pinned: boolean) => void;
  onDeleteConversation: (id: string) => void;
}

function getTimeGroup(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const hours = diffMs / (1000 * 3600);
  if (hours < 24) return 'Today';
  if (hours < 48) return 'Yesterday';
  if (hours < 24 * 7) return 'Previous 7 Days';
  return 'Older';
}

export function Sidebar({
  isOpen,
  onCloseMobile,
  activeView,
  onSelectView,
  conversations,
  projects,
  activeConversationId,
  activeProjectFilter,
  onChangeProjectFilter,
  searchQuery,
  onSearchChange,
  onSelectConversation,
  onNewChat,
  onTogglePin,
  onDeleteConversation,
}: SidebarProps) {
  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (activeProjectFilter && conv.projectId !== activeProjectFilter) {
        return false;
      }
      if (!q) return true;
      const projName = conv.projectId ? projectMap.get(conv.projectId)?.name ?? '' : '';
      const inTitle = conv.title.toLowerCase().includes(q);
      const inProject = projName.toLowerCase().includes(q);
      const inMessages = conv.messages.some((m) => m.content.toLowerCase().includes(q));
      return inTitle || inProject || inMessages;
    });
  }, [conversations, activeProjectFilter, searchQuery, projectMap]);

  const groupedConversations = useMemo(() => {
    const groups: Record<string, Conversation[]> = {
      Pinned: [],
      Today: [],
      Yesterday: [],
      'Previous 7 Days': [],
      Older: [],
    };
    for (const conv of filteredConversations) {
      if (conv.pinned) {
        groups.Pinned.push(conv);
      } else {
        const label = getTimeGroup(conv.updatedAt);
        groups[label].push(conv);
      }
    }
    return Object.entries(groups).filter(([, items]) => items.length > 0);
  }, [filteredConversations]);

  const navItems: Array<{
    id: ActiveSidebarView;
    label: string;
    icon: typeof MessageSquare;
  }> = [
    { id: 'chats', label: 'Chats', icon: MessageSquare },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
    { id: 'memory', label: 'Memory', icon: Brain },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const sidebarContent = (
    <aside className="flex h-full w-[272px] flex-col border-r border-white/[0.08] bg-[#0F1218] text-slate-200">
      {/* Brand + Collapse */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.07] px-4">
        <button
          type="button"
          onClick={() => {
            onSelectView('chats');
            onNewChat(activeProjectFilter);
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-md"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#171C26]">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 text-sky-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M8 9l3 3-3 3" />
              <path d="M13 15h3" />
              <rect x="3" y="4" width="18" height="16" rx="3" />
            </svg>
          </span>
          <span className="font-display text-[15px] font-semibold tracking-tight text-white whitespace-nowrap">
            MyDevAI
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white lg:hidden"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* New Chat & Search */}
      <div className="space-y-2.5 p-3">
        <button
          type="button"
          onClick={() => {
            onSelectView('chats');
            onNewChat(activeProjectFilter);
            onCloseMobile();
          }}
          className="flex w-full items-center justify-between rounded-lg border border-white/[0.1] bg-[#161B24] px-3 py-2 text-sm font-medium text-white transition-colors hover:border-white/[0.18] hover:bg-[#1C222E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
        >
          <span className="flex items-center gap-2 whitespace-nowrap">
            <Plus className="h-4 w-4 text-sky-400" />
            New Chat
          </span>
          <kbd className="font-mono text-[11px] text-slate-500">⌘N</kbd>
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (activeView !== 'chats') onSelectView('chats');
            }}
            placeholder="Search chats..."
            aria-label="Search chats"
            className="w-full rounded-lg border border-white/[0.08] bg-[#0B0D11] py-1.5 pr-8 pl-8 text-[13px] text-slate-200 placeholder:text-slate-500 transition-colors focus:border-sky-500/60 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-500 hover:text-slate-300"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Section Nav */}
      <nav aria-label="Workspace navigation" className="grid grid-cols-4 gap-1 px-3 pb-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                if (item.id !== 'chats') onCloseMobile();
              }}
              className={`flex flex-col items-center gap-1 rounded-lg py-2 text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                active
                  ? 'bg-[#171C26] text-white border border-white/[0.08]'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200 border border-transparent'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-sky-400' : ''}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Project Filter Selector */}
      <div className="border-t border-b border-white/[0.06] px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="sidebar-project-filter" className="text-[11px] font-medium text-slate-500">
            Project Scope
          </label>
          <select
            id="sidebar-project-filter"
            value={activeProjectFilter ?? ''}
            onChange={(e) => onChangeProjectFilter(e.target.value || null)}
            className="max-w-[156px] truncate rounded-md border border-white/[0.08] bg-[#0B0D11] px-2 py-1 text-xs text-slate-300 focus:border-sky-500/60 focus:outline-none"
          >
            <option value="">All Workspaces</option>
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Chat History List */}
      <div className="flex-1 overflow-y-auto px-2 py-2.5">
        {groupedConversations.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-slate-500">
              {searchQuery ? 'No matching conversations found.' : 'No conversations yet.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedConversations.map(([groupName, items]) => (
              <div key={groupName}>
                <div className="mb-1 px-2.5 text-[11px] font-medium text-slate-500">
                  {groupName}
                </div>
                <ul className="space-y-0.5">
                  {items.map((conv) => {
                    const isSelected =
                      activeView === 'chats' && conv.id === activeConversationId;
                    const project = conv.projectId ? projectMap.get(conv.projectId) : undefined;
                    return (
                      <li key={conv.id} className="group relative">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onSelectView('chats');
                            onCloseMobile();
                          }}
                          className={`flex w-full flex-col rounded-lg px-2.5 py-2 pr-14 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                            isSelected
                              ? 'bg-[#171C26] text-white'
                              : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                          }`}
                        >
                          <span className="truncate text-[13px] font-medium leading-snug">
                            {conv.title}
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-slate-500 tabular-nums">
                            {project ? (
                              <>
                                <span className="truncate text-slate-400">{project.name}</span>
                                <span aria-hidden="true">·</span>
                              </>
                            ) : null}
                            <span>{conv.messages.length} msgs</span>
                          </span>
                        </button>

                        <div
                          className={`absolute top-2 right-1.5 flex items-center gap-0.5 transition-opacity ${
                            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTogglePin(conv.id, !conv.pinned);
                            }}
                            title={conv.pinned ? 'Unpin chat' : 'Pin chat'}
                            aria-label={conv.pinned ? 'Unpin chat' : 'Pin chat'}
                            className={`rounded p-1 transition-colors hover:bg-white/10 ${
                              conv.pinned ? 'text-sky-400' : 'text-slate-500 hover:text-slate-200'
                            }`}
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteConversation(conv.id);
                            }}
                            title="Delete chat"
                            aria-label="Delete chat"
                            className="rounded p-1 text-slate-500 transition-colors hover:bg-red-500/15 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Profile */}
      <div className="shrink-0 border-t border-white/[0.07] px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-slate-200">Developer Workspace</div>
            <div className="truncate text-[11px] text-slate-500 tabular-nums">
              {projects.length} projects · {conversations.length} threads
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectView('settings');
              onCloseMobile();
            }}
            aria-label="Open settings"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#151922] text-slate-400 transition-colors hover:text-white"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden h-full shrink-0 lg:block">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}

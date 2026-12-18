import { Download, Menu } from 'lucide-react';
import type {
  ActiveSidebarView,
  Conversation,
  ModelId,
  Project,
} from '../../types/assistant.ts';

interface TopBarProps {
  onOpenMobileSidebar: () => void;
  activeView: ActiveSidebarView;
  activeConversation?: Conversation;
  activeProject?: Project;
  selectedModel: ModelId;
  onChangeModel: (model: ModelId) => void;
  onExportConversation: () => void;
}

export function TopBar({
  onOpenMobileSidebar,
  activeView,
  activeConversation,
  activeProject,
  selectedModel,
  onChangeModel,
  onExportConversation,
}: TopBarProps) {
  const sectionLabel =
    activeView === 'projects'
      ? 'Projects'
      : activeView === 'memory'
        ? 'Memory'
        : activeView === 'settings'
          ? 'Settings'
          : activeConversation?.title || 'New Conversation';

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0B0D11]/95 px-4 backdrop-blur-xs sm:px-6">
      {/* Zone 1: Mobile Menu + Breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open sidebar"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#131720] text-slate-300 transition-colors hover:text-white lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden font-display font-medium text-slate-400 sm:inline whitespace-nowrap">
            MyDevAI
          </span>
          {activeView === 'chats' && activeProject && (
            <>
              <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="hidden max-w-[140px] truncate text-slate-400 md:inline">
                {activeProject.name}
              </span>
            </>
          )}
          <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
            /
          </span>
          <span className="truncate font-medium text-white">{sectionLabel}</span>
        </div>
      </div>

      {/* Zone 2/3: Model Switcher & Export */}
      <div className="flex shrink-0 items-center gap-2.5">
        <select
          value={selectedModel}
          onChange={(e) => onChangeModel(e.target.value as ModelId)}
          aria-label="Select AI Model"
          className="h-9 rounded-lg border border-white/[0.1] bg-[#131720] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/[0.2] focus:border-sky-500 focus:outline-none"
        >
          <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
          <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite</option>
        </select>

        {activeView === 'chats' &&
          activeConversation &&
          activeConversation.messages.length > 0 && (
            <button
              type="button"
              onClick={onExportConversation}
              title="Export conversation as Markdown"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#131720] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/[0.2] hover:text-white whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}
      </div>
    </header>
  );
}

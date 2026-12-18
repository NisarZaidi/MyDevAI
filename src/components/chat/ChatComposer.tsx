import { ArrowUp, FileCode2, Image as ImageIcon, Mic, MicOff, Paperclip, Square, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiClient } from '../../lib/apiClient.ts';
import type { Attachment, Project } from '../../types/assistant.ts';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  attachments: Attachment[];
  onAddAttachment: (attachment: Attachment) => void;
  onRemoveAttachment: (id: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  enterToSend: boolean;
  voiceLanguage: string;
  projects: Project[];
  selectedProjectId: string | null;
  onSelectProject: (projectId: string | null) => void;
  activeMemoryCount: number;
  autoMemoryRetrieval: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatComposer({
  value,
  onChange,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  onSend,
  onStop,
  isStreaming,
  enterToSend,
  voiceLanguage,
  projects,
  selectedProjectId,
  onSelectProject,
  activeMemoryCount,
  autoMemoryRetrieval,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseTextBeforeVoiceRef = useRef('');

  const [isRecording, setIsRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(fileList).slice(0, 5)) {
        const isImage = file.type.startsWith('image/');
        const id = `att-${crypto.randomUUID().slice(0, 8)}`;

        if (isImage) {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Failed to read image file'));
            reader.readAsDataURL(file);
          });
          const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          const staged = await apiClient.stageAttachment({
            id,
            name: file.name,
            mimeType: file.type || 'image/png',
            sizeBytes: file.size,
            kind: 'image',
            base64Data,
            previewUrl: dataUrl,
          });
          onAddAttachment(staged);
        } else {
          const textContent = await file.text();
          const isCode = /\.(ts|tsx|js|jsx|py|sql|json|css|html|sh|yml|yaml|rs|go)$/i.test(
            file.name,
          );
          const staged = await apiClient.stageAttachment({
            id,
            name: file.name,
            mimeType: file.type || 'text/plain',
            sizeBytes: file.size,
            kind: isCode ? 'code' : 'document',
            textContent,
          });
          onAddAttachment(staged);
        }
      }
    } catch (err) {
      setVoiceNotice(
        err instanceof Error ? err.message : 'Unable to process selected attachment.',
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleVoiceInput = () => {
    setVoiceNotice(null);

    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      setVoiceNotice(
        'Voice dictation uses the Web Speech API, which is unavailable in this browser. Try Chromium-based desktop or type your prompt directly.',
      );
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = voiceLanguage || 'en-US';
      baseTextBeforeVoiceRef.current = value ? `${value.trimEnd()} ` : '';

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0].transcript;
        }
        onChange(`${baseTextBeforeVoiceRef.current}${transcript}`);
      };

      recognition.onerror = (event) => {
        setIsRecording(false);
        if (event.error === 'not-allowed') {
          setVoiceNotice('Microphone permission was denied. Allow microphone access to dictate.');
        } else if (event.error !== 'aborted') {
          setVoiceNotice(`Voice input stopped (${event.error}).`);
        }
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsRecording(true);
    } catch {
      setIsRecording(false);
      setVoiceNotice('Could not start voice dictation in this browser session.');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && enterToSend && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && (value.trim() || attachments.length > 0)) {
        onSend();
      }
    }
  };

  const canSend = !isStreaming && (value.trim().length > 0 || attachments.length > 0);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-5 pt-2 sm:px-6">
      {voiceNotice && (
        <div className="mb-2.5 flex items-center justify-between gap-3 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
          <span>{voiceNotice}</span>
          <button
            type="button"
            onClick={() => setVoiceNotice(null)}
            aria-label="Dismiss notice"
            className="rounded p-0.5 text-amber-300 hover:bg-amber-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void processFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border transition-colors ${
          isDragging
            ? 'border-sky-400 bg-[#151B26]'
            : 'border-white/[0.1] bg-[#131720] focus-within:border-white/[0.22]'
        }`}
      >
        {/* Attachment Preview Strip */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 border-b border-white/[0.07] px-3.5 py-2.5">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-slate-200"
              >
                {att.kind === 'image' && att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 rounded object-cover"
                  />
                ) : att.kind === 'image' ? (
                  <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
                ) : (
                  <FileCode2 className="h-3.5 w-3.5 text-sky-400" />
                )}
                <span className="max-w-[160px] truncate font-medium">{att.name}</span>
                <span className="tabular-nums text-slate-500">{formatBytes(att.sizeBytes)}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={`Remove ${att.name}`}
                  className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Textarea */}
        <div className="px-4 pt-3.5 pb-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask MyDevAI to architect, debug, or write code..."
            aria-label="Message MyDevAI"
            className="max-h-[200px] w-full resize-none bg-transparent text-[15px] leading-relaxed text-white placeholder:text-slate-500 focus:outline-none"
          />
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3 pt-1">
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".ts,.tsx,.js,.jsx,.py,.sql,.json,.md,.txt,.css,.html,.yml,.yaml,.sh,image/png,image/jpeg,image/webp"
              onChange={(e) => void processFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="Attach code, markdown, JSON, or image"
              aria-label="Attach file"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <Paperclip className="h-4 w-4" />
              <span className="hidden sm:inline">{uploading ? 'Staging...' : 'Attach'}</span>
            </button>

            <button
              type="button"
              onClick={toggleVoiceInput}
              title={isRecording ? 'Stop voice dictation' : 'Start voice dictation'}
              aria-label={isRecording ? 'Stop voice dictation' : 'Voice input'}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                isRecording
                  ? 'border border-red-500/40 bg-red-500/15 text-red-300 hover:bg-red-500/25'
                  : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              {isRecording ? (
                <>
                  <MicOff className="h-4 w-4" />
                  <span>Stop Dictation</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  <span className="hidden sm:inline">Voice</span>
                </>
              )}
            </button>

            <div className="hidden h-4 w-px bg-white/[0.08] sm:block" aria-hidden="true" />

            <select
              value={selectedProjectId ?? ''}
              onChange={(e) => onSelectProject(e.target.value || null)}
              aria-label="Assign conversation project"
              className="max-w-[148px] truncate rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-xs text-slate-400 transition-colors hover:border-white/[0.08] hover:bg-white/[0.04] hover:text-slate-200 focus:border-sky-500/50 focus:outline-none"
            >
              <option value="" className="bg-[#131720] text-slate-200">
                No Project
              </option>
              {projects.map((proj) => (
                <option key={proj.id} value={proj.id} className="bg-[#131720] text-slate-200">
                  {proj.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-[11px] text-slate-500 tabular-nums md:inline">
              {autoMemoryRetrieval
                ? `${activeMemoryCount} active memories`
                : 'Memory paused'}
            </span>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#1C222E] px-3 text-xs font-medium text-white transition-colors hover:bg-[#252D3D] whitespace-nowrap shrink-0"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                aria-label="Send message"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#3B82F6] text-white transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:bg-white/[0.08] disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-2 text-center text-[11px] text-slate-500">
        Shift+Enter for new line · Drop code or image files onto the composer to attach
      </p>
    </div>
  );
}

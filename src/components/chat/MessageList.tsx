import { Check, Copy, FileCode2, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Message } from '../../types/assistant.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

interface MessageListProps {
  messages: Message[];
  isStreaming: boolean;
  onRegenerate: () => void;
}

function CopyMessageButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span className="text-emerald-300">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

export function MessageList({ messages, isStreaming, onRegenerate }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [messages, isStreaming]);

  const lastAssistantIdx = [...messages]
    .reverse()
    .findIndex((m) => m.role === 'assistant');
  const lastAssistantId =
    lastAssistantIdx >= 0 ? messages[messages.length - 1 - lastAssistantIdx].id : null;

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-6 sm:px-6">
      {messages.map((msg) => {
        if (msg.role === 'user') {
          return (
            <div key={msg.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl border border-white/[0.08] bg-[#161B24] px-4 py-3 text-[15px] leading-relaxed text-slate-100 sm:max-w-[78%]">
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-2">
                    {msg.attachments.map((att) =>
                      att.kind === 'image' && att.previewUrl ? (
                        <img
                          key={att.id}
                          src={att.previewUrl}
                          alt={att.name}
                          referrerPolicy="no-referrer"
                          className="max-h-44 rounded-lg border border-white/10 object-contain"
                        />
                      ) : (
                        <div
                          key={att.id}
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#0F1218] px-2.5 py-1 text-xs text-slate-300"
                        >
                          <FileCode2 className="h-3.5 w-3.5 text-sky-400" />
                          <span>{att.name}</span>
                        </div>
                      ),
                    )}
                  </div>
                )}

                <div className="whitespace-pre-wrap break-words">{msg.content}</div>
              </div>
            </div>
          );
        }

        const isLastAssistant = msg.id === lastAssistantId;
        const showStreamingCursor = isStreaming && isLastAssistant && !msg.content;

        return (
          <article key={msg.id} className="group">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-display font-semibold text-slate-200">MyDevAI</span>
              {msg.modelUsed && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {msg.modelUsed === 'gemini-4-hydrogen'
                      ? 'Gemini 4 Hydrogen'
                      : 'Gemini 3.5 Flash Lite'}
                  </span>
                </>
              )}
              {msg.memoriesApplied && msg.memoriesApplied.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-slate-400">
                    {msg.memoriesApplied.length}{' '}
                    {msg.memoriesApplied.length === 1 ? 'memory' : 'memories'} applied
                  </span>
                </>
              )}
            </div>

            {msg.isError ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {msg.content}
              </div>
            ) : showStreamingCursor ? (
              <div className="py-2 text-sm text-slate-400">Generating response...</div>
            ) : (
              <MarkdownRenderer content={msg.content} />
            )}

            {(!isStreaming || !isLastAssistant) && msg.content && (
              <div className="mt-2.5 flex items-center gap-1">
                <CopyMessageButton text={msg.content} />
                {isLastAssistant && (
                  <button
                    type="button"
                    onClick={onRegenerate}
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Regenerate</span>
                  </button>
                )}
              </div>
            )}
          </article>
        );
      })}
      <div ref={bottomRef} className="h-2" />
    </div>
  );
}

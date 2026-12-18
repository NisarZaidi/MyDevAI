import { GoogleGenAI } from '@google/genai';
import type {
  Attachment,
  MemoryEntry,
  Message,
  ModelId,
  Project,
  ThinkingLevel,
} from '../../src/types/assistant.ts';

export interface StreamChatParams {
  model: ModelId;
  thinkingLevel: ThinkingLevel;
  baseSystemPrompt: string;
  project?: Project;
  memories: MemoryEntry[];
  mcpSummary: string;
  history: Message[];
  userMessage: string;
  attachments?: Attachment[];
  onDelta: (text: string) => void;
}

const VALID_MODELS: ReadonlySet<ModelId> = new Set([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in the Settings > Secrets panel.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildSystemInstruction(params: StreamChatParams): string {
  const sections: string[] = [params.baseSystemPrompt.trim()];

  if (params.project) {
    sections.push(
      `Active Project Workspace: ${params.project.name}\nTech Stack: ${params.project.stack}\nProject Instructions: ${params.project.systemPrompt}`,
    );
  }

  if (params.memories.length > 0) {
    const memoryLines = params.memories
      .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
      .join('\n');
    sections.push(`Relevant Developer Memories:\n${memoryLines}`);
  }

  if (params.mcpSummary) {
    sections.push(
      `Enabled MCP Tool Capabilities (reference these capabilities when advising on architecture or workflows):\n${params.mcpSummary}`,
    );
  }

  const priorTurns = params.history.slice(-12);
  if (priorTurns.length > 0) {
    const formattedHistory = priorTurns
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n\n---\n\n');
    sections.push(`Conversation History:\n${formattedHistory}`);
  }

  return sections.join('\n\n');
}

function buildUserInput(userMessage: string, attachments: Attachment[] = []) {
  const contentBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [];

  const textAttachments = attachments.filter((a) => a.kind !== 'image' && a.textContent);
  let combinedPrompt = userMessage.trim();

  if (textAttachments.length > 0) {
    const fileContext = textAttachments
      .map(
        (file) =>
          `\n\n[Attached File: ${file.name} (${file.mimeType})]\n\`\`\`\n${file.textContent?.slice(0, 24000)}\n\`\`\``,
      )
      .join('');
    combinedPrompt = `${combinedPrompt || 'Analyze the attached file(s).'}${fileContext}`;
  }

  for (const img of attachments) {
    if (img.kind === 'image' && img.base64Data) {
      contentBlocks.push({
        type: 'image',
        mime_type: img.mimeType || 'image/png',
        data: img.base64Data,
      });
    }
  }

  if (contentBlocks.length > 0) {
    contentBlocks.push({
      type: 'text',
      text: combinedPrompt || 'Describe and analyze this image.',
    });
    return contentBlocks;
  }

  return combinedPrompt;
}

export async function streamAssistantReply(params: StreamChatParams): Promise<string> {
  const ai = getClient();
  const model: ModelId = VALID_MODELS.has(params.model) ? params.model : 'gemini-4-hydrogen';
  const systemInstruction = buildSystemInstruction(params);
  const input = buildUserInput(params.userMessage, params.attachments);

  const generationConfig =
    model === 'gemini-4-hydrogen'
      ? { thinking_level: params.thinkingLevel }
      : { thinking_level: 'minimal' as const };

  const stream = await ai.interactions.create({
    model,
    input,
    system_instruction: systemInstruction,
    generation_config: generationConfig,
    stream: true,
    store: false,
  });

  let fullText = '';
  for await (const event of stream) {
    if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
      fullText += event.delta.text;
      params.onDelta(event.delta.text);
    }
  }

  return fullText;
}

export async function generateConversationTitle(firstPrompt: string): Promise<string> {
  try {
    const ai = getClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: `Generate a concise 3 to 6 word title (no quotes, no trailing punctuation) summarizing this software engineering prompt:\n\n${firstPrompt.slice(0, 400)}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    const raw = interaction.output_text?.trim().replace(/^["']|["']$/g, '');
    return raw ? raw.slice(0, 64) : firstPrompt.slice(0, 48);
  } catch {
    return firstPrompt.slice(0, 48) || 'New engineering chat';
  }
}

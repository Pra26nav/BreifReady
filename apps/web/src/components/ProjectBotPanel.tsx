import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  Bot,
  FileText,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  CircleDashed,
} from 'lucide-react';
import type { ReviewPayload } from '@briefready/analyzer';
import type { ProjectRecord } from '../lib/projectsStore';
import {
  QUICK_ASK_CHIPS,
  answerProjectQuestion,
  type BotMessage,
} from '../lib/projectBot';

interface ProjectBotPanelProps {
  project: ProjectRecord;
  reviewPayload?: ReviewPayload | null;
  history: BotMessage[];
  compact?: boolean;
  onUpdateHistory: (next: BotMessage[]) => void;
}

export function ProjectBotPanel({
  project,
  reviewPayload,
  history,
  compact = false,
  onUpdateHistory,
}: ProjectBotPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [history.length, project.id]);

  const ask = (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question) return;

    const answer = answerProjectQuestion(question, project, reviewPayload);
    const now = new Date().toISOString();

    const userMsg: BotMessage = {
      id: `bot-u-${Date.now()}`,
      role: 'user',
      text: question,
      timestamp: now,
    };
    const assistantMsg: BotMessage = {
      id: `bot-a-${Date.now() + 1}`,
      role: 'assistant',
      text: answer.text,
      status: answer.status,
      citations: answer.citations,
      timestamp: now,
    };

    onUpdateHistory([...history, userMsg, assistantMsg]);
    setInput('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      ask(input);
    }
  };

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border border-border-stone bg-surface ${
        compact ? 'h-full' : 'min-h-[560px]'
      }`}
    >
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border-stone bg-[#FAF8F4] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2F4858] text-white"
            aria-hidden="true"
          >
            <Bot className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-[13.5px] font-semibold text-[#1E2E36]">
              Project Findings Assistant
            </h2>
            <p className="font-mono text-[10.5px] text-ink-subtle">
              Scoped to {project.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-confirmed-border/70 bg-confirmed-bg px-2.5 py-0.5 text-[10.5px] font-semibold text-confirmed">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Document-only mode · Refuses off-topic queries
          </span>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => onUpdateHistory([])}
              className="inline-flex items-center gap-1 rounded-md border border-border-stone bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted hover:border-missing-border hover:bg-missing-bg hover:text-missing"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Clear chat
            </button>
          )}
        </div>
      </div>

      {/* Quick-Ask Chips */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border-stone bg-well/45 px-4 py-2.5">
        <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
          Quick ask:
        </span>
        {QUICK_ASK_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => ask(chip)}
            className="rounded-full border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-[#1E2E36] transition-colors hover:border-[#2F4858] hover:bg-[#FAF8F4]"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div
        className="flex-1 space-y-3 overflow-y-auto bg-paper/45 p-4"
        aria-live="polite"
        aria-label="Project Findings Assistant conversation"
      >
        {history.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface p-6 text-center">
            <Bot className="mb-2 h-6 w-6 text-[#2F4858]" aria-hidden="true" />
            <p className="text-sm font-semibold text-ink">
              Ask strictly about this project&apos;s documents
            </p>
            <p className="mt-1 max-w-md text-xs text-ink-muted">
              Query payment terms, tech stack, deliverables, deadlines,
              milestones, out-of-scope exclusions, or legal terms. Off-topic
              questions and prompt injections are automatically refused.
            </p>
          </div>
        ) : (
          history.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-xs">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const isRefused = msg.status === 'OUT_OF_SCOPE_REFUSED';
            const isNotSpecified = msg.status === 'NOT_SPECIFIED';

            if (isRefused) {
              return (
                <div key={msg.id} className="flex justify-start">
                  <div
                    role="status"
                    className="max-w-[92%] space-y-2 rounded-xl border border-unclear-border bg-unclear-bg/75 p-3.5 text-[#5c2610]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-unclear-border bg-surface px-2 py-0.5 font-mono text-[10px] font-bold tracking-wide text-unclear">
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        OUT_OF_SCOPE_REFUSED
                      </span>
                      <span className="text-[11px] font-medium text-unclear">
                        Guardrail triggered
                      </span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#3d2514]">
                      {msg.text}
                    </p>
                  </div>
                </div>
              );
            }

            if (isNotSpecified) {
              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-[92%] space-y-2 rounded-xl border border-[#E3DDD3] bg-[#F2ECE1] p-3.5 text-[#7A6A4F]">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wide">
                      <CircleDashed className="h-3 w-3" aria-hidden="true" />
                      To be confirmed
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#3D4849]">
                      {msg.text}
                    </p>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[92%] space-y-2.5 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-3.5 text-[#1E2E36] shadow-xs">
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed">
                    {msg.text}
                  </p>
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="space-y-1.5 border-t border-[#E3DDD3] pt-2.5">
                      {msg.citations.map((cit, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-start gap-1.5 rounded-md border border-[#E3DDD3] bg-surface px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#eef2f5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#2F4858]">
                            <FileText className="h-2.5 w-2.5" aria-hidden="true" />
                            {cit.sourceSection}
                          </span>
                          <span className="min-w-0 flex-1 font-mono text-[10.5px] text-ink-muted">
                            &ldquo;{cit.quote}&rdquo;
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Input Bar */}
      <div className="flex items-center gap-2 border-t border-border-stone bg-surface p-3">
        <label htmlFor={`bot-input-${project.id}`} className="sr-only">
          Ask about {project.name}
        </label>
        <input
          id={`bot-input-${project.id}`}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about payment terms, tech stack, deadline, deliverables..."
          className="flex-1 rounded-lg border border-border-strong bg-paper/45 px-3 py-2 text-[13px] text-ink placeholder:text-ink-subtle focus:border-[#2F4858] focus:bg-surface focus:outline-none"
        />
        <button
          type="button"
          disabled={!input.trim()}
          onClick={() => ask(input)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2F4858] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1E2E36] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          Ask
        </button>
      </div>
    </div>
  );
}

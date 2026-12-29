import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  AudioLines,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { ReviewPayload } from '@briefready/analyzer';
import {
  answerProjectQuestion,
  type BotCitation,
  type BotResponseStatus,
} from '../lib/projectBot';
import type { ProjectRecord } from '../lib/projectsStore';

interface VoiceBriefAssistantProps {
  sidebarCollapsed: boolean;
  project: ProjectRecord;
  reviewPayload?: ReviewPayload | null;
  controlledOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  leadingDockControl?: ReactNode;
}

interface VoiceEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  status?: BotResponseStatus;
  citations?: BotCitation[];
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function hasSpeechSynthesis(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

const VOICE_QUICK_CHIPS = [
  'Payment terms',
  'Tech stack',
  'Missing items',
  'Deadlines & milestones',
] as const;

export function VoiceBriefAssistant({
  sidebarCollapsed,
  project,
  reviewPayload,
  controlledOpen,
  onOpenChange,
  leadingDockControl,
}: VoiceBriefAssistantProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(open) : next;
    if (controlledOpen === undefined) {
      setInternalOpen(resolved);
    }
    onOpenChange?.(resolved);
  };
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [inputText, setInputText] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [entries, setEntries] = useState<VoiceEntry[]>([]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const recognitionSupported = getSpeechRecognitionCtor() !== null;
  const synthesisSupported = hasSpeechSynthesis();

  const offsetClass = sidebarCollapsed
    ? 'left-4 lg:left-[84px]'
    : 'left-4 lg:left-[260px]';

  // Reset error & scroll when entries grow
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries, transcript, open]);

  // Clear active recognition/speech on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore teardown errors
      }
      if (hasSpeechSynthesis()) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Close drawer with Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const stopSpeaking = () => {
    if (hasSpeechSynthesis()) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const speakText = (text: string) => {
    if (!hasSpeechSynthesis()) return;
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    setListening(false);
  };

  const askDocument = (question: string, speakReply: boolean) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    setSpeechError(null);

    const userEntry: VoiceEntry = {
      id: `v-u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      role: 'user',
      text: trimmed,
    };

    const answer = answerProjectQuestion(trimmed, project, reviewPayload);
    const botEntry: VoiceEntry = {
      id: `v-a-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      role: 'assistant',
      text: answer.text,
      status: answer.status,
      citations: answer.citations,
    };

    setEntries((prev) => [...prev, userEntry, botEntry]);
    setTranscript('');
    setInputText('');

    if (speakReply && synthesisSupported) {
      speakText(answer.text);
    }
  };

  const toggleListen = () => {
    if (listening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechError(
        'Voice recognition is not supported in this browser — use the text input below.',
      );
      return;
    }

    stopSpeaking();
    setSpeechError(null);
    setTranscript('');

    let finalText = '';
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript ?? '';
        if (res?.isFinal) {
          finalText += piece;
        } else {
          interim += piece;
        }
      }
      setTranscript((finalText + interim).trim());
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setSpeechError(
          `Voice capture paused (${event.error}). You can type your question below.`,
        );
      }
    };
    recognition.onend = () => {
      setListening(false);
      if (finalText.trim()) {
        askDocument(finalText.trim(), true);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListening(false);
      setSpeechError(
        'Unable to start microphone capture. Check browser permissions or type below.',
      );
    }
  };

  const handleClear = () => {
    stopListening();
    stopSpeaking();
    setTranscript('');
    setInputText('');
    setSpeechError(null);
    setEntries([]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    askDocument(inputText, synthesisSupported);
  };

  const isActiveAudio = listening || speaking;
  const statusDotColor = listening
    ? 'bg-[#B45309]'
    : speaking
      ? 'bg-[#1E4D36]'
      : 'bg-[#1E4D36]/80';

  return (
    <div className="no-print">
      {/* Compact Floating Drawer Above Bottom-Left Pill */}
      {open && (
        <section
          role="dialog"
          aria-label="Voice Brief Assistant"
          data-testid="voice-brief-drawer"
          className={`fixed bottom-[70px] z-40 flex w-[364px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-[#DFD9CE] bg-[#FAF8F4] shadow-[0_18px_42px_rgba(30,46,54,0.16)] transition-[left] duration-200 ease-in-out ${offsetClass}`}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2 border-b border-[#DFD9CE] bg-[#F6F3EC] px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  {isActiveAudio && (
                    <span
                      className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-70 motion-reduce:hidden ${
                        listening ? 'bg-[#B45309]' : 'bg-[#1E4D36]'
                      }`}
                    />
                  )}
                  <span
                    className={`relative inline-flex h-2.5 w-2.5 rounded-full ${statusDotColor}`}
                  />
                </span>
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#1E2E36]">
                  Voice Brief
                </h2>
                <span className="rounded-full border border-[#DFD9CE] bg-white px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#2F4858]">
                  Document-only
                </span>
              </div>
              <p className="mt-1 truncate text-[11px] text-[#5A6566]">
                Active: <span className="font-medium text-[#2F4858]">{project.name}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Voice Brief drawer"
              className="rounded-lg p-1 text-[#5A6566] hover:bg-[#E7E2D8] hover:text-[#1E2E36]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Primary Controls: Listen, Stop Speaking, Clear */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#E7E2D8] bg-white px-3.5 py-2.5">
            <button
              type="button"
              onClick={toggleListen}
              data-testid="voice-listen-btn"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                listening
                  ? 'border-[#B45309] bg-[#FEF3E6] text-[#B45309]'
                  : 'border-[#1E4D36] bg-[#1E4D36] text-white hover:bg-[#163A28]'
              }`}
            >
              {listening ? (
                <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {listening ? 'Stop Listening' : 'Listen'}
            </button>

            <button
              type="button"
              onClick={stopSpeaking}
              disabled={!speaking}
              data-testid="voice-stop-speaking-btn"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD9CE] bg-[#FAF8F4] px-2.5 py-1.5 text-[11px] font-semibold text-[#2F4858] transition-colors hover:border-[#2F4858] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              Stop Speaking
            </button>

            <button
              type="button"
              onClick={handleClear}
              data-testid="voice-clear-btn"
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#DFD9CE] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#5A6566] transition-colors hover:border-[#2F4858] hover:text-[#1E2E36]"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Clear
            </button>
          </div>

          {/* Browser support fallback banner */}
          {(!recognitionSupported || !synthesisSupported) && (
            <div className="border-b border-[#E7C296] bg-[#FEF3E6] px-3.5 py-2 text-[11px] text-[#7A3519]">
              {!recognitionSupported && !synthesisSupported
                ? 'Web Speech API unavailable here — type below to query the active project document.'
                : !recognitionSupported
                  ? 'Voice input unavailable in this browser — use text input below (spoken readback ready).'
                  : 'Spoken readback unavailable — voice/text answers will display as transcript.'}
            </div>
          )}

          {/* Transcript / Messages Area */}
          <div
            ref={scrollRef}
            className="max-h-[260px] min-h-[160px] space-y-2.5 overflow-y-auto px-3.5 py-3"
          >
            {entries.length === 0 && !transcript && (
              <div className="space-y-2.5 py-2">
                <p className="text-[11.5px] leading-relaxed text-[#5A6566]">
                  Ask aloud or type a question about{' '}
                  <strong className="font-semibold text-[#2F4858]">
                    payment, tech stack, deliverables, deadlines, milestones, or
                    missing items
                  </strong>
                  . Off-topic queries are refused.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {VOICE_QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => askDocument(chip, synthesisSupported)}
                      className="rounded-full border border-[#DFD9CE] bg-white px-2.5 py-1 text-[10.5px] font-medium text-[#2F4858] transition-colors hover:border-[#1E4D36] hover:bg-[#EBF2EE] hover:text-[#1E4D36]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {entries.map((entry) => {
              if (entry.role === 'user') {
                return (
                  <div key={entry.id} className="flex justify-end">
                    <div className="max-w-[88%] rounded-xl rounded-br-sm bg-[#1E4D36] px-3 py-2 text-[11.5px] leading-snug text-white">
                      {entry.text}
                    </div>
                  </div>
                );
              }

              const isRefused = entry.status === 'OUT_OF_SCOPE_REFUSED';
              const isTbc = entry.status === 'NOT_SPECIFIED';
              return (
                <div key={entry.id} className="flex justify-start">
                  <div
                    data-testid={
                      isRefused ? 'voice-refusal-card' : 'voice-answer-card'
                    }
                    className={`max-w-[94%] rounded-xl rounded-bl-sm border px-3 py-2.5 text-[11.5px] leading-relaxed ${
                      isRefused
                        ? 'border-[#E7C296] bg-[#FEF3E6] text-[#7A3519]'
                        : isTbc
                          ? 'border-[#DFD9CE] bg-[#F2ECE1] text-[#5C4E37]'
                          : 'border-[#DFD9CE] bg-white text-[#1E2E36]'
                    }`}
                  >
                    {isRefused && (
                      <div className="mb-1 inline-flex items-center gap-1 rounded bg-[#B45309]/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wide text-[#B45309]">
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        OUT_OF_SCOPE_REFUSED
                      </div>
                    )}
                    <p className="whitespace-pre-line">{entry.text}</p>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      {entry.citations && entry.citations.length > 0 ? (
                        <span className="truncate font-mono text-[9.5px] font-medium text-[#2F4858]">
                          Source: {entry.citations[0]!.sourceSection}
                        </span>
                      ) : (
                        <span />
                      )}
                      {synthesisSupported && (
                        <button
                          type="button"
                          onClick={() => speakText(entry.text)}
                          className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#1E4D36] hover:bg-[#EBF2EE]"
                          title="Read aloud"
                        >
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                          Speak
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {transcript && (
              <div className="rounded-lg border border-dashed border-[#B45309] bg-[#FEF3E6]/70 px-3 py-2 text-[11px] text-[#7A3519]">
                <span className="font-mono text-[9.5px] font-bold uppercase tracking-wide">
                  Live transcript:
                </span>{' '}
                {transcript}
              </div>
            )}

            {speechError && (
              <p
                role="alert"
                className="rounded-lg border border-[#E7C296] bg-[#FEF3E6] px-2.5 py-1.5 text-[11px] text-[#7A3519]"
              >
                {speechError}
              </p>
            )}
          </div>

          {/* Text Input Fallback */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[#DFD9CE] bg-[#F6F3EC] px-3 py-2.5"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask about active project document..."
              aria-label="Ask Voice Brief about the active project document"
              className="min-w-0 flex-1 rounded-lg border border-[#DFD9CE] bg-white px-2.5 py-1.5 text-xs text-[#1E2E36] placeholder:text-[#859091] focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
            />
            <button
              type="submit"
              aria-label="Send question"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E4D36] text-white transition-colors hover:bg-[#163A28]"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Persistent Bottom-Left Dock: Optional ASK BOT + VOICE BRIEF */}
      <div
        className={`no-print fixed bottom-5 z-40 flex items-center gap-2 transition-[left] duration-200 ease-in-out ${offsetClass}`}
      >
        {leadingDockControl}
        <button
          type="button"
          data-testid="voice-brief-pill"
          aria-expanded={open}
          aria-label={
            open ? 'Close Voice Brief Assistant' : 'Open Voice Brief Assistant'
          }
          onClick={() => setOpen((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-full border bg-[#FAF8F4] px-3.5 py-2.5 text-[#2F4858] shadow-[0_8px_26px_rgba(30,46,54,0.12)] transition-colors hover:border-[#1E4D36] hover:bg-[#EBF2EE] hover:text-[#1E4D36] ${
            open
              ? 'border-[#1E4D36] ring-2 ring-[#1E4D36]/20'
              : 'border-[#DFD9CE]'
          }`}
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            {isActiveAudio && (
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 motion-reduce:hidden ${
                  listening ? 'bg-[#B45309]' : 'bg-[#1E4D36]'
                }`}
              />
            )}
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${statusDotColor}`}
            />
          </span>

          {listening || speaking ? (
            <AudioLines className="h-4 w-4 text-[#1E4D36]" aria-hidden="true" />
          ) : (
            <Mic className="h-4 w-4 text-[#1E4D36]" aria-hidden="true" />
          )}

          <span className="font-mono text-[11px] font-bold tracking-[0.1em]">
            VOICE BRIEF
          </span>
        </button>
      </div>
    </div>
  );
}

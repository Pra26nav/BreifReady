import { useEffect, useRef } from 'react';
import { Copy, Download, FileCode, FileText, Share2 } from 'lucide-react';

interface ShareExportMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onCopyMarkdown: () => void;
  onCopyPlainText: () => void;
  onDownloadMarkdown: () => void;
  onCopyJson: () => void;
}

export function ShareExportMenu({
  open,
  onToggle,
  onClose,
  onCopyMarkdown,
  onCopyPlainText,
  onDownloadMarkdown,
  onCopyJson,
}: ShareExportMenuProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={onToggle}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-xs font-semibold text-ink hover:bg-well"
      >
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Share / Export</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Share and export options"
          className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-border-stone bg-surface p-1.5 shadow-lg"
        >
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              onCopyMarkdown();
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink hover:bg-well"
          >
            <Copy className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            Copy Markdown
          </button>
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              onCopyPlainText();
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink hover:bg-well"
          >
            <FileText className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            Copy Plain Text
          </button>
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              onDownloadMarkdown();
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink hover:bg-well"
          >
            <Download className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            Download .md file
          </button>
          <div className="my-1 h-px bg-border-stone" />
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              onCopyJson();
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink hover:bg-well"
          >
            <FileCode className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            Copy ReviewPayload JSON
          </button>
        </div>
      )}
    </div>
  );
}

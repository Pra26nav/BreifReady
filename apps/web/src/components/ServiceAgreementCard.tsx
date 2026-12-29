import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Copy,
  FileText,
  Pencil,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { TO_BE_CONFIRMED } from '@briefready/analyzer';
import {
  formatAgreementAsMarkdown,
  formatAgreementAsPlainText,
  formatInr,
  normalizeGroundedValue,
  type AgreementMilestone,
  type AgreementPaymentMethod,
  type AgreementTaxNote,
  type ProjectRecord,
  type ServiceAgreement,
} from '../lib/projectsStore';
import { copyTextToClipboard } from '../lib/formatters';

interface ServiceAgreementCardProps {
  project: ProjectRecord;
  onUpdateAgreement: (next: ServiceAgreement) => void;
  onNotify: (text: string, kind?: 'success' | 'error') => void;
}

function LegalValue({ value }: { value: string | null | undefined }) {
  const text = normalizeGroundedValue(value);
  if (text === TO_BE_CONFIRMED) {
    return (
      <span className="inline-block rounded bg-[#F2ECE1] px-2 py-0.5 font-mono text-[12px] font-medium text-[#7A6A4F]">
        {TO_BE_CONFIRMED}
      </span>
    );
  }
  return <span className="font-medium text-[#1E2E36]">{text}</span>;
}

function LegalInr({ amount }: { amount: number | null | undefined }) {
  const formatted = formatInr(amount);
  if (formatted === TO_BE_CONFIRMED) {
    return (
      <span className="inline-block rounded bg-[#F2ECE1] px-2 py-0.5 font-mono text-[12px] font-medium text-[#7A6A4F]">
        {TO_BE_CONFIRMED}
      </span>
    );
  }
  return <span className="font-mono font-semibold text-[#1E2E36]">{formatted}</span>;
}

function ClauseHeading({ number, title }: { number: string; title: string }) {
  return (
    <h3 className="border-l-[3px] border-[#2F4858] pl-3 font-serif text-[17px] font-bold tracking-tight text-[#1E2E36]">
      {number}. {title}
    </h3>
  );
}

const PAYMENT_METHODS: AgreementPaymentMethod[] = [
  'Bank Transfer',
  'UPI',
  'Platform',
];

export function ServiceAgreementCard({
  project,
  onUpdateAgreement,
  onNotify,
}: ServiceAgreementCardProps) {
  const agreement = project.agreement;
  const [editing, setEditing] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const copyMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!copyOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        copyMenuRef.current &&
        !copyMenuRef.current.contains(e.target as Node)
      ) {
        setCopyOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCopyOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [copyOpen]);

  const patch = (partial: Partial<ServiceAgreement>) => {
    onUpdateAgreement({ ...agreement, ...partial });
  };

  const parseOptionalInt = (raw: string): number | null => {
    const cleaned = raw.replace(/[^0-9]/g, '');
    if (!cleaned) return null;
    const parsed = Number.parseInt(cleaned, 10);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const updateMilestone = (
    index: number,
    partial: Partial<AgreementMilestone>,
  ) => {
    const next = agreement.milestones.map((m, i) =>
      i === index ? { ...m, ...partial } : m,
    );
    patch({ milestones: next });
  };

  const handleCopy = async (kind: 'md' | 'txt') => {
    setCopyOpen(false);
    const content =
      kind === 'md'
        ? formatAgreementAsMarkdown(project)
        : formatAgreementAsPlainText(project);
    const ok = await copyTextToClipboard(content);
    onNotify(
      ok
        ? kind === 'md'
          ? 'Copied Service Agreement as Markdown.'
          : 'Copied Service Agreement as plain text.'
        : 'Unable to copy agreement to clipboard.',
      ok ? 'success' : 'error',
    );
  };

  const displayDeliverables =
    agreement.deliverables.length > 0
      ? agreement.deliverables
      : [TO_BE_CONFIRMED, TO_BE_CONFIRMED];

  const payDaysLabel =
    agreement.paymentDays !== null ? (
      <span className="font-semibold text-[#1E2E36]">
        {agreement.paymentDays} business days
      </span>
    ) : (
      <LegalValue value={TO_BE_CONFIRMED} />
    );

  const revisionsLabel =
    agreement.revisionRounds !== null ? (
      <span className="font-semibold text-[#1E2E36]">
        {agreement.revisionRounds} round{agreement.revisionRounds === 1 ? '' : 's'}
      </span>
    ) : (
      <LegalValue value={TO_BE_CONFIRMED} />
    );

  const noticeDaysLabel =
    agreement.terminationNoticeDays !== null ? (
      <span className="font-semibold text-[#1E2E36]">
        {agreement.terminationNoticeDays} days&apos; written notice
      </span>
    ) : (
      <LegalValue value={TO_BE_CONFIRMED} />
    );

  return (
    <div className="space-y-4">
      {/* Action Toolbar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            Freelance Service Agreement &amp; SOW
          </p>
          <p className="text-xs text-ink-muted">
            Unfilled slots remain clearly marked{' '}
            <span className="rounded bg-[#F2ECE1] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#7A6A4F]">
              To be confirmed
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={editing}
            onClick={() => setEditing((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              editing
                ? 'border-[#2F4858] bg-[#2F4858] text-white'
                : 'border-[#E3DDD3] bg-[#FAF8F4] text-[#1E2E36] hover:border-[#2F4858]'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {editing ? 'Done Editing' : 'Edit Agreement Fields'}
          </button>

          {/* Copy Agreement Split Dropdown */}
          <div ref={copyMenuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={copyOpen}
              onClick={() => setCopyOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3DDD3] bg-surface px-3 py-2 text-xs font-semibold text-[#1E2E36] hover:bg-[#FAF8F4]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Agreement
              <ChevronDown className="h-3 w-3 text-[#7A6A4F]" aria-hidden="true" />
            </button>

            {copyOpen && (
              <div
                role="menu"
                aria-label="Copy agreement format"
                className="absolute right-0 z-30 mt-1.5 w-44 rounded-lg border border-[#E3DDD3] bg-surface p-1 shadow-lg"
              >
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => void handleCopy('md')}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-[#1E2E36] hover:bg-[#FAF8F4]"
                >
                  <FileText className="h-3.5 w-3.5 text-[#2F4858]" aria-hidden="true" />
                  Copy as Markdown
                </button>
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => void handleCopy('txt')}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-[#1E2E36] hover:bg-[#FAF8F4]"
                >
                  <Copy className="h-3.5 w-3.5 text-[#2F4858]" aria-hidden="true" />
                  Copy as Plain Text
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F4858] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1E2E36]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Inline Live Editor Panel (hidden when printing) */}
      {editing && (
        <section
          aria-label="Edit agreement fields"
          className="no-print space-y-5 rounded-xl border border-[#2F4858]/30 bg-[#F4F2ED] p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Agreement Date</span>
              <input
                type="text"
                value={agreement.date === TO_BE_CONFIRMED ? '' : agreement.date}
                onChange={(e) =>
                  patch({ date: normalizeGroundedValue(e.target.value) })
                }
                placeholder={TO_BE_CONFIRMED}
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Start Date</span>
              <input
                type="text"
                value={
                  agreement.startDate === TO_BE_CONFIRMED
                    ? ''
                    : agreement.startDate
                }
                onChange={(e) =>
                  patch({ startDate: normalizeGroundedValue(e.target.value) })
                }
                placeholder="YYYY-MM-DD"
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 font-mono text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Final Delivery Date</span>
              <input
                type="text"
                value={
                  agreement.finalDeliveryDate === TO_BE_CONFIRMED
                    ? ''
                    : agreement.finalDeliveryDate
                }
                onChange={(e) =>
                  patch({
                    finalDeliveryDate: normalizeGroundedValue(e.target.value),
                  })
                }
                placeholder="YYYY-MM-DD"
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 font-mono text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Client Name &amp; Organization</span>
              <input
                type="text"
                value={
                  agreement.clientName === TO_BE_CONFIRMED
                    ? ''
                    : agreement.clientName
                }
                onChange={(e) =>
                  patch({ clientName: normalizeGroundedValue(e.target.value) })
                }
                placeholder={TO_BE_CONFIRMED}
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Client Address</span>
              <input
                type="text"
                value={
                  agreement.clientAddress === TO_BE_CONFIRMED
                    ? ''
                    : agreement.clientAddress
                }
                onChange={(e) =>
                  patch({
                    clientAddress: normalizeGroundedValue(e.target.value),
                  })
                }
                placeholder={TO_BE_CONFIRMED}
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Freelancer Name</span>
              <input
                type="text"
                value={
                  agreement.freelancerName === TO_BE_CONFIRMED
                    ? ''
                    : agreement.freelancerName
                }
                onChange={(e) =>
                  patch({
                    freelancerName: normalizeGroundedValue(e.target.value),
                  })
                }
                placeholder={TO_BE_CONFIRMED}
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Freelancer Address</span>
              <input
                type="text"
                value={
                  agreement.freelancerAddress === TO_BE_CONFIRMED
                    ? ''
                    : agreement.freelancerAddress
                }
                onChange={(e) =>
                  patch({
                    freelancerAddress: normalizeGroundedValue(e.target.value),
                  })
                }
                placeholder={TO_BE_CONFIRMED}
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Total Fee (₹)</span>
              <input
                type="text"
                inputMode="numeric"
                value={
                  agreement.totalFeeInr === null
                    ? ''
                    : String(agreement.totalFeeInr)
                }
                onChange={(e) =>
                  patch({ totalFeeInr: parseOptionalInt(e.target.value) })
                }
                placeholder="TBC"
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 font-mono text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Tax Note</span>
              <select
                value={agreement.taxNote}
                onChange={(e) =>
                  patch({ taxNote: e.target.value as AgreementTaxNote })
                }
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2 py-1.5 text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              >
                <option value="exclusive">Exclusive</option>
                <option value="inclusive">Inclusive</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Pay Within (days)</span>
              <input
                type="text"
                inputMode="numeric"
                value={
                  agreement.paymentDays === null
                    ? ''
                    : String(agreement.paymentDays)
                }
                onChange={(e) =>
                  patch({ paymentDays: parseOptionalInt(e.target.value) })
                }
                placeholder="7"
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 font-mono text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Method</span>
              <select
                value={agreement.paymentMethod}
                onChange={(e) =>
                  patch({
                    paymentMethod: e.target.value as AgreementPaymentMethod,
                  })
                }
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2 py-1.5 text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Revisions (rounds)</span>
              <input
                type="text"
                inputMode="numeric"
                value={
                  agreement.revisionRounds === null
                    ? ''
                    : String(agreement.revisionRounds)
                }
                onChange={(e) =>
                  patch({ revisionRounds: parseOptionalInt(e.target.value) })
                }
                placeholder="2"
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 font-mono text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Extra Rate (₹/hr)</span>
              <input
                type="text"
                inputMode="numeric"
                value={
                  agreement.extraRevisionRateInr === null
                    ? ''
                    : String(agreement.extraRevisionRateInr)
                }
                onChange={(e) =>
                  patch({
                    extraRevisionRateInr: parseOptionalInt(e.target.value),
                  })
                }
                placeholder="2500"
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 font-mono text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36]">
              <span>Termination Notice (days)</span>
              <input
                type="text"
                inputMode="numeric"
                value={
                  agreement.terminationNoticeDays === null
                    ? ''
                    : String(agreement.terminationNoticeDays)
                }
                onChange={(e) =>
                  patch({
                    terminationNoticeDays: parseOptionalInt(e.target.value),
                  })
                }
                placeholder="7"
                className="w-full rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 font-mono text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#1E2E36] sm:col-span-2">
              <span>Deliverables (one per line)</span>
              <textarea
                rows={2}
                value={agreement.deliverables.join('\n')}
                onChange={(e) =>
                  patch({
                    deliverables: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="Deliverable 1&#10;Deliverable 2"
                className="w-full resize-y rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-semibold text-[#1E2E36]">
            <span>Out of Scope (one per line)</span>
            <textarea
              rows={2}
              value={agreement.outOfScope.join('\n')}
              onChange={(e) =>
                patch({
                  outOfScope: e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              placeholder="List excluded items, one per line..."
              className="w-full resize-y rounded-md border border-[#C9C1B4] bg-surface px-2.5 py-1.5 text-xs font-normal text-[#1E2E36] focus:border-[#2F4858] focus:outline-none"
            />
          </label>

          {/* Milestones editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1E2E36]">
                Milestones ({agreement.milestones.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  patch({
                    milestones: [
                      ...agreement.milestones,
                      {
                        id: `ms-${Date.now()}`,
                        label: `Milestone ${agreement.milestones.length + 1}`,
                        date: TO_BE_CONFIRMED,
                        description: TO_BE_CONFIRMED,
                        amountInr: null,
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded border border-[#2F4858]/40 bg-surface px-2 py-1 text-[11px] font-semibold text-[#2F4858] hover:bg-[#FAF8F4]"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Add milestone
              </button>
            </div>
            <div className="space-y-2">
              {agreement.milestones.map((m, idx) => (
                <div
                  key={m.id}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-[#E3DDD3] bg-surface p-2.5 sm:grid-cols-12"
                >
                  <input
                    type="text"
                    aria-label={`Milestone ${idx + 1} label`}
                    value={m.label}
                    onChange={(e) =>
                      updateMilestone(idx, { label: e.target.value })
                    }
                    className="rounded border border-[#C9C1B4] px-2 py-1 text-xs text-[#1E2E36] sm:col-span-2"
                  />
                  <input
                    type="text"
                    aria-label={`Milestone ${idx + 1} date`}
                    value={m.date === TO_BE_CONFIRMED ? '' : m.date}
                    onChange={(e) =>
                      updateMilestone(idx, {
                        date: normalizeGroundedValue(e.target.value),
                      })
                    }
                    placeholder="Date"
                    className="rounded border border-[#C9C1B4] px-2 py-1 font-mono text-xs text-[#1E2E36] sm:col-span-2"
                  />
                  <input
                    type="text"
                    aria-label={`Milestone ${idx + 1} description`}
                    value={
                      m.description === TO_BE_CONFIRMED ? '' : m.description
                    }
                    onChange={(e) =>
                      updateMilestone(idx, {
                        description: normalizeGroundedValue(e.target.value),
                      })
                    }
                    placeholder="Description"
                    className="rounded border border-[#C9C1B4] px-2 py-1 text-xs text-[#1E2E36] sm:col-span-5"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`Milestone ${idx + 1} amount INR`}
                    value={m.amountInr === null ? '' : String(m.amountInr)}
                    onChange={(e) =>
                      updateMilestone(idx, {
                        amountInr: parseOptionalInt(e.target.value),
                      })
                    }
                    placeholder="₹"
                    className="rounded border border-[#C9C1B4] px-2 py-1 font-mono text-xs text-[#1E2E36] sm:col-span-2"
                  />
                  <button
                    type="button"
                    aria-label={`Remove milestone ${m.label}`}
                    onClick={() =>
                      patch({
                        milestones: agreement.milestones.filter(
                          (_, i) => i !== idx,
                        ),
                      })
                    }
                    className="flex items-center justify-center rounded p-1 text-[#7A6A4F] hover:bg-missing-bg hover:text-missing sm:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Printable Ivory Legal Document Sheet */}
      <article
        aria-label="Freelance Service Agreement and Scope of Work"
        className="print-agreement-sheet rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-7 text-[#3D4849] shadow-[0_2px_10px_rgba(30,46,54,0.04)] sm:p-10"
      >
        {/* Document Header Block */}
        <div className="border-b-2 border-[#2F4858] pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#2F4858]">
                BriefReady Legal Draft · {project.revision}
              </p>
              <h2 className="font-serif text-[22px] font-bold tracking-tight text-[#1E2E36] sm:text-[26px]">
                FREELANCE SERVICE AGREEMENT &amp; SCOPE OF WORK
              </h2>
            </div>
            <div className="text-left text-xs sm:text-right">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#7A6A4F]">
                Effective Date
              </p>
              <div className="mt-1">
                <LegalValue value={agreement.date} />
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E3DDD3] bg-[#F4F2ED]/80 p-4 text-[13px] leading-relaxed">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2F4858]">
                Client
              </p>
              <p className="mt-1">
                <LegalValue value={agreement.clientName} />
              </p>
              <p className="mt-0.5 text-xs text-[#3D4849]">
                <LegalValue value={agreement.clientAddress} />
              </p>
            </div>
            <div className="rounded-lg border border-[#E3DDD3] bg-[#F4F2ED]/80 p-4 text-[13px] leading-relaxed">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2F4858]">
                Freelancer
              </p>
              <p className="mt-1">
                <LegalValue value={agreement.freelancerName} />
              </p>
              <p className="mt-0.5 text-xs text-[#3D4849]">
                <LegalValue value={agreement.freelancerAddress} />
              </p>
            </div>
          </div>
        </div>

        {/* 7 Legal Clauses */}
        <div className="mt-8 space-y-7 text-[13.5px] leading-[1.72]">
          {/* Clause 1 */}
          <section className="print-clause space-y-3">
            <ClauseHeading number="1" title="Project Overview & Scope of Work" />
            <p>
              The Freelancer agrees to perform the services described below for{' '}
              <strong className="text-[#1E2E36]">{project.name}</strong>:
            </p>
            <ul className="space-y-2 pl-5 list-disc">
              {displayDeliverables.map((item, idx) => (
                <li key={idx}>
                  <strong className="text-[#1E2E36]">
                    Deliverable {idx + 1}:
                  </strong>{' '}
                  <LegalValue value={item} />
                </li>
              ))}
            </ul>

            <div className="pt-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2F4858]">
                Out of Scope
              </p>
              {agreement.outOfScope.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13px]">
                  {agreement.outOfScope.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1">
                  <LegalValue value={TO_BE_CONFIRMED} />
                </p>
              )}
            </div>
          </section>

          {/* Clause 2 */}
          <section className="print-clause space-y-3">
            <ClauseHeading number="2" title="Timeline & Milestones" />
            <p className="flex flex-wrap items-center gap-2">
              <strong className="text-[#1E2E36]">Start Date:</strong>{' '}
              <LegalValue value={agreement.startDate} />
              <span className="text-[#7A6A4F]" aria-hidden="true">
                →
              </span>
              <strong className="text-[#1E2E36]">Final Delivery Date:</strong>{' '}
              <LegalValue value={agreement.finalDeliveryDate} />
            </p>

            <div className="overflow-x-auto rounded-lg border border-[#E3DDD3] bg-surface/75">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#E3DDD3] bg-[#F4F2ED] text-[10.5px] font-semibold uppercase tracking-wider text-[#2F4858]">
                    <th className="px-3.5 py-2.5">Milestone</th>
                    <th className="px-3.5 py-2.5">Target Date</th>
                    <th className="px-3.5 py-2.5">Description</th>
                    <th className="px-3.5 py-2.5 text-right">Payment (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DDD3]">
                  {agreement.milestones.map((m) => (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-[#1E2E36]">
                        {m.label}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[12px]">
                        <LegalValue value={m.date} />
                      </td>
                      <td className="px-3.5 py-2.5">
                        <LegalValue value={m.description} />
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                        <LegalInr amount={m.amountInr} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Clause 3 */}
          <section className="print-clause space-y-2.5">
            <ClauseHeading number="3" title="Compensation & Payment Terms" />
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-[#1E2E36]">Total Project Fee:</strong>{' '}
                <LegalInr amount={agreement.totalFeeInr} /> (
                <span className="font-medium text-[#1E2E36]">
                  {agreement.taxNote}
                </span>{' '}
                of applicable taxes).
              </li>
              <li>
                <strong className="text-[#1E2E36]">Payment Schedule:</strong>{' '}
                Invoices are payable within {payDaysLabel} of receipt via{' '}
                <strong className="text-[#1E2E36]">
                  {agreement.paymentMethod}
                </strong>
                .
              </li>
              <li>
                <strong className="text-[#1E2E36]">Revisions:</strong>{' '}
                {revisionsLabel} included per milestone; additional revisions
                beyond the included scope are billed at{' '}
                <LegalInr amount={agreement.extraRevisionRateInr} />
                {agreement.extraRevisionRateInr !== null ? '/hour' : ''}.
              </li>
            </ul>
          </section>

          {/* Clause 4 */}
          <section className="print-clause space-y-2">
            <ClauseHeading
              number="4"
              title="Intellectual Property (IP) Rights"
            />
            <p>
              Upon receipt of full and final payment for the corresponding
              milestone, the Freelancer irrevocably assigns to the Client all
              right, title, and interest in and to the final Work Product
              created specifically for that milestone. The Freelancer retains no
              rights to reuse, resell, or redistribute the Client-specific Work
              Product without the Client&apos;s prior written consent.
            </p>
          </section>

          {/* Clause 5 */}
          <section className="print-clause space-y-2">
            <ClauseHeading
              number="5"
              title="Confidentiality & Non-Disclosure"
            />
            <p>
              Both parties agree to hold in strict confidence all proprietary
              information, business data, access credentials, and unreleased
              product details disclosed in connection with this Agreement. Neither
              party shall disclose such confidential information to any third
              party except as strictly necessary to perform the Services or as
              required by applicable law.
            </p>
          </section>

          {/* Clause 6 */}
          <section className="print-clause space-y-2">
            <ClauseHeading
              number="6"
              title="Independent Contractor Status"
            />
            <p>
              The Freelancer performs the Services strictly as an independent
              contractor and not as an employee, partner, or legal agent of the
              Client. The Freelancer is solely responsible for their own taxes,
              software, equipment, tools, insurance, and statutory compliances.
            </p>
          </section>

          {/* Clause 7 */}
          <section className="print-clause space-y-2">
            <ClauseHeading number="7" title="Termination" />
            <p>
              Either party may terminate this Agreement upon {noticeDaysLabel}.
              Upon termination, the Client shall pay the Freelancer for all
              completed and approved milestones delivered through the effective
              termination date, and the Freelancer shall promptly hand over all
              paid-for Work Product and return or delete all Client credentials
              and confidential materials.
            </p>
          </section>
        </div>

        {/* Accepted and Agreed Signature Block */}
        <section
          aria-label="Signatures"
          className="print-signature-block mt-10 rounded-xl border border-[#E3DDD3] bg-[#F4F2ED] p-6"
        >
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2F4858]">
            Accepted and Agreed
          </h3>

          <div className="mt-5 grid grid-cols-1 gap-8 sm:grid-cols-2">
            {/* Client Signature Column */}
            <div className="space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1E2E36]">
                Client
              </p>
              <div className="space-y-1">
                <div className="h-9 border-b border-dashed border-[#C9C1B4]" />
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A6A4F]">
                  Signature
                </p>
              </div>
              <div className="space-y-1">
                <p className="min-h-[22px] border-b border-dashed border-[#C9C1B4] pb-1 text-xs">
                  <LegalValue value={agreement.clientName} />
                </p>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A6A4F]">
                  Name &amp; Title
                </p>
              </div>
              <div className="space-y-1">
                <div className="h-6 border-b border-dashed border-[#C9C1B4]" />
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A6A4F]">
                  Date
                </p>
              </div>
            </div>

            {/* Freelancer Signature Column */}
            <div className="space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1E2E36]">
                Freelancer
              </p>
              <div className="space-y-1">
                <div className="h-9 border-b border-dashed border-[#C9C1B4]" />
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A6A4F]">
                  Signature
                </p>
              </div>
              <div className="space-y-1">
                <p className="min-h-[22px] border-b border-dashed border-[#C9C1B4] pb-1 text-xs">
                  <LegalValue value={agreement.freelancerName} />
                </p>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A6A4F]">
                  Name
                </p>
              </div>
              <div className="space-y-1">
                <div className="h-6 border-b border-dashed border-[#C9C1B4]" />
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A6A4F]">
                  Date
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Subtle Legal Footnote */}
        <p className="mt-6 border-t border-[#E3DDD3] pt-4 text-center text-[11px] italic text-[#7A6A4F]">
          Draft template generated from project details—review with qualified
          counsel before signing.
        </p>
      </article>
    </div>
  );
}

import { useRef, useState, type DragEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  EXPERIENCE_LEVELS,
  QUALIFICATION_SUGGESTIONS,
  detectSkillsFromResumeText,
  formatFileSize,
  type ExperienceLevel,
  type ResumeMetadata,
  type UserProfile,
} from '../lib/onboardingStore';

interface OnboardingProfilePageProps {
  profile: UserProfile;
  availableStacks: string[];
  onSaveAndContinue: (nextProfile: UserProfile, detectedStacks: string[]) => void;
  onSkip: () => void;
}

const ACCEPTED_EXT = ['.pdf', '.doc', '.docx', '.txt'];

export function OnboardingProfilePage({
  profile,
  availableStacks,
  onSaveAndContinue,
  onSkip,
}: OnboardingProfilePageProps) {
  const [qualification, setQualification] = useState(profile.qualification);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel | ''>(
    profile.experienceLevel,
  );
  const [bio, setBio] = useState(profile.bio);
  const [portfolioUrl, setPortfolioUrl] = useState(profile.portfolioUrl);
  const [resume, setResume] = useState<ResumeMetadata | null>(profile.resume);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const processFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    const isValid = ACCEPTED_EXT.some((ext) => lower.endsWith(ext));
    if (!isValid) {
      setError('Please upload a .pdf, .doc, .docx, or .txt resume file.');
      return;
    }
    setError(null);

    let plainText: string | null = null;
    if (lower.endsWith('.txt')) {
      try {
        plainText = await file.text();
      } catch {
        plainText = null;
      }
    }

    const { detectedSkills, parseNote } = detectSkillsFromResumeText(
      plainText,
      file.name,
      availableStacks,
    );

    setResume({
      fileName: file.name,
      fileSizeBytes: file.size,
      fileType: file.type || lower.slice(lower.lastIndexOf('.')),
      uploadedAt: new Date().toISOString(),
      detectedSkills,
      parseNote,
    });
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleSubmit = () => {
    if (!resume && !qualification.trim()) {
      setError(
        'Please upload a resume or enter your qualification / degree to continue (or click Skip for now).',
      );
      return;
    }
    setError(null);
    const nextProfile: UserProfile = {
      qualification: qualification.trim(),
      experienceLevel,
      bio: bio.trim(),
      portfolioUrl: portfolioUrl.trim(),
      resume,
      isComplete: true,
      skipped: false,
      updatedAt: new Date().toISOString(),
    };
    onSaveAndContinue(nextProfile, resume?.detectedSkills ?? []);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Stepper Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-brand">
            Step 1 of 3 · Profile &amp; Resume Setup
          </p>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-ink">
            Personalize your BriefReady profile
          </h1>
          <p className="text-sm text-ink-muted">
            Upload your resume or fill in your details below — we&apos;ll tailor
            project discovery without inventing qualifications.
          </p>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="text-xs font-semibold text-ink-muted hover:text-ink hover:underline"
        >
          Skip for now
        </button>
      </div>

      {/* Step Progress Bar */}
      <div className="mb-6 grid grid-cols-3 gap-2" aria-hidden="true">
        <div className="h-1.5 rounded-full bg-brand" />
        <div className="h-1.5 rounded-full bg-border-stone" />
        <div className="h-1.5 rounded-full bg-border-stone" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Option A: Upload Resume */}
        <section
          aria-labelledby="upload-resume-heading"
          className="space-y-4 rounded-2xl border border-border-stone bg-surface p-6 shadow-[0_1px_2px_rgba(27,27,24,0.03)] lg:col-span-5"
        >
          <div className="space-y-1">
            <span className="rounded-full border border-confirmed-border/70 bg-confirmed-bg px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-confirmed">
              Option A
            </span>
            <h2
              id="upload-resume-heading"
              className="text-base font-semibold text-ink"
            >
              Upload Resume
            </h2>
            <p className="text-xs text-ink-muted">
              Accepts <code className="font-mono">.pdf</code>,{' '}
              <code className="font-mono">.doc</code>,{' '}
              <code className="font-mono">.docx</code>, or{' '}
              <code className="font-mono">.txt</code>.
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              dragActive
                ? 'border-brand bg-brand-soft/60'
                : 'border-border-strong bg-[#FAF8F4] hover:border-brand hover:bg-brand-soft/30'
            }`}
          >
            <UploadCloud
              className="mb-2 h-8 w-8 text-[#2F4858]"
              aria-hidden="true"
            />
            <p className="text-xs font-semibold text-ink">
              Drag &amp; drop your resume here
            </p>
            <p className="mt-0.5 text-[11px] text-ink-subtle">
              or click to browse local files
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
                e.target.value = '';
              }}
            />
          </div>

          {resume && (
            <div className="space-y-2.5 rounded-xl border border-confirmed-border/70 bg-confirmed-bg/45 p-3.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <FileText
                    className="mt-0.5 h-4 w-4 shrink-0 text-confirmed"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">
                      {resume.fileName}
                    </p>
                    <p className="font-mono text-[10.5px] text-ink-muted">
                      {formatFileSize(resume.fileSizeBytes)} ·{' '}
                      {new Date(resume.uploadedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Remove uploaded resume"
                  onClick={() => setResume(null)}
                  className="rounded p-1 text-ink-muted hover:bg-missing-bg hover:text-missing"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <p className="text-[11px] leading-relaxed text-ink-muted">
                {resume.parseNote}
              </p>

              {resume.detectedSkills.length > 0 && (
                <div className="space-y-1 pt-1">
                  <p className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase text-brand">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Suggested stacks (pre-filled in Step 2)
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {resume.detectedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded border border-confirmed-border bg-surface px-2 py-0.5 font-mono text-[10.5px] font-medium text-confirmed"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Option B: Manual Details Form */}
        <section
          aria-labelledby="manual-details-heading"
          className="space-y-4 rounded-2xl border border-border-stone bg-surface p-6 shadow-[0_1px_2px_rgba(27,27,24,0.03)] lg:col-span-7"
        >
          <div className="space-y-1">
            <span className="rounded-full border border-[#c4d0da] bg-[#eef2f5] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#2F4858]">
              Option B
            </span>
            <h2
              id="manual-details-heading"
              className="text-base font-semibold text-ink"
            >
              Manual Details
            </h2>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="profile-qualification"
              className="text-xs font-semibold text-ink"
            >
              Qualification / Degree
            </label>
            <input
              id="profile-qualification"
              type="text"
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              placeholder="e.g., B.Tech CSE, MCA, BCA, or custom degree"
              className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {QUALIFICATION_SUGGESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setQualification(item)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    qualification === item
                      ? 'border-brand bg-brand-soft font-semibold text-brand'
                      : 'border-border-stone bg-well text-ink-muted hover:text-ink'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-experience"
              className="text-xs font-semibold text-ink"
            >
              Years / Level of Experience
            </label>
            <select
              id="profile-experience"
              value={experienceLevel}
              onChange={(e) =>
                setExperienceLevel(e.target.value as ExperienceLevel | '')
              }
              className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="">Select experience level…</option>
              {EXPERIENCE_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-bio"
              className="text-xs font-semibold text-ink"
            >
              Short Bio / Specialization{' '}
              <span className="font-normal text-ink-subtle">(optional)</span>
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="e.g., Frontend engineer specializing in accessible React dashboards and design systems."
              className="w-full resize-y rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-portfolio"
              className="text-xs font-semibold text-ink"
            >
              Portfolio / GitHub URL{' '}
              <span className="font-normal text-ink-subtle">(optional)</span>
            </label>
            <input
              id="profile-portfolio"
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://github.com/your-handle"
              className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
            />
          </div>
        </section>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-missing-border bg-missing-bg px-4 py-2 text-xs font-medium text-missing"
        >
          {error}
        </p>
      )}

      {/* Footer Actions */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-stone bg-surface px-5 py-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
          <CheckCircle2 className="h-4 w-4 text-confirmed" aria-hidden="true" />
          Saved strictly to local browser storage.
        </span>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onSkip}
            className="rounded-lg border border-border-strong bg-surface px-4 py-2 text-xs font-semibold text-ink-muted hover:bg-well hover:text-ink"
          >
            Skip for now
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-brand-hover"
          >
            Save &amp; Continue
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

import { CheckCircle2, AlertTriangle } from 'lucide-react';
import type { GroundingVerification } from '@briefready/analyzer';

interface VerificationBadgeProps {
  verification: GroundingVerification;
}

export function VerificationBadge({ verification }: VerificationBadgeProps) {
  if (verification.allValid) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-confirmed-bg px-2.5 py-1 text-xs font-medium text-confirmed">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          {verification.validCount}/{verification.checkedCount} quotes verified
          as exact substrings
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 rounded-full bg-missing-bg px-2.5 py-1 text-xs font-medium text-missing">
      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      <span>
        {verification.failures.length} quote verification failure
        {verification.failures.length === 1 ? '' : 's'}
      </span>
    </div>
  );
}

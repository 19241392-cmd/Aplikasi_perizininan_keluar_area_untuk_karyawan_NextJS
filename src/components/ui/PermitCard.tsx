import type { ReactNode } from 'react';
import { CalendarClock, MapPin, ShieldAlert, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/StatusBadge';

export interface PermitCardData {
  id: string;
  status: string;
  applicantName: string;
  applicantNip?: string;
  department?: string;
  category?: string;
  type?: string;
  destination: string;
  reason?: string;
  plannedExit?: string;
  estimatedReturn?: string | null;
  isEmergency?: boolean;
  isGroupDinas?: boolean;
  membersCount?: number;
  lateMinutes?: number;
}

export interface PermitCardProps {
  ticket: PermitCardData;
  actions?: ReactNode;
  onOpenDetail?: (ticketId: string) => void;
  className?: string;
}

// [PANDUAN:TAHAP2-PERMIT-CARD] Kartu ringkasan tiket izin standar untuk tampilan mobile maupun grid desktop.
export function PermitCard({
  ticket,
  actions,
  onOpenDetail,
  className,
}: PermitCardProps) {
  return (
    <article
      className={cn(
        'flex flex-col justify-between rounded-xl border border-border bg-card p-4 text-card-foreground shadow-xs transition-shadow hover:shadow-sm',
        ticket.isEmergency && 'border-rose-300 dark:border-rose-800/70',
        className
      )}
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!onOpenDetail}
                onClick={() => onOpenDetail?.(ticket.id)}
                className={cn(
                  'font-mono text-xs font-bold text-primary',
                  onOpenDetail && 'hover:underline cursor-pointer'
                )}
              >
                #{ticket.id}
              </button>
              {ticket.isEmergency && (
                <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/80 dark:text-rose-300">
                  <ShieldAlert className="h-3 w-3" />
                  DARURAT
                </span>
              )}
              {ticket.isGroupDinas && (
                <span className="inline-flex items-center gap-1 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-950/80 dark:text-sky-300">
                  <Users className="h-3 w-3" />
                  TIM{ticket.membersCount ? ` (${ticket.membersCount})` : ''}
                </span>
              )}
            </div>
            <h3 className="mt-1 truncate text-sm font-semibold text-foreground">
              {ticket.applicantName}
            </h3>
            {(ticket.applicantNip || ticket.department) && (
              <p className="truncate text-xs text-muted-foreground">
                {[ticket.applicantNip, ticket.department].filter(Boolean).join(' • ')}
              </p>
            )}
          </div>

          <StatusBadge status={ticket.status} size="sm" />
        </div>

        <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
          <div className="flex items-start gap-1.5 text-foreground">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="line-clamp-1 font-medium">{ticket.destination}</span>
          </div>
          {ticket.reason && (
            <p className="line-clamp-2 pl-5 text-xs text-muted-foreground">{ticket.reason}</p>
          )}
          {(ticket.plannedExit || ticket.estimatedReturn) && (
            <div className="flex items-center gap-1.5 pl-0.5 pt-1 text-[11px]">
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate">
                {ticket.plannedExit || '-'}
                {ticket.estimatedReturn ? ` → ${ticket.estimatedReturn}` : ''}
              </span>
            </div>
          )}
          {typeof ticket.lateMinutes === 'number' && ticket.lateMinutes > 0 && (
            <p className="pl-5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              Terlambat {ticket.lateMinutes} menit
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
          {actions}
        </div>
      )}
    </article>
  );
}

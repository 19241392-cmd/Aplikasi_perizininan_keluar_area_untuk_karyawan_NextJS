'use client';

import { useState } from 'react';
import { Clock, FileText, LayoutDashboard } from 'lucide-react';
import { PortalShell } from '@/components/ui';
import { useKaryawanPortal } from '@/hooks/useKaryawanPortal';
import { KaryawanDashboardView } from '@/components/karyawan/KaryawanDashboardView';
import { KaryawanPengajuanView } from '@/components/karyawan/KaryawanPengajuanView';
import { KaryawanRiwayatView } from '@/components/karyawan/KaryawanRiwayatView';
import {
  ArrivalProofModal,
  CancelTicketModal,
  DigitalPassModal,
  EmergencyUnlockModal,
  ExtendDurationModal,
  TicketDetailModal,
} from '@/components/karyawan/KaryawanModals';
import type { EmployeeTicket } from '@/services/karyawanHelpers';

type KaryawanTab = 'dashboard' | 'pengajuan' | 'riwayat';

// [PANDUAN:TAHAP3-KARYAWAN-WORKSPACE] Antarmuka React terpadu Desktop dan Mobile untuk seluruh fitur Karyawan.
export default function KaryawanWorkspace({
  activeRole,
  onSwitchRole,
}: {
  activeRole: string;
  onSwitchRole: (role: string, kujangId?: string) => void;
}) {
  const portal = useKaryawanPortal(activeRole);

  const [activeTab, setActiveTab] = useState<KaryawanTab>('dashboard');
  const [showFormWhenActive, setShowFormWhenActive] = useState(false);

  const [detailTicket, setDetailTicket] = useState<EmployeeTicket | null>(null);
  const [qrTicket, setQrTicket] = useState<EmployeeTicket | null>(null);
  const [emergencyTicket, setEmergencyTicket] = useState<EmployeeTicket | null>(null);
  const [extendTicket, setExtendTicket] = useState<EmployeeTicket | null>(null);
  const [arrivalTicket, setArrivalTicket] = useState<EmployeeTicket | null>(null);
  const [cancelTicket, setCancelTicket] = useState<EmployeeTicket | null>(null);

  const liveQrTicket = qrTicket
    ? portal.tickets.find((t) => t.id === qrTicket.id) || qrTicket
    : null;
  const liveDetailTicket = detailTicket
    ? portal.tickets.find((t) => t.id === detailTicket.id) || detailTicket
    : null;
  const liveEmergencyTicket = emergencyTicket
    ? portal.tickets.find((t) => t.id === emergencyTicket.id) || emergencyTicket
    : null;

  const pageTitle =
    activeTab === 'dashboard'
      ? 'Dashboard Karyawan'
      : activeTab === 'pengajuan'
        ? 'Pengajuan Saya'
        : 'Riwayat Pengajuan';

  return (
    <PortalShell
      roleLabel="PT Pupuk Kujang"
      actorName={portal.currentEmployee.name}
      actorSubtitle={`${portal.currentEmployee.nip} • ${activeRole === 'karyawan2' ? 'Karyawan 2' : 'Karyawan'}`}
      activeRole={activeRole}
      onSwitchRole={onSwitchRole}
      navItems={[
        { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { key: 'pengajuan', label: 'Pengajuan Saya', mobileLabel: 'Pengajuan', icon: FileText },
        { key: 'riwayat', label: 'Riwayat', icon: Clock },
      ]}
      activeTab={activeTab}
      onTabChange={(next) => {
        setActiveTab(next as KaryawanTab);
        if (next === 'pengajuan') setShowFormWhenActive(false);
      }}
      pageTitle={pageTitle}
      notifications={portal.notifications}
      onMarkNotificationsRead={portal.markAllNotificationsRead}
      loading={portal.loading}
      onRefresh={portal.refresh}
      isDark={portal.isDark}
      onToggleTheme={portal.toggleTheme}
    >
      {activeTab === 'dashboard' && (
        <KaryawanDashboardView
          currentEmployee={portal.currentEmployee}
          stats={portal.stats}
          activeTicket={portal.activeTicket}
          recentTickets={portal.employeeTickets}
          onGoPengajuan={() => {
            setActiveTab('pengajuan');
            setShowFormWhenActive(false);
          }}
          onGoRiwayat={() => setActiveTab('riwayat')}
          onOpenDetail={setDetailTicket}
          onOpenQr={setQrTicket}
          onOpenEmergencyUnlock={setEmergencyTicket}
          onOpenExtend={setExtendTicket}
          onOpenArrivalProof={setArrivalTicket}
        />
      )}

      {activeTab === 'pengajuan' && (
        <KaryawanPengajuanView
          currentEmployee={portal.currentEmployee}
          activeTicket={portal.activeTicket}
          approvers={portal.approvers}
          colleagues={portal.colleagues}
          submitting={portal.submitting}
          showFormWhenActive={showFormWhenActive}
          onToggleForm={setShowFormWhenActive}
          onSubmitPermit={portal.submitPermitRequest}
          onOpenDetail={setDetailTicket}
          onOpenQr={setQrTicket}
          onOpenEmergencyUnlock={setEmergencyTicket}
          onOpenExtend={setExtendTicket}
          onCancelExtension={portal.cancelExtension}
          onOpenCancelModal={setCancelTicket}
          onTapInDinas={portal.reportDinasTapIn}
          onOpenArrivalProof={setArrivalTicket}
        />
      )}

      {activeTab === 'riwayat' && (
        <KaryawanRiwayatView
          nip={portal.currentEmployee.nip}
          tickets={portal.employeeTickets}
          loading={portal.loading}
          error={portal.error}
          submitting={portal.submitting}
          onRetry={() => void portal.refresh()}
          onOpenDetail={setDetailTicket}
          onOpenQr={setQrTicket}
          onArchiveTickets={portal.archiveEmployeeHistory}
        />
      )}

      {liveQrTicket && (
        <DigitalPassModal
          key={`qr-${liveQrTicket.id}`}
          ticket={liveQrTicket}
          open={true}
          onClose={() => setQrTicket(null)}
        />
      )}

      {liveDetailTicket && (
        <TicketDetailModal
          key={`detail-${liveDetailTicket.id}`}
          ticket={liveDetailTicket}
          open={true}
          onClose={() => setDetailTicket(null)}
        />
      )}

      {extendTicket && (
        <ExtendDurationModal
          key={`extend-${extendTicket.id}`}
          ticket={extendTicket}
          open={true}
          loading={portal.submitting}
          onClose={() => setExtendTicket(null)}
          onSubmit={portal.requestExtension}
        />
      )}

      {liveEmergencyTicket && (
        <EmergencyUnlockModal
          key={`emg-${liveEmergencyTicket.id}`}
          ticket={liveEmergencyTicket}
          open={true}
          loading={portal.submitting}
          onClose={() => setEmergencyTicket(null)}
          onVerifyPin={portal.verifyEmergencyPinAndUnlock}
        />
      )}

      {arrivalTicket && (
        <ArrivalProofModal
          key={`arrival-${arrivalTicket.id}`}
          ticket={arrivalTicket}
          open={true}
          loading={portal.submitting}
          onClose={() => setArrivalTicket(null)}
          onSubmit={portal.submitArrivalProof}
        />
      )}

      {cancelTicket && (
        <CancelTicketModal
          key={`cancel-${cancelTicket.id}`}
          ticket={cancelTicket}
          open={true}
          loading={portal.submitting}
          onClose={() => setCancelTicket(null)}
          onSubmit={portal.cancelPermitTicket}
        />
      )}
    </PortalShell>
  );
}

import LegacyAppShell from '@/components/LegacyAppShell';

// [PANDUAN:ENTRY-POINT] Halaman utama (/) yang merender LegacyAppShell sebagai pembungkus antarmuka login dan portal perizinan.
// [PANDUAN:ALUR-LANJUT] Dilanjutkan ke: src/components/LegacyAppShell.jsx -> LegacyAppShell
export default function HomePage() {
  return <LegacyAppShell />;
}

import { NextResponse } from 'next/server';
import { testDbConnection } from '@/lib/db';

export const dynamic = 'force-dynamic';

// [PANDUAN:HEALTH-API] Endpoint GET /api/health untuk memeriksa status koneksi PostgreSQL dan kesiapan environment aplikasi.
// [PANDUAN:ALUR-LANJUT] Dilanjutkan ke: src/lib/db.js -> testDbConnection
export async function GET() {
  try {
    await testDbConnection();
    return NextResponse.json(
      {
        success: true,
        data: {
          status: 'ok',
          database: 'connected',
        },
        message: 'Layanan dan koneksi database aktif',
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        data: {
          status: 'error',
          database: 'disconnected',
        },
        message: 'Koneksi database sedang tidak tersedia',
      },
      { status: 500 }
    );
  }
}

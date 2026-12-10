import { NextResponse } from 'next/server';
import { testDbConnection } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const info = await testDbConnection();
    return NextResponse.json(
      {
        success: true,
        data: info,
        message: 'Koneksi database PostgreSQL (Supabase) aktif',
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        message: 'Gagal terkoneksi ke database PostgreSQL: ' + error.message,
      },
      { status: 500 }
    );
  }
}

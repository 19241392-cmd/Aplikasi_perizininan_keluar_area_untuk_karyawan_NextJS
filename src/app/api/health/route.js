import { NextResponse } from 'next/server';
import { testDbConnection } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const info = await testDbConnection();
    return NextResponse.json(
      {
        success: true,
        data: {
          ...info,
          telegramConfigured: Boolean(
            process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim()
          ),
          appBaseUrlSet: Boolean(process.env.APP_BASE_URL?.trim()),
        },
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

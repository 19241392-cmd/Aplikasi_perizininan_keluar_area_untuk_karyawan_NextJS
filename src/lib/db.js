/**
 * SISTEM PERIZINAN KELUAR AREA - PT PUPUK KUJANG CIKAMPEK
 * Database Connection Pool (PostgreSQL / Supabase via node-postgres)
 * Menggunakan singleton globalThis agar aman saat Hot Reload di Next.js dev mode.
 */

import { Pool, types } from 'pg';

// Pertahankan TIMESTAMP & TIMESTAMPTZ sebagai string agar konsisten dengan format WIB aplikasi
types.setTypeParser(1114, (val) => val);
types.setTypeParser(1184, (val) => val);

const connectionString = process.env.DATABASE_URL || '';
const dbHost = process.env.DB_HOST || '127.0.0.1';

const useSsl =
  process.env.DB_SSL === 'true' ||
  process.env.DB_SSL === '1' ||
  connectionString.includes('supabase.co') ||
  connectionString.includes('supabase.com') ||
  connectionString.includes('sslmode=require') ||
  dbHost.includes('supabase.co') ||
  dbHost.includes('supabase.com');

const maxConnections = parseInt(
  process.env.DB_CONNECTION_LIMIT || (process.env.NODE_ENV === 'production' ? '5' : '10'),
  10
);

const sslCa = process.env.DB_SSL_CA
  ? process.env.DB_SSL_CA.replace(/\\n/g, '\n')
  : undefined;

const sslConfig = useSsl
  ? {
      ssl: {
        rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
        ...(sslCa ? { ca: sslCa } : {}),
      },
    }
  : {};

// [PANDUAN:DATABASE] Mengonfigurasi pool koneksi PostgreSQL menggunakan DATABASE_URL atau parameter DB_HOST individual.
const poolConfig = connectionString
  ? {
      connectionString,
      max: maxConnections,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
      ...sslConfig,
    }
  : {
      host: dbHost,
      port: parseInt(process.env.DB_PORT || '5432', 10),
      user: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : '',
      database: process.env.DB_DATABASE || 'postgres',
      max: maxConnections,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
      ...sslConfig,
    };

const globalForDb = globalThis;

export const pgPool = globalForDb.__kujangPgPool || new Pool(poolConfig);
globalForDb.__kujangPgPool = pgPool;

/**
 * Wrapper kompatibel transaksi untuk pool.getConnection()
 */
// [PANDUAN:DATABASE] Wrapper pool untuk menyediakan antarmuka getConnection, beginTransaction, commit, dan rollback.
export const pool = {
  async getConnection() {
    const client = await pgPool.connect();
    return {
      async query(sql, params = []) {
        const res = await client.query(sql, params);
        return [res.rows, res];
      },
      async execute(sql, params = []) {
        const res = await client.query(sql, params);
        return [res.rows, res];
      },
      async beginTransaction() {
        await client.query('BEGIN');
      },
      async commit() {
        await client.query('COMMIT');
      },
      async rollback() {
        await client.query('ROLLBACK');
      },
      release() {
        client.release();
      },
    };
  },
};

/**
 * Eksekusi query SQL dengan parameterized statement PostgreSQL ($1, $2, ...)
 * @param {string} sql
 * @param {Array} params
 * @returns {Promise<Array>}
 */
// [PANDUAN:DATABASE] Menjalankan query SQL berparameter pada pool PostgreSQL dan mengembalikan array baris hasil.
export async function query(sql, params = []) {
  const res = await pgPool.query(sql, params);
  return res.rows;
}

/**
 * Uji koneksi ke database PostgreSQL / Supabase
 */
// [PANDUAN:DATABASE] Menguji konektivitas PostgreSQL dan mengambil metadata database serta daftar tabel publik.
// [PANDUAN:ALUR-DARI] Dipanggil dari: src/app/api/health/route.js -> GET
export async function testDbConnection() {
  const client = await pgPool.connect();
  try {
    const dbInfo = await client.query(
      'SELECT current_database() AS current_db, version() AS pg_version'
    );
    const tablesRes = await client.query(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename ASC"
    );
    const tableNames = tablesRes.rows.map((row) => row.tablename);
    let maskedHost = dbHost;
    if (connectionString) {
      try {
        maskedHost = new URL(connectionString).hostname;
      } catch {
        maskedHost = 'supabase-pooler';
      }
    }
    return {
      success: true,
      provider: 'PostgreSQL / Supabase',
      host: maskedHost,
      database: dbInfo.rows[0]?.current_db || 'postgres',
      version: dbInfo.rows[0]?.pg_version || 'unknown',
      tables: tableNames,
    };
  } finally {
    client.release();
  }
}

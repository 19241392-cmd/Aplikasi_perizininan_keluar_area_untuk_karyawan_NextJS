/**
 * SISTEM PERIZINAN KELUAR AREA - PT PUPUK KUJANG CIKAMPEK
 * Dual-Database Connection Pool (PostgreSQL/Supabase & MySQL Lokal Laragon).
 * Menggunakan singleton globalThis agar aman saat Hot Reload di Next.js dev mode.
 */

import { Pool, types } from 'pg';
import mysql from 'mysql2/promise';

// Pertahankan TIMESTAMP & TIMESTAMPTZ sebagai string di PostgreSQL agar konsisten dengan format WIB
types.setTypeParser(1114, (val) => val);
types.setTypeParser(1184, (val) => val);

function resolveDbClient() {
  const explicit = String(process.env.DB_CLIENT || '').trim().toLowerCase();
  if (explicit === 'mysql' || explicit === 'mysql2') return 'mysql';
  if (explicit === 'postgres' || explicit === 'postgresql' || explicit === 'pg' || explicit === 'supabase') {
    return 'postgres';
  }

  const connStr = String(process.env.DATABASE_URL || '').trim();
  const host = String(process.env.DB_HOST || '').trim();
  const port = String(process.env.DB_PORT || '').trim();

  if (connStr || port === '5432' || host.includes('supabase')) {
    return 'postgres';
  }
  if (port === '3306' || (process.env.DB_DATABASE && !connStr)) {
    return 'mysql';
  }
  return 'postgres';
}

export const DB_CLIENT = resolveDbClient();
export const isMysql = DB_CLIENT === 'mysql';

/**
 * Konversi placeholder PostgreSQL ($1, $2, ...) menjadi placeholder MySQL (?)
 * sambil menjaga string literal tetap utuh dan menormalisasi undefined -> null.
 */
export function convertPgPlaceholdersToMysql(sql, params = []) {
  const rawSql = String(sql || '');
  const mappedParams = [];
  let out = '';
  let inSingleQuote = false;

  for (let i = 0; i < rawSql.length; i++) {
    const ch = rawSql[i];

    if (inSingleQuote) {
      out += ch;
      if (ch === "'" && rawSql[i + 1] === "'") {
        out += rawSql[++i];
      } else if (ch === '\\' && i + 1 < rawSql.length) {
        out += rawSql[++i];
      } else if (ch === "'") {
        inSingleQuote = false;
      }
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      out += ch;
      continue;
    }

    if (ch === '$' && i + 1 < rawSql.length && rawSql[i + 1] >= '1' && rawSql[i + 1] <= '9') {
      let j = i + 1;
      while (j < rawSql.length && rawSql[j] >= '0' && rawSql[j] <= '9') {
        j++;
      }
      const idx = parseInt(rawSql.slice(i + 1, j), 10) - 1;
      const val = idx >= 0 && idx < params.length ? params[idx] : null;
      mappedParams.push(val === undefined ? null : val);
      out += '?';
      i = j - 1;
      continue;
    }

    out += ch;
  }

  return {
    sql: out,
    params: mappedParams.length > 0 ? mappedParams : params.map((v) => (v === undefined ? null : v)),
  };
}

const globalForDb = globalThis;
const connectionString = process.env.DATABASE_URL || '';
const dbHost = process.env.DB_HOST || '127.0.0.1';

// Pool PostgreSQL / Supabase
let pgPool = null;
if (!isMysql) {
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

  const pgConfig = connectionString
    ? {
        connectionString,
        max: maxConnections,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
        ...(useSsl
          ? {
              ssl: {
                rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
              },
            }
          : {}),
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
        ...(useSsl
          ? {
              ssl: {
                rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
              },
            }
          : {}),
      };

  pgPool = globalForDb.__kujangPgPool || new Pool(pgConfig);
  globalForDb.__kujangPgPool = pgPool;
}

// Pool MySQL Lokal (Laragon)
let mysqlPool = null;
if (isMysql) {
  const mysqlConfig = {
    host: dbHost,
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USERNAME || 'root',
    password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : '',
    database: process.env.DB_DATABASE || 'db_perizinan_kujang',
    charset: process.env.DB_CHARSET || 'utf8mb4',
    timezone: process.env.DB_TIMEZONE || '+07:00',
    dateStrings: true,
    waitForConnections: true,
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
  };

  mysqlPool = globalForDb.__kujangMysqlPool || mysql.createPool(mysqlConfig);
  globalForDb.__kujangMysqlPool = mysqlPool;
}

export { pgPool, mysqlPool };

/**
 * Wrapper kompatibel transaksi untuk pool.getConnection()
 */
export const pool = {
  async getConnection() {
    if (isMysql) {
      const conn = await mysqlPool.getConnection();
      return {
        async query(sql, params = []) {
          const converted = convertPgPlaceholdersToMysql(sql, params);
          const [rows, fields] = await conn.query(converted.sql, converted.params);
          return [Array.isArray(rows) ? rows : [], fields];
        },
        async execute(sql, params = []) {
          const converted = convertPgPlaceholdersToMysql(sql, params);
          const [rows, fields] = await conn.execute(converted.sql, converted.params);
          return [Array.isArray(rows) ? rows : [], fields];
        },
        async beginTransaction() {
          await conn.beginTransaction();
        },
        async commit() {
          await conn.commit();
        },
        async rollback() {
          await conn.rollback();
        },
        release() {
          conn.release();
        },
      };
    }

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
 * Eksekusi query SQL secara dual-engine (PostgreSQL & MySQL)
 * @param {string} sql
 * @param {Array} params
 * @returns {Promise<Array>}
 */
export async function query(sql, params = []) {
  if (isMysql) {
    const converted = convertPgPlaceholdersToMysql(sql, params);
    const [rows] = await mysqlPool.execute(converted.sql, converted.params);
    return Array.isArray(rows) ? rows : [];
  }
  const res = await pgPool.query(sql, params);
  return res.rows;
}

/**
 * Uji koneksi ke database aktif (PostgreSQL/Supabase atau MySQL Lokal)
 */
export async function testDbConnection() {
  if (isMysql) {
    const conn = await mysqlPool.getConnection();
    try {
      const [dbInfo] = await conn.query(
        'SELECT DATABASE() AS current_db, VERSION() AS mysql_version'
      );
      const [tables] = await conn.query('SHOW TABLES');
      const tableNames = tables.map((row) => Object.values(row)[0]);
      return {
        success: true,
        provider: 'MySQL Lokal (Laragon)',
        host: dbHost,
        port: parseInt(process.env.DB_PORT || '3306', 10),
        database: dbInfo[0]?.current_db || process.env.DB_DATABASE || 'db_perizinan_kujang',
        version: dbInfo[0]?.mysql_version || 'unknown',
        tables: tableNames,
      };
    } finally {
      conn.release();
    }
  }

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

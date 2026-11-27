/**
 * SISTEM PERIZINAN KELUAR AREA - PT PUPUK KUJANG CIKAMPEK
 * Database Connection Pool (MySQL / mysql2/promise)
 * Menggunakan singleton globalThis agar aman saat Hot Reload di Next.js dev mode.
 */

import mysql from 'mysql2/promise';

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USERNAME || 'root',
  password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : '',
  database: process.env.DB_DATABASE || 'db_perizinan_kujang',
  charset: process.env.DB_CHARSET || 'utf8mb4',
  timezone: process.env.DB_TIMEZONE || '+07:00',
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
};

const globalForDb = globalThis;

export const pool = globalForDb.__kujangMysqlPool || mysql.createPool(dbConfig);

if (process.env.NODE_ENV !== 'production') {
  globalForDb.__kujangMysqlPool = pool;
}

/**
 * Eksekusi query SQL dengan prepared statement
 * @param {string} sql
 * @param {Array} params
 * @returns {Promise<Array>}
 */
export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Uji koneksi ke database MySQL
 */
export async function testDbConnection() {
  const connection = await pool.getConnection();
  try {
    const [dbInfo] = await connection.query(
      'SELECT DATABASE() AS current_db, VERSION() AS mysql_version'
    );
    const [tables] = await connection.query('SHOW TABLES');
    const tableNames = tables.map((row) => Object.values(row)[0]);
    return {
      success: true,
      host: dbConfig.host,
      port: dbConfig.port,
      database: dbInfo[0]?.current_db || dbConfig.database,
      version: dbInfo[0]?.mysql_version || 'unknown',
      tables: tableNames,
    };
  } finally {
    connection.release();
  }
}

const mysql = require("mysql2/promise");

const useSsl = process.env.DB_SSL === "true";

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3307,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "smartstay",

  ...(useSsl
    ? {
        ssl: {
          ca: process.env.DB_SSL_CA
            ? process.env.DB_SSL_CA.replace(/\\n/g, "\n")
            : undefined,
          rejectUnauthorized: true,
        },
      }
    : {}),

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

async function testConnection() {
  const connection = await pool.getConnection();

  try {
    const [rows] = await connection.query("SELECT DATABASE() AS databaseName");
    console.log("MySQL connected:", rows[0].databaseName);
  } finally {
    connection.release();
  }
}

module.exports = pool;
module.exports.testConnection = testConnection;

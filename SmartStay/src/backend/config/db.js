feature/housing-search-api


main
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
feature/housing-search-api
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",

  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
main
  database: process.env.DB_NAME || "smartstay",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

feature/housing-search-api
module.exports = pool;

async function testConnection() {
  const connection = await pool.getConnection();

  try {
    const [rows] = await connection.query(
      "SELECT DATABASE() AS databaseName"
    );

    console.log("MySQL connected:", rows[0].databaseName);
  } finally {
    connection.release();
  }
}

module.exports = pool;
module.exports.testConnection = testConnection;
main

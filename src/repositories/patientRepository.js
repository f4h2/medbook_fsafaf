const { query } = require("../db/pool");

async function findById(id) {
  const rows = await query("select id, name from patients where id = $1", [id]);
  return rows[0] || null;
}

module.exports = { findById };

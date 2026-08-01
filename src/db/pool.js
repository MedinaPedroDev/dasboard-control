import mariadb from 'mariadb';

export function createPool(dbConfig) {
  return mariadb.createPool({
    ...dbConfig,
    insertIdAsNumber: true,
    bigIntAsNumber: true,
    dateStrings: true
  });
}

export async function withTransaction(pool, callback) {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    if (connection) await connection.rollback();
    throw error;
  } finally {
    connection?.release();
  }
}

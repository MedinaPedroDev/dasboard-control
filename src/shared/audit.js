export async function writeAudit(db, { actorUserId = null, eventType, entityType, entityId = null, metadata = null }) {
  await db.query(
    `INSERT INTO audit_logs (actor_user_id, event_type, entity_type, entity_id, metadata)
     VALUES (?, ?, ?, ?, ?)`,
    [actorUserId, eventType, entityType, entityId, metadata ? JSON.stringify(metadata) : null]
  );
}

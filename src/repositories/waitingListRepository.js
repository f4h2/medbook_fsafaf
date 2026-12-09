const { query } = require("../db/pool");

function waitingListSelect(where = "", orderBy = "") {
  return `
    select
      w.id,
      w.patient_id as "patientId",
      p.name as "patientName",
      w.specialization_id as "specializationId",
      sp.name as specialization,
      w.doctor_id as "doctorId",
      d.name as "doctorName",
      w.any_doctor as "anyDoctor",
      w.priority,
      w.status,
      w.reserved_slot_id as "reservedSlotId",
      to_char(w.expires_at, 'YYYY-MM-DD HH24:MI') as "expiresAt",
      w.created_by as "createdBy",
      to_char(w.created_at, 'YYYY-MM-DD HH24:MI') as "createdAt"
    from waiting_list w
    join patients p on p.id = w.patient_id
    join specializations sp on sp.id = w.specialization_id
    left join doctors d on d.id = w.doctor_id
    ${where}
    ${orderBy}
  `;
}

async function create({ patientId, specializationId, doctorId, anyDoctor, priority, createdBy }) {
  const rows = await query(
    `insert into waiting_list (patient_id, specialization_id, doctor_id, any_doctor, priority, status, created_by)
     values ($1, $2, $3, $4, $5, 'waiting', $6)
     returning id`,
    [patientId, specializationId, doctorId, anyDoctor, priority, createdBy],
  );
  return rows[0];
}

async function findDetailedById(id) {
  const rows = await query(waitingListSelect("where w.id = $1"), [id]);
  return rows[0] || null;
}

async function listByPatient(patientId) {
  return query(waitingListSelect("where w.patient_id = $1", "order by w.created_at desc, w.id desc"), [
    patientId,
  ]);
}

// CT-10: danh sách cho staff, sắp theo BR-WL-03 (urgent trước, rồi FIFO).
async function listForStaff({ specializationId, statuses }) {
  return query(
    waitingListSelect(
      "where ($1::int is null or w.specialization_id = $1) and w.status = any($2::text[])",
      "order by (w.priority = 'urgent') desc, w.created_at asc, w.id asc",
    ),
    [specializationId, statuses],
  );
}

async function findForUpdate(client, id) {
  const result = await client.query(
    "select id, patient_id, status, reserved_slot_id from waiting_list where id = $1 for update",
    [id],
  );
  return result.rows[0] || null;
}

async function updateStatus(client, id, status) {
  await client.query(
    "update waiting_list set status = $2, updated_at = now() where id = $1",
    [id, status],
  );
}

module.exports = {
  waitingListSelect,
  create,
  findDetailedById,
  listByPatient,
  listForStaff,
  findForUpdate,
  updateStatus,
};

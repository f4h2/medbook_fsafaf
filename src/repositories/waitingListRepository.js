const { query } = require("../db/pool");
const { CLINIC_TIMEZONE } = require("../config");

// Hiển thị giờ theo múi giờ phòng khám (giá trị cấu hình đã kiểm tra định dạng ở config.js).
const localTime = (column) => `to_char(${column} at time zone '${CLINIC_TIMEZONE}', 'YYYY-MM-DD HH24:MI')`;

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
      ${localTime("w.expires_at")} as "expiresAt",
      case
        when w.status = 'notified' and w.expires_at is not null
          then greatest(0, ceil(extract(epoch from (w.expires_at - now()))))::int
      end as "expiresInSeconds",
      to_char(rs.date, 'YYYY-MM-DD') as "offerDate",
      to_char(rs.start_time, 'HH24:MI') as "offerStartTime",
      to_char(rs.end_time, 'HH24:MI') as "offerEndTime",
      rd.name as "offerDoctorName",
      to_char(w.desired_date, 'YYYY-MM-DD') as "desiredDate",
      w.created_by as "createdBy",
      w.accepted_by as "acceptedBy",
      ${localTime("w.created_at")} as "createdAt"
    from waiting_list w
    join patients p on p.id = w.patient_id
    join specializations sp on sp.id = w.specialization_id
    left join doctors d on d.id = w.doctor_id
    left join slots rs on rs.id = w.reserved_slot_id and w.status = 'notified'
    left join doctors rd on rd.id = rs.doctor_id
    ${where}
    ${orderBy}
  `;
}

async function create({ patientId, specializationId, doctorId, anyDoctor, priority, desiredDate, createdBy }) {
  const rows = await query(
    `insert into waiting_list (patient_id, specialization_id, doctor_id, any_doctor, priority, status, desired_date, created_by)
     values ($1, $2, $3, $4, $5, 'waiting', $6, $7)
     returning id`,
    [patientId, specializationId, doctorId, anyDoctor, priority, desiredDate, createdBy],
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
    `select id, patient_id, status, reserved_slot_id, (expires_at > now()) as offer_valid
     from waiting_list where id = $1 for update`,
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

// AC-03.1: đóng lượt chờ khi đề xuất được chấp nhận, ghi lại tài khoản đã bấm (T036).
async function markAccepted(client, id, acceptedBy) {
  await client.query(
    "update waiting_list set status = 'accepted', accepted_by = $2, updated_at = now() where id = $1",
    [id, acceptedBy],
  );
}

// CT-06 / BR-WL-03, BR-WL-04: chọn ứng viên phù hợp nhất cho slot vừa trống.
// - Cùng chuyên khoa, đang 'waiting', chấp nhận bác sĩ bất kỳ hoặc đúng bác sĩ của slot,
//   và slot đúng ngày bệnh nhân muốn khám (desired_date).
// - Bỏ qua người có lịch booked/confirmed hoặc đề xuất đang mở trùng khung giờ (SCHEDULE_CONFLICT).
// - Thứ tự (Q18, 16/12/2026): urgent trước -> chỉ định đúng bác sĩ của slot -> FIFO created_at.
// - SKIP LOCKED: hai slot ghép đồng thời không chọn trùng một người.
async function findMatchCandidate(client, slot) {
  const result = await client.query(
    `select w.id, w.patient_id
     from waiting_list w
     where w.specialization_id = $1::int
       and w.status = 'waiting'
       and (w.any_doctor or w.doctor_id = $2::int)
       and (w.desired_date is null or w.desired_date = $3::date)
       and not exists (
         select 1
         from appointments a
         join slots s2 on s2.id = a.slot_id
         where a.patient_id = w.patient_id
           and a.status in ('booked', 'confirmed')
           and s2.date = $3::date
           and s2.start_time < $5::time
           and s2.end_time > $4::time
       )
       and not exists (
         select 1
         from waiting_list o
         join slots s3 on s3.id = o.reserved_slot_id
         where o.patient_id = w.patient_id
           and o.status = 'notified'
           and s3.date = $3::date
           and s3.start_time < $5::time
           and s3.end_time > $4::time
       )
     order by
       (w.priority = 'urgent') desc,
       (w.doctor_id is not distinct from $2::int) desc,
       w.created_at asc,
       w.id asc
     limit 1
     for update of w skip locked`,
    [slot.specialization_id, slot.doctor_id, slot.date, slot.start_time, slot.end_time],
  );
  return result.rows[0] || null;
}

// BR-WL-05: đề xuất slot, hạn phản hồi tính từ thời điểm máy chủ ghi nhận (R-02).
async function markNotified(client, id, slotId, offerMinutes) {
  await client.query(
    `update waiting_list
     set status = 'notified',
         reserved_slot_id = $2,
         notified_at = now(),
         expires_at = now() + make_interval(mins => $3),
         updated_at = now()
     where id = $1 and status = 'waiting'`,
    [id, slotId, offerMinutes],
  );
}

async function findNotifiedBySlotForUpdate(client, slotId) {
  const result = await client.query(
    "select id from waiting_list where reserved_slot_id = $1 and status = 'notified' for update",
    [slotId],
  );
  return result.rows[0] || null;
}

// BR-WL-08: hoàn trả lượt chờ về 'waiting' với ưu tiên cao.
async function restoreToWaiting(client, id) {
  await client.query(
    `update waiting_list
     set status = 'waiting',
         priority = 'urgent',
         reserved_slot_id = null,
         notified_at = null,
         expires_at = null,
         updated_at = now()
     where id = $1 and status = 'notified'`,
    [id],
  );
}

// T031: khóa một lượt đang 'waiting' để ghép; đang bị giao dịch khác giữ thì bỏ qua.
async function findWaitingForMatch(client, id) {
  const result = await client.query(
    `select id, patient_id, specialization_id, doctor_id, any_doctor,
            to_char(desired_date, 'YYYY-MM-DD') as desired_date
     from waiting_list
     where id = $1 and status = 'waiting'
     for update skip locked`,
    [id],
  );
  return result.rows[0] || null;
}

// T031: các lượt đang chờ theo thứ tự xét BR-WL-03 (sweeper quét lượt còn sót).
async function listWaitingIdsInPriorityOrder() {
  const rows = await query(
    `select id from waiting_list
     where status = 'waiting'
     order by (priority = 'urgent') desc, created_at asc, id asc`,
  );
  return rows.map((row) => row.id);
}

// CT-08: lấy từng đề xuất đã quá hạn; SKIP LOCKED để nhiều tiến trình quét không giẫm nhau.
async function findOverdueForUpdate(client) {
  const result = await client.query(
    `select id, reserved_slot_id
     from waiting_list
     where status = 'notified' and expires_at <= now()
     order by expires_at asc, id asc
     limit 1
     for update skip locked`,
  );
  return result.rows[0] || null;
}

// R9 (review 16/12/2026): lượt 'waiting' có ngày muốn khám đã qua (theo giờ phòng khám) không còn
// slot nào để ghép nên đóng thành 'expired', trả chỗ cho chỉ mục uq_patient_active_waiting.
// Chỉ đóng lượt 'waiting': đề xuất đang mở ('notified') vẫn do hạn 15 phút quyết định. Lượt cũ
// không có desired_date không bị đụng tới. Nếu lượt vừa được ghép ở giao dịch khác thì UPDATE
// chờ khóa dòng rồi thấy status đã đổi nên bỏ qua.
async function expireStaleWaiting() {
  const rows = await query(
    `update waiting_list
     set status = 'expired', updated_at = now()
     where status = 'waiting'
       and desired_date is not null
       and desired_date < (now() at time zone '${CLINIC_TIMEZONE}')::date
     returning id`,
  );
  return rows.length;
}

module.exports = {
  expireStaleWaiting,
  findWaitingForMatch,
  listWaitingIdsInPriorityOrder,
  findMatchCandidate,
  markAccepted,
  markNotified,
  findNotifiedBySlotForUpdate,
  restoreToWaiting,
  findOverdueForUpdate,
  waitingListSelect,
  create,
  findDetailedById,
  listByPatient,
  listForStaff,
  findForUpdate,
  updateStatus,
};

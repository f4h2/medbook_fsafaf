const { query } = require("../db/pool");

function slotSelect(where = "") {
  return `
    select
      s.id,
      s.doctor_id as "doctorId",
      d.name as "doctorName",
      d.title,
      d.room,
      sp.id as "specializationId",
      sp.name as specialization,
      to_char(s.date, 'YYYY-MM-DD') as date,
      to_char(s.start_time, 'HH24:MI') as "startTime",
      to_char(s.end_time, 'HH24:MI') as "endTime",
      s.status
    from slots s
    join doctors d on d.id = s.doctor_id
    join specializations sp on sp.id = d.specialization_id
    ${where}
    order by s.date, s.start_time, d.name
  `;
}

async function listAvailable() {
  return query(slotSelect("where s.status = 'available' and s.date >= current_date"));
}

async function listAllUpcoming({ date } = {}) {
  const params = [];
  let where = "where s.date >= current_date";
  if (date) {
    params.push(date);
    where += ` and s.date = $${params.length}`;
  }
  return query(slotSelect(where), params);
}

async function listAvailableByDoctor(doctorId, date) {
  const params = [doctorId];
  let where = "where s.doctor_id = $1 and s.status = 'available' and s.date >= current_date";
  if (date) {
    params.push(date);
    where += ` and s.date = $${params.length}`;
  }
  return query(slotSelect(where), params);
}

async function findDetailedById(id) {
  const rows = await query(slotSelect("where s.id = $1"), [id]);
  return rows[0] || null;
}

async function findForUpdate(client, slotId) {
  const result = await client.query(
    "select id, status from slots where id = $1 for update",
    [slotId],
  );
  return result.rows[0] || null;
}

async function updateStatus(client, slotId, status) {
  await client.query("update slots set status = $2 where id = $1", [slotId, status]);
}

// CT-06: khóa slot kèm thông tin cần để ghép nối (chuyên khoa, khung giờ, còn đủ thời gian tới giờ khám không).
async function findForMatching(client, slotId, timezone, minLeadMinutes) {
  const result = await client.query(
    `select
       s.id,
       s.status,
       s.doctor_id,
       d.specialization_id,
       to_char(s.date, 'YYYY-MM-DD') as date,
       s.start_time::text as start_time,
       s.end_time::text as end_time,
       (s.date + s.start_time) >= (now() at time zone $2) + make_interval(mins => $3) as has_lead_time
     from slots s
     join doctors d on d.id = s.doctor_id
     where s.id = $1
     for update of s`,
    [slotId, timezone, minLeadMinutes],
  );
  return result.rows[0] || null;
}

// T031: slot trống sớm nhất phù hợp với một lượt chờ (cùng chuyên khoa, đúng bác sĩ nếu
// chỉ định, đúng ngày muốn khám, còn đủ thời gian tới giờ khám, không trùng giờ với lịch/đề xuất khác của bệnh nhân).
// SKIP LOCKED: slot đang được giao dịch khác xử lý thì bỏ qua.
const ENTRY_SLOT_FILTER = `
     where s.status = 'available'
       and d.specialization_id = $1
       and ($2::boolean or s.doctor_id = $3::int)
       and ($7::date is null or s.date = $7::date)
       and (s.date + s.start_time) >= (now() at time zone $5) + make_interval(mins => $6)
       and not exists (
         select 1
         from appointments a
         join slots s2 on s2.id = a.slot_id
         where a.patient_id = $4
           and a.status in ('booked', 'confirmed')
           and s2.date = s.date
           and s2.start_time < s.end_time
           and s2.end_time > s.start_time
       )
       and not exists (
         select 1
         from waiting_list o
         join slots s3 on s3.id = o.reserved_slot_id
         where o.patient_id = $4
           and o.status = 'notified'
           and s3.date = s.date
           and s3.start_time < s.end_time
           and s3.end_time > s.start_time
       )`;

function entrySlotParams(entry, timezone, minLeadMinutes) {
  return [
    entry.specialization_id,
    entry.any_doctor,
    entry.doctor_id,
    entry.patient_id,
    timezone,
    minLeadMinutes,
    entry.desired_date,
  ];
}

async function findAvailableForEntry(client, entry, timezone, minLeadMinutes) {
  const result = await client.query(
    `select s.id
     from slots s
     join doctors d on d.id = s.doctor_id
     ${ENTRY_SLOT_FILTER}
     order by s.date, s.start_time, (s.doctor_id is not distinct from $3::int) desc, s.id
     limit 1
     for update of s skip locked`,
    entrySlotParams(entry, timezone, minLeadMinutes),
  );
  return result.rows[0] || null;
}

// BR-WL-12 (week4 BR-14): còn slot `available` chưa qua giờ trong ngày muốn khám thì không
// cho đăng ký chờ. Chỉ đọc, không khóa dòng; dùng cùng bộ lọc với ghép nối nhưng không có đệm 30 phút
// (slot chưa bắt đầu là bệnh nhân còn đặt trực tiếp được).
async function existsAvailableForEntry(entry, timezone) {
  const rows = await query(
    `select 1
     from slots s
     join doctors d on d.id = s.doctor_id
     ${ENTRY_SLOT_FILTER}
     limit 1`,
    entrySlotParams(entry, timezone, 0),
  );
  return rows.length > 0;
}

// T035: khóa dòng bác sĩ để tuần tự hóa việc tạo/đổi giờ slot của cùng một bác sĩ.
async function lockDoctor(client, doctorId) {
  const result = await client.query("select id from doctors where id = $1 for update", [doctorId]);
  return result.rows[0] || null;
}

// T035: slot khác của cùng bác sĩ chồng thời gian trong cùng ngày.
async function findOverlapping(client, { doctorId, date, startTime, endTime, excludeId = null }) {
  const result = await client.query(
    `select id, to_char(start_time, 'HH24:MI') as "startTime", to_char(end_time, 'HH24:MI') as "endTime"
     from slots
     where doctor_id = $1
       and date = $2::date
       and start_time < $4::time
       and end_time > $3::time
       and ($5::int is null or id <> $5::int)
     limit 1`,
    [doctorId, date, startTime, endTime, excludeId],
  );
  return result.rows[0] || null;
}

async function findById(client, slotId) {
  const result = await client.query(
    `select id, doctor_id, to_char(date, 'YYYY-MM-DD') as date,
            start_time::text as start_time, end_time::text as end_time
     from slots where id = $1`,
    [slotId],
  );
  return result.rows[0] || null;
}

async function insertSlot(client, { doctorId, date, startTime, endTime }) {
  const result = await client.query(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, $2, $3, $4, 'available')
     returning id`,
    [doctorId, date, startTime, endTime],
  );
  return result.rows[0];
}

async function updateTimes(client, { id, startTime, endTime }) {
  await client.query("update slots set start_time = $2, end_time = $3 where id = $1", [id, startTime, endTime]);
}

// BR-WL-06, BR-WL-07: trả slot đang tạm giữ về available (chỉ khi slot đang 'reserved').
async function releaseReserved(client, slotId) {
  await client.query(
    "update slots set status = 'available' where id = $1 and status = 'reserved'",
    [slotId],
  );
}

module.exports = {
  slotSelect,
  listAvailable,
  listAllUpcoming,
  listAvailableByDoctor,
  findDetailedById,
  findForUpdate,
  updateStatus,
  releaseReserved,
  findForMatching,
  findAvailableForEntry,
  existsAvailableForEntry,
  lockDoctor,
  findOverlapping,
  findById,
  insertSlot,
  updateTimes,
};

const { getClient } = require("../db/pool");
const waitingListRepository = require("../repositories/waitingListRepository");
const doctorRepository = require("../repositories/doctorRepository");
const patientRepository = require("../repositories/patientRepository");
const slotRepository = require("../repositories/slotRepository");
const appointmentRepository = require("../repositories/appointmentRepository");
const { matchSlot, matchEntry } = require("../domain/slotMatching");
const { toInt, required } = require("../utils/validate");
const { httpError } = require("../errors");

const ACTIVE_WAITING_UNIQUE_INDEX = "uq_patient_active_waiting";
const PG_UNIQUE_VIOLATION = "23505";
const PRIORITIES = ["normal", "urgent"];
const STATUSES = ["waiting", "notified", "accepted", "declined", "expired", "cancelled"];
const ACTIVE_STATUSES = ["waiting", "notified"];

const REGISTER_SUCCESS_MESSAGE = "Đã đăng ký danh sách chờ thành công";
const CANCEL_SUCCESS_MESSAGE = "Đã hủy lượt chờ thành công";
const ACCEPT_SUCCESS_MESSAGE = "Đặt lịch thành công từ đề xuất danh sách chờ";
const DECLINE_SUCCESS_MESSAGE = "Đã từ chối đề xuất, slot được chuyển cho người kế tiếp";
const OFFER_NOT_AVAILABLE_MESSAGE = "Đề xuất đã hết hạn hoặc không còn khả dụng";

function isActiveWaitingDuplicate(error) {
  return error && error.code === PG_UNIQUE_VIOLATION && error.constraint === ACTIVE_WAITING_UNIQUE_INDEX;
}

function parsePositiveId(value, name) {
  const id = toInt(required(value, name));
  if (!id || id <= 0 || String(id) !== String(value).trim()) {
    throw httpError(400, `${name} không hợp lệ`);
  }
  return id;
}

// Xác định bệnh nhân và mức ưu tiên theo vai trò người gọi.
// - Bệnh nhân (AC-01.1): chỉ đăng ký cho chính mình, luôn 'normal' (SEC 1.2).
// - Staff (AC-01.4, CT-02): đăng ký hộ qua patientId, được chọn 'normal' hoặc 'urgent'.
async function resolveRegistrant(user, { patientId, priority }) {
  if (user.role !== "staff") {
    return { patientId: user.patientId, priority: "normal" };
  }

  const normalizedPatientId = parsePositiveId(patientId, "patientId");
  const patient = await patientRepository.findById(normalizedPatientId);
  if (!patient) throw httpError(404, "Không tìm thấy bệnh nhân");

  const normalizedPriority = priority === undefined || priority === null ? "normal" : priority;
  if (!PRIORITIES.includes(normalizedPriority)) {
    throw httpError(400, "priority phải là normal hoặc urgent");
  }
  return { patientId: normalizedPatientId, priority: normalizedPriority };
}

// US-01, US-02, US-07; AC-01.1, AC-01.2, AC-01.3, AC-01.4; BR-WL-01, BR-WL-02.
async function registerWaitingList(user, { patientId, specializationId, doctorId, anyDoctor, priority }) {
  const normalizedSpecializationId = parsePositiveId(specializationId, "specializationId");

  // BR-WL-02: mặc định chấp nhận bất kỳ bác sĩ nào cùng chuyên khoa.
  if (anyDoctor !== undefined && anyDoctor !== null && typeof anyDoctor !== "boolean") {
    throw httpError(400, "anyDoctor phải là true hoặc false");
  }
  const normalizedAnyDoctor = anyDoctor === false ? false : true;

  const registrant = await resolveRegistrant(user, { patientId, priority });

  const specialization = await doctorRepository.findSpecializationById(normalizedSpecializationId);
  if (!specialization) throw httpError(404, "Không tìm thấy chuyên khoa");

  let normalizedDoctorId = null;
  if (!normalizedAnyDoctor) {
    // AC-01.2: chỉ khám đúng bác sĩ đã chọn -> bắt buộc có doctorId thuộc chuyên khoa.
    if (doctorId === undefined || doctorId === null || doctorId === "") {
      throw httpError(400, "Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này");
    }
    normalizedDoctorId = parsePositiveId(doctorId, "doctorId");
    const doctor = await doctorRepository.findDoctorById(normalizedDoctorId);
    if (!doctor) throw httpError(404, "Không tìm thấy bác sĩ");
    if (doctor.specializationId !== normalizedSpecializationId) {
      throw httpError(400, "Bác sĩ không thuộc chuyên khoa đã chọn");
    }
  }

  let created;
  try {
    created = await waitingListRepository.create({
      patientId: registrant.patientId,
      specializationId: normalizedSpecializationId,
      doctorId: normalizedDoctorId,
      anyDoctor: normalizedAnyDoctor,
      priority: registrant.priority,
      createdBy: user.id,
    });
  } catch (error) {
    // BR-WL-01: partial unique index là lớp phòng thủ cuối, kể cả khi gửi đồng thời.
    if (isActiveWaitingDuplicate(error)) {
      throw httpError(
        409,
        "Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này",
        "ALREADY_IN_WAITING_LIST",
      );
    }
    throw error;
  }

  // T031: còn slot trống phù hợp thì đề xuất ngay.
  await withTransaction((client) => matchEntry(client, created.id));

  const entry = await waitingListRepository.findDetailedById(created.id);
  return { entry, message: REGISTER_SUCCESS_MESSAGE };
}

// CT-03: bệnh nhân xem lượt chờ của chính mình.
async function listMyWaitingList(user) {
  return waitingListRepository.listByPatient(user.patientId);
}

// CT-10 (US-08): staff xem danh sách chờ, mặc định chỉ lượt đang hoạt động.
async function listWaitingListForStaff({ specializationId, status }) {
  const normalizedSpecializationId =
    specializationId === undefined || specializationId === ""
      ? null
      : parsePositiveId(specializationId, "specializationId");

  let statuses = ACTIVE_STATUSES;
  if (status === "all") {
    statuses = STATUSES;
  } else if (status !== undefined && status !== "") {
    if (!STATUSES.includes(status)) throw httpError(400, "status không hợp lệ");
    statuses = [status];
  }

  return waitingListRepository.listForStaff({ specializationId: normalizedSpecializationId, statuses });
}

// CT-04: AC-01.5, BR-WL-07 — hủy lượt chờ.
async function cancelWaitingList(user, id) {
  const entryId = parsePositiveId(id, "id");

  const client = await getClient();
  try {
    await client.query("begin");
    const entry = await waitingListRepository.findForUpdate(client, entryId);

    // Bệnh nhân không được biết lượt chờ của người khác có tồn tại hay không (R-08).
    const isOwner = entry && entry.patient_id === user.patientId;
    if (!entry || (user.role !== "staff" && !isOwner)) {
      throw httpError(404, "Không tìm thấy lượt chờ");
    }
    if (!ACTIVE_STATUSES.includes(entry.status)) {
      throw httpError(409, "Lượt chờ không còn hoạt động nên không thể hủy", "WAITING_LIST_NOT_ACTIVE");
    }

    await waitingListRepository.updateStatus(client, entryId, "cancelled");
    if (entry.status === "notified" && entry.reserved_slot_id) {
      // BR-WL-07: trả slot về available ngay và ghép cho người kế tiếp.
      await releaseAndRematch(client, entry.reserved_slot_id);
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  const updated = await waitingListRepository.findDetailedById(entryId);
  return { entry: updated, message: CANCEL_SUCCESS_MESSAGE };
}

// Giải phóng slot đang tạm giữ rồi ghép ngay cho người kế tiếp (BR-WL-06, BR-WL-07).
async function releaseAndRematch(client, slotId) {
  await slotRepository.findForUpdate(client, slotId);
  await slotRepository.releaseReserved(client, slotId);
  await matchSlot(client, slotId);
}

async function withTransaction(work) {
  const client = await getClient();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

// Khóa lượt chờ của chính bệnh nhân đang gọi; lượt của người khác coi như không tồn tại (R-08).
async function lockOwnEntry(client, user, id) {
  const entry = await waitingListRepository.findForUpdate(client, id);
  if (!entry || entry.patient_id !== user.patientId) {
    throw httpError(404, "Không tìm thấy lượt chờ");
  }
  return entry;
}

function offerNotAvailable() {
  return httpError(409, OFFER_NOT_AVAILABLE_MESSAGE, "OFFER_NOT_AVAILABLE");
}

// CT-07: AC-03.1, AC-03.5 — chấp nhận đề xuất.
async function acceptOffer(user, id, { type } = {}) {
  const entryId = parsePositiveId(id, "id");
  const normalizedType = type === "online" ? "online" : "in_person";

  const appointmentId = await withTransaction(async (client) => {
    const entry = await lockOwnEntry(client, user, entryId);
    if (entry.status !== "notified" || !entry.offer_valid || !entry.reserved_slot_id) {
      throw offerNotAvailable();
    }

    // AC-03.5: khóa slot rồi kiểm tra lại; slot đã bị thu hồi/đổi trạng thái thì từ chối.
    const slot = await slotRepository.findForUpdate(client, entry.reserved_slot_id);
    if (!slot || slot.status !== "reserved") throw offerNotAvailable();

    const appointment = await appointmentRepository.create(client, {
      patientId: entry.patient_id,
      slotId: slot.id,
      type: normalizedType,
    });
    await slotRepository.updateStatus(client, slot.id, "booked");
    await waitingListRepository.updateStatus(client, entryId, "accepted");
    return appointment.id;
  });

  return {
    entry: await waitingListRepository.findDetailedById(entryId),
    appointment: await appointmentRepository.findDetailedById(appointmentId),
    message: ACCEPT_SUCCESS_MESSAGE,
  };
}

// CT-07: AC-03.2 — từ chối đề xuất, slot chuyển ngay cho người kế tiếp.
async function declineOffer(user, id) {
  const entryId = parsePositiveId(id, "id");

  await withTransaction(async (client) => {
    const entry = await lockOwnEntry(client, user, entryId);
    if (entry.status !== "notified") throw offerNotAvailable();

    await waitingListRepository.updateStatus(client, entryId, "declined");
    if (entry.reserved_slot_id) await releaseAndRematch(client, entry.reserved_slot_id);
  });

  return { entry: await waitingListRepository.findDetailedById(entryId), message: DECLINE_SUCCESS_MESSAGE };
}

// T031: ghép các lượt 'waiting' còn sót với slot trống (theo thứ tự BR-WL-03).
// Trả về số lượt vừa được đề xuất.
async function matchPendingEntries() {
  let matched = 0;
  for (const id of await waitingListRepository.listWaitingIdsInPriorityOrder()) {
    const slotId = await withTransaction((client) => matchEntry(client, id));
    if (slotId) matched += 1;
  }
  return matched;
}

// CT-08: AC-03.3, BR-WL-06 — đóng các đề xuất quá 15 phút và chuyển slot cho người kế tiếp.
// Mỗi đề xuất xử lý trong một transaction riêng. Trả về số đề xuất đã đóng.
async function expireOverdueOffers() {
  let expired = 0;
  for (;;) {
    const handled = await withTransaction(async (client) => {
      const entry = await waitingListRepository.findOverdueForUpdate(client);
      if (!entry) return false;
      await waitingListRepository.updateStatus(client, entry.id, "expired");
      if (entry.reserved_slot_id) await releaseAndRematch(client, entry.reserved_slot_id);
      return true;
    });
    if (!handled) return expired;
    expired += 1;
  }
}

module.exports = {
  acceptOffer,
  declineOffer,
  expireOverdueOffers,
  matchPendingEntries,
  registerWaitingList,
  listMyWaitingList,
  listWaitingListForStaff,
  cancelWaitingList,
};

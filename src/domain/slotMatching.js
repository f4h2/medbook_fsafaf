// CT-06: ghép slot trống với danh sách chờ (US-05, US-10, US-11; AC-02.1 → AC-02.4;
// BR-WL-03, BR-WL-04, BR-WL-05).
//
// Đây là module miền dùng chung, không phải service: không mở transaction, chỉ gọi
// Repository và chạy trong transaction của nơi gọi. Nhờ vậy appointmentService,
// slotService và waitingListService cùng dùng được mà không gọi chéo nhau
// (constitution III).
const slotRepository = require("../repositories/slotRepository");
const waitingListRepository = require("../repositories/waitingListRepository");

// Q1 (RequirementClarificationLog): thời hạn phản hồi đề xuất là 15 phút.
const OFFER_MINUTES = 15;

// T032: "slot còn ở tương lai" tính theo giờ phòng khám, không theo giờ UTC của DB.
const { CLINIC_TIMEZONE } = require("../config");

/**
 * Tìm người phù hợp nhất cho slot và tạm giữ slot cho họ.
 * @returns {Promise<number|null>} id lượt chờ được đề xuất, hoặc null nếu không ghép.
 */
async function matchSlot(client, slotId) {
  const slot = await slotRepository.findForMatching(client, slotId, CLINIC_TIMEZONE);
  // Chỉ ghép slot đang trống và còn ở tương lai (US-05).
  if (!slot || slot.status !== "available" || !slot.is_future) return null;

  const candidate = await waitingListRepository.findMatchCandidate(client, slot);
  // AC-02.4: không ai phù hợp -> slot giữ 'available' để đặt tự do.
  if (!candidate) return null;

  await slotRepository.updateStatus(client, slot.id, "reserved");
  await waitingListRepository.markNotified(client, candidate.id, slot.id, OFFER_MINUTES);
  return candidate.id;
}

/**
 * T031: ghép theo lượt chờ — khi bệnh nhân vừa đăng ký (hoặc được hoàn trả lượt) mà vẫn
 * còn slot trống phù hợp, đề xuất ngay slot sớm nhất thay vì để họ nằm chờ.
 * @returns {Promise<number|null>} id slot được tạm giữ, hoặc null.
 */
async function matchEntry(client, entryId) {
  const entry = await waitingListRepository.findWaitingForMatch(client, entryId);
  if (!entry) return null;

  const slot = await slotRepository.findAvailableForEntry(client, entry, CLINIC_TIMEZONE);
  if (!slot) return null;

  await slotRepository.updateStatus(client, slot.id, "reserved");
  await waitingListRepository.markNotified(client, entry.id, slot.id, OFFER_MINUTES);
  return slot.id;
}

module.exports = { matchSlot, matchEntry, OFFER_MINUTES, CLINIC_TIMEZONE };

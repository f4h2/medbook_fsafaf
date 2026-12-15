// CT-08 / US-09, AC-03.3, BR-WL-06: quét đề xuất quá 15 phút định kỳ.
// Hạn đề xuất lưu trong DB (expires_at) nên server restart không làm mất đếm ngược (R-04).
const waitingListService = require("../services/waitingListService");

const DEFAULT_INTERVAL_MS = 60 * 1000;

function startTimeoutSweeper({ intervalMs = Number(process.env.SWEEP_INTERVAL_MS) || DEFAULT_INTERVAL_MS } = {}) {
  let running = false;

  async function tick() {
    if (running) return; // lần quét trước chưa xong thì bỏ qua lượt này
    running = true;
    try {
      const expired = await waitingListService.expireOverdueOffers();
      if (expired > 0) console.log(`Đã thu hồi ${expired} đề xuất quá hạn`);
      // R9: lượt chờ đã qua ngày muốn khám thì đóng, không để chặn đăng ký lại.
      const stale = await waitingListService.expireStaleWaitingEntries();
      if (stale > 0) console.log(`Đã đóng ${stale} lượt chờ quá ngày muốn khám`);
      // T031: lượt chờ còn sót mà đã có slot trống phù hợp.
      const matched = await waitingListService.matchPendingEntries();
      if (matched > 0) console.log(`Đã đề xuất slot cho ${matched} lượt chờ`);
    } catch (error) {
      console.error("Lỗi khi quét đề xuất quá hạn:", error);
    } finally {
      running = false;
    }
  }

  const timer = setInterval(tick, intervalMs);
  timer.unref();
  tick(); // quét ngay khi khởi động
  return timer;
}

module.exports = { startTimeoutSweeper };

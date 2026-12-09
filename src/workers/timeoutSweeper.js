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
    } catch (error) {
      console.error("Lỗi khi quét đề xuất quá hạn:", error);
    } finally {
      running = false;
    }
  }

  const timer = setInterval(tick, intervalMs);
  timer.unref();
  return timer;
}

module.exports = { startTimeoutSweeper };

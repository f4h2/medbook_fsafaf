// Múi giờ phòng khám (T032): dùng để xác định slot đã qua giờ và hiển thị giờ cho người dùng.
// Giá trị là cấu hình máy chủ, không đến từ người dùng; vẫn kiểm tra định dạng cho chắc.
const CLINIC_TIMEZONE = process.env.CLINIC_TIMEZONE || "Asia/Ho_Chi_Minh";
if (!/^[A-Za-z_]+(\/[A-Za-z_+-]+)*$/.test(CLINIC_TIMEZONE)) {
  throw new Error(`CLINIC_TIMEZONE không hợp lệ: ${CLINIC_TIMEZONE}`);
}

module.exports = { CLINIC_TIMEZONE };

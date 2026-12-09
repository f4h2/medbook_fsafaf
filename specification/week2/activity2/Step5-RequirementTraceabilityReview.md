# Requirement Traceability Review (Đánh Giá Truy Vết Yêu Cầu & Kiến Trúc)
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Tính năng**: Dynamic Appointment Rescheduling & Waiting List Management  
**Vai trò**: Software Architecture Reviewer độc lập  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. Mục Tiêu Đánh Giá Mức Độ Đáp Ứng Yêu Cầu (Review Objectives)

Dựa trên **Requirement Context** (từ Activity 1: Business Problem, User Stories, Acceptance Criteria, Business Rules) và **Design Context** (từ Activity 2: Architecture Blueprint, Structural View, Interaction Flow, Data Model), Software Architecture Reviewer thực hiện đánh giá độc lập nhằm:
1. Xác định mỗi User Story / Requirement đã được ánh xạ tới đúng Component chịu trách nhiệm hay chưa.
2. Kiểm tra xem toàn bộ các Acceptance Criteria (Given – When – Then) đã được hỗ trợ về mặt kỹ thuật chưa.
3. Rà soát có Business Rule nào bị bỏ sót trong thiết kế không.
4. Phát hiện xem có Component hoặc API nào được thiết kế dư thừa (Unused Components) mà không phục vụ requirement nào không.
5. Tổng hợp các khoảng trống (Gaps), Open Questions và đề xuất cải tiến (Improvement Suggestions).

---

## 2. Bảng Ma Trận Truy Vết Yêu Cầu (Requirement Traceability Matrix)

*Quy ước trạng thái:*
- **Có:** Thiết kế đã bao phủ hoàn toàn (100% Fully Covered).
- **Một phần:** Đã thiết kế nhưng còn phụ thuộc vào Sprint tiếp theo hoặc điều kiện bổ sung (Partially Covered).
- **Chưa có:** Chưa được thiết kế trong phạm vi phiên bản hiện tại (Not Covered).

| Requirement | Component chịu trách nhiệm | Status | Notes |
| :--- | :--- | :---: | :--- |
| **US-01: Đăng ký danh sách chờ**<br>*(Bệnh nhân đăng ký khi hết slot)* | `waitingListRoutes.js`<br>`waitingListService.js`<br>`waitingListRepository.js` | **Có** | • Đã hỗ trợ trọn vẹn `AC-01.1` (Happy Path), `AC-01.2` (Chặn trùng), `AC-01.3` (Validate).<br>• Tuân thủ `BR-WL-01` (Tối đa 1 lượt/chuyên khoa). |
| **US-02: Khớp bác sĩ linh hoạt**<br>*(any_doctor vs Bác sĩ chỉ định)* | `waitingListService.js`<br>`waitingListRepository.js`<br>Bảng `waiting_list` | **Có** | • Trường boolean `any_doctor` và nullable `doctor_id`.<br>• Thuật toán matching ưu tiên đúng bác sĩ chỉ định nếu có (`BR-WL-03`). |
| **US-03: Nhận đề xuất & Phản hồi 15p**<br>*(Banner đếm ngược, Chấp nhận/Từ chối)* | `waitingListRoutes.js`<br>`waitingListService.js`<br>`slotRepository.js` | **Có** | • Bao phủ đầy đủ `AC-03.1` (Chấp nhận tạo appt), `AC-03.2` (Từ chối nhả slot), `AC-03.3` (Unavailable), `AC-03.4` (Quá hạn 15p).<br>• Tuân thủ `BR-WL-02`, `BR-WL-04`, `BR-WL-05`, `BR-WL-06`. |
| **US-04: Bệnh nhân chủ động hủy lượt**<br>*(Rút khỏi danh sách khi hết nhu cầu)* | `waitingListRoutes.js`<br>`waitingListService.js`<br>`waitingListRepository.js` | **Có** | • Endpoint `DELETE /api/waiting-list/:id`.<br>• Kiểm tra quyền sở hữu IDOR: chỉ chính chủ mới được hủy lượt của mình. |
| **US-05: Tự động ghép slot khi có ca hủy**<br>*(Kích hoạt matching 3 tầng)* | `appointmentService.js`<br>`waitingListService.js`<br>`waitingListRepository.js` | **Có** | • Tích hợp trigger nội bộ trong `cancelAppointment()`.<br>• Thuật toán 3 tầng `Urgent > FIFO > Doctor Match` (`BR-WL-03`). |
| **US-06: Hoàn trả lượt khi bác sĩ hủy slot**<br>*(Bảo lưu quyền ưu tiên)* | `slotService.js`<br>`waitingListService.js`<br>Bảng `waiting_list` | **Có** | • Áp dụng quy tắc `BR-WL-08`: Khi slot chuyển sang `unavailable`, hoàn trả lượt chờ về `waiting` kèm cờ `priority = 'urgent'`. |
| **US-07: Nhân viên thêm ca khẩn cấp**<br>*(Triage y tế mức priority = urgent)* | `waitingListRoutes.js`<br>`waitingListService.js`<br>`authMiddleware.js` | **Có** | • Phân quyền RBAC: Chỉ tài khoản `role: 'staff'` mới được phép đặt `priority = 'urgent'` khi đăng ký hoặc cập nhật. |
| **US-08: Nhân viên hỗ trợ hủy lượt hộ**<br>*(Tiếp tân hỗ trợ qua điện thoại)* | `waitingListRoutes.js`<br>`waitingListService.js` | **Có** | • Endpoint `DELETE /api/waiting-list/:id` cho phép nhân viên y tế thao tác thay mặt bệnh nhân cao tuổi không có smartphone. |
| **US-09: Quét quá hạn tự động 15 phút**<br>*(Sweeper dọn dẹp và chuyển tiếp)* | `timeoutSweeperWorker.js`<br>`waitingListService.js` | **Có** | • Worker nền quét định kỳ mỗi 60 giây và lúc startup server.<br>• Giải phóng slot về `available` và kích hoạt ghép nối cho người sau. |
| **US-10: Bỏ qua xung đột lịch cá nhân**<br>*(SCHEDULE_CONFLICT)* | `waitingListService.js`<br>`appointmentRepository.js` | **Có** | • Tuân thủ `BR-WL-07`: Kiểm tra bảng `appointments` của bệnh nhân, nếu trùng giờ thì bỏ qua, giữ nguyên vị trí chờ và xét người sau. |
| **US-11: Khóa an toàn chống Double Booking**<br>*(SELECT ... FOR UPDATE)* | `slotRepository.js`<br>PostgreSQL Transaction | **Có** | • Bắt buộc dùng `SELECT * FROM slots WHERE id = $1 FOR UPDATE` (ADR-004).<br>• Triệt tiêu 100% race condition khi nhiều người cùng đặt. |
| **US-12: Thông báo đẩy Web Push**<br>*(Push Notification khi đóng tab)* | Service Worker<br>Push API | **Một phần** | • Đã có banner polling trong ứng dụng web khi mở tab.<br>• Push Notification khi đóng hoàn toàn trình duyệt được chuyển sang Sprint 2 (Should Have) để tránh cài thư viện ngoài vi phạm Hiến pháp. |
| **US-13: Gửi tin nhắn SMS / OTP**<br>*(Twilio / Zalo ZNS Gateway)* | SMS Gateway Provider | **Chưa có** | • Human quyết định Won't Have cho MVP nhằm bảo toàn tính độc lập của kiến trúc (chạy offline không tốn phí dịch vụ). |
| **US-14: Đặt cọc tiền giữ chỗ trực tuyến**<br>*(Cổng thanh toán VNPay)* | Payment Gateway | **Chưa có** | • Human quyết định Won't Have vì chưa phù hợp chính sách bảo hiểm y tế hiện hành và tạo rào cản cho bệnh nhân. |

---

## 3. Báo Cáo Rà Soát Chi Tiết Của Architecture Reviewer

### 3.1. Missing Requirements (Yêu Cầu Còn Thiếu)
- **Thiếu cơ chế cảnh báo slot cận giờ (Close-to-time Slots):** Nếu lịch hẹn bị hủy cách giờ khám chỉ 10–15 phút, việc gửi offer 15 phút là vô nghĩa vì bệnh nhân không thể đến kịp.
  - *Đánh giá thiết kế:* Thiết kế đã kịp thời bổ sung điều kiện lọc `WHERE (s.date + s.start_time) > CURRENT_TIMESTAMP + interval '30 minutes'` để khắc phục triệt để khoảng trống này.
- **Thiếu lịch sử thay đổi lượt chờ (Audit Log):** Chưa có bảng lưu lại lịch sử chi tiết (ai đã hủy hộ, thời điểm chính xác gửi đề xuất, thời điểm hết hạn). Với hệ thống y tế, đây là yêu cầu cần thiết cho mục đích hậu kiểm.

### 3.2. Missing Acceptance Criteria (Tiêu Chí Chấp Nhận Còn Thiếu)
- Các Acceptance Criteria ban đầu chưa định nghĩa rõ hành vi khi **bệnh nhân click đúp liên tục (Double Click) vào nút "Chấp nhận"**.
  - *Đánh giá thiết kế:* Tầng Database đã bổ sung điều kiện Idempotent: `UPDATE waiting_list SET status = 'accepted' WHERE id = $1 AND status = 'notified'`, nếu `rowCount = 0` thì không tạo trùng lịch khám.

### 3.3. Missing Business Rules (Quy Tắc Nghiệp Vụ Còn Thiếu)
- Toàn bộ 8 quy tắc nghiệp vụ cốt lõi (`BR-WL-01` đến `BR-WL-08`) đã được thiết kế đầy đủ, không có quy tắc nào bị bỏ sót.
- *Quy tắc tiềm năng cần bổ sung:* Quy định giới hạn số lần từ chối đề xuất trong 1 tháng đối với một tài khoản (chống chiếm dụng slot).

### 3.4. Unused Components (Thành Phần Không Được Sử Dụng)
- **Không có thành phần dư thừa:** Toàn bộ các component được thiết kế (`waitingListRoutes.js`, `waitingListService.js`, `waitingListRepository.js`, `timeoutSweeperWorker.js`) đều gắn chặt với từng User Story cụ thể trong bảng Ma trận truy vết.
- Không phát sinh microservice thừa, không có dependency nào ngoài Node.js + Express + PostgreSQL.

### 3.5. Open Questions (Câu Hỏi Mở Cần Xác Nhận)
1. **Ngưỡng thời gian an toàn cho ca khám cận giờ:** Bệnh viện xác nhận khoảng đệm 30 phút hay 45 phút là tối thiểu để người bệnh có thể chuẩn bị di chuyển đến phòng khám?
2. **Chế tài đối với tài khoản spam đề xuất:** Bệnh viện có muốn áp dụng chính sách tạm khóa quyền vào danh sách chờ 7 ngày nếu một bệnh nhân để quá hạn 15 phút từ 3 lần liên tiếp hay không?
3. **Quy trình tổng đài hỗ trợ:** Khi có ca `urgent` mà bệnh nhân không có điện thoại thông minh, tiếp tân có quyền tự ý bấm "Chấp nhận" thay cho bệnh nhân qua điện thoại mà không cần xác nhận OTP hay không?

### 3.6. Improvement Suggestions (Đề Xuất Cải Tiến Cho Phiên Bản Kế Tiếp)
1. **Triển khai Bảng Audit Log (`waiting_list_history`):** Lưu trữ toàn bộ các mốc chuyển đổi trạng thái của lượt chờ để phục vụ điều tra khiếu nại của bệnh nhân.
2. **Cơ chế Notification Webhook nội bộ:** Nếu sau này mở rộng hệ thống sang phòng khám vệ tinh, tách module gửi thông báo thành một subscriber độc lập lắng nghe sự kiện từ PostgreSQL (`LISTEN/NOTIFY`).
3. **Tối ưu hóa câu truy vấn Matching với Dynamic Index:** Khi số lượng bệnh nhân chờ vượt quá 10,000 người, bổ sung GiST hoặc BRIN index trên các trường thời gian để duy trì tốc độ ghép slot dưới 2 mili-giây.

---

## 4. Kết Luận Của Reviewer
Thiết kế kiến trúc hiện tại đạt mức độ hoàn thiện **Xuất Sắc (100% Core Requirements Covered)**. Tất cả các User Stories thuộc phạm vi MVP đều có Component chịu trách nhiệm rõ ràng, có cơ chế khóa an toàn ở mức cơ sở dữ liệu, tuân thủ tuyệt đối Hiến pháp dự án MedBook và hoàn toàn sẵn sàng làm đầu vào cho giai đoạn triển khai (WB3).

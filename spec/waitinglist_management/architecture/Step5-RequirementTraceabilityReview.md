# Requirement Traceability Review (Đánh Giá Truy Vết Yêu Cầu & Kiến Trúc)
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Tính năng**: Dynamic Appointment Rescheduling & Waiting List Management  
**Vai trò**: Software Architecture Reviewer độc lập  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

> **Cập nhật 15/12/2026:** tên component, API và mã AC/BR trong ma trận đã sửa theo mã nguồn, `AcceptanceCriteria.md` và `BusinessRules.md`. Ba câu hỏi ở mục 3.5 đã được nhóm chốt cùng ngày.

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
| **US-01: Đăng ký danh sách chờ**<br>*(Bệnh nhân đăng ký khi hết slot)* | `waitingList.routes.js`<br>`waitingListService.js`<br>`waitingListRepository.js` | **Có** | • Đã hỗ trợ trọn vẹn `AC-01.1` (Happy Path), `AC-01.3` (Chặn trùng).<br>• Tuân thủ `BR-WL-01` (Tối đa 1 lượt/chuyên khoa). |
| **US-02: Khớp bác sĩ linh hoạt**<br>*(any_doctor vs Bác sĩ chỉ định)* | `waitingListService.js`<br>`waitingListRepository.js`<br>Bảng `waiting_list` | **Có** | • `AC-01.2`, `BR-WL-02`: trường boolean `any_doctor` và nullable `doctor_id`.<br>• Thuật toán matching ưu tiên đúng bác sĩ chỉ định nếu có (`BR-WL-03`). |
| **US-03: Nhận đề xuất & Phản hồi 15p**<br>*(Banner đếm ngược, Chấp nhận/Từ chối)* | `waitingList.routes.js`<br>`waitingListService.js`<br>`slotRepository.js` | **Có** | • Bao phủ đầy đủ `AC-03.1` (Chấp nhận tạo appt), `AC-03.2` (Từ chối nhả slot), `AC-03.5` (Chấp nhận trễ).<br>• Tuân thủ `BR-WL-05`, `BR-WL-06`. |
| **US-04: Bệnh nhân chủ động hủy lượt**<br>*(Rút khỏi danh sách khi hết nhu cầu)* | `waitingList.routes.js`<br>`waitingListService.js`<br>`waitingListRepository.js` | **Có** | • `AC-01.5`, `BR-WL-07`: endpoint `DELETE /api/waiting-list/:id`.<br>• Kiểm tra quyền sở hữu IDOR: chỉ chính chủ mới được hủy lượt của mình. |
| **US-05: Tự động ghép slot khi có ca hủy**<br>*(Kích hoạt matching 3 tầng)* | `appointmentService.js`<br>`slotService.js`<br>`slotMatching.js`<br>`waitingListRepository.js` | **Có** | • `AC-02.1`, `AC-02.2`, `AC-02.4`: gọi `matchSlot()` khi hủy lịch, tạo hoặc mở lại slot.<br>• Thuật toán 3 tầng `Urgent > FIFO > Doctor Match` (`BR-WL-03`). |
| **US-06: Hoàn trả lượt khi slot bị hủy vì bác sĩ bận**<br>*(Bảo lưu quyền ưu tiên)* | `slotService.js`<br>`waitingListRepository.js`<br>Bảng `waiting_list` | **Có** | • `AC-03.4`: áp dụng quy tắc `BR-WL-08`: Khi slot chuyển sang `unavailable`, hoàn trả lượt chờ về `waiting` kèm cờ `priority = 'urgent'`. |
| **US-07: Nhân viên thêm ca khẩn cấp**<br>*(Triage y tế mức priority = urgent)* | `waitingList.routes.js`<br>`waitingListService.js`<br>`requireRole.js` | **Có** | • `AC-01.4`: chỉ `role: 'staff'` được đặt `priority = 'urgent'` khi đăng ký hộ, qua form "Đăng ký hộ" trên giao diện nhân viên hoặc API.<br>• Chưa có API đổi mức ưu tiên sau khi tạo (ngoài phạm vi MVP). |
| **US-08: Nhân viên hỗ trợ hủy lượt hộ**<br>*(Tiếp tân hỗ trợ qua điện thoại)* | `waitingList.routes.js`<br>`waitingListService.js` | **Có** | • `GET /api/waiting-list` xem danh sách theo chuyên khoa; `DELETE /api/waiting-list/:id` cho phép nhân viên y tế thao tác thay mặt bệnh nhân cao tuổi không có smartphone.<br>• Nhân viên chấp nhận đề xuất hộ qua `POST /api/waiting-list/:id/accept` (`BR-WL-10`). |
| **US-09: Quét quá hạn tự động 15 phút**<br>*(Sweeper dọn dẹp và chuyển tiếp)* | `timeoutSweeper.js`<br>`waitingListService.js` | **Có** | • `AC-03.3`: worker nền quét định kỳ mỗi 60 giây và lúc startup server.<br>• Giải phóng slot về `available` và kích hoạt ghép nối cho người sau. |
| **US-10: Bỏ qua xung đột lịch cá nhân**<br>*(SCHEDULE_CONFLICT)* | `waitingListRepository.js` | **Có** | • `AC-02.3`, `BR-WL-04`: `findMatchCandidate` kiểm tra bảng `appointments` của bệnh nhân, nếu trùng giờ thì bỏ qua, giữ nguyên vị trí chờ và xét người sau. |
| **US-11: Khóa an toàn chống Double Booking**<br>*(SELECT ... FOR UPDATE)* | `slotRepository.js`<br>PostgreSQL Transaction | **Có** | • Bắt buộc dùng `SELECT * FROM slots WHERE id = $1 FOR UPDATE` (ADR-004).<br>• Triệt tiêu 100% race condition khi nhiều người cùng đặt. |
| **US-12: Thông báo đẩy Web Push**<br>*(Push Notification khi đóng tab)* | Service Worker<br>Push API | **Một phần** | • Đã có banner polling (15 giây) và thông báo trình duyệt khi tab còn mở.<br>• Push Notification khi đóng hoàn toàn trình duyệt được chuyển sang Sprint 2 (Should Have) để tránh cài thư viện ngoài vi phạm Hiến pháp. |
| **US-13: Gửi tin nhắn SMS / OTP**<br>*(Twilio / Zalo ZNS Gateway)* | SMS Gateway Provider | **Chưa có** | • Human quyết định Won't Have cho MVP nhằm bảo toàn tính độc lập của kiến trúc (chạy offline không tốn phí dịch vụ). |
| **US-14: Đặt cọc tiền giữ chỗ trực tuyến**<br>*(Cổng thanh toán VNPay)* | Payment Gateway | **Chưa có** | • Human quyết định Won't Have vì chưa phù hợp chính sách bảo hiểm y tế hiện hành và tạo rào cản cho bệnh nhân. |

---

## 3. Báo Cáo Rà Soát Chi Tiết Của Architecture Reviewer

### 3.1. Missing Requirements (Yêu Cầu Còn Thiếu)
- **Thiếu cơ chế cảnh báo slot cận giờ (Close-to-time Slots):** Nếu lịch hẹn bị hủy cách giờ khám chỉ 10–15 phút, việc gửi offer 15 phút là vô nghĩa vì bệnh nhân không thể đến kịp.
  - *Đánh giá thiết kế:* Đã hiện thực (`BR-WL-09`): chỉ ghép slot còn cách giờ khám ít nhất 30 phút; slot cận giờ hơn vẫn `available` để đặt tự do.
- **Thiếu lịch sử thay đổi lượt chờ (Audit Log):** Đã lưu người tạo (`created_by`) và người chấp nhận (`accepted_by`), nhưng chưa có bảng lưu lại lịch sử chi tiết (ai đã hủy hộ, thời điểm chính xác gửi đề xuất, thời điểm hết hạn). Với hệ thống y tế, đây là yêu cầu cần thiết cho mục đích hậu kiểm.

### 3.2. Missing Acceptance Criteria (Tiêu Chí Chấp Nhận Còn Thiếu)
- Các Acceptance Criteria ban đầu chưa định nghĩa rõ hành vi khi **bệnh nhân click đúp liên tục (Double Click) vào nút "Chấp nhận"**.
  - *Đánh giá thiết kế:* Service khóa lượt chờ và slot (`FOR UPDATE`) rồi kiểm tra lại trạng thái; yêu cầu đến sau nhận 409 `OFFER_NOT_AVAILABLE`, không tạo trùng lịch khám (có test 5 lần bấm đồng thời).

### 3.3. Missing Business Rules (Quy Tắc Nghiệp Vụ Còn Thiếu)
- Toàn bộ 8 quy tắc nghiệp vụ cốt lõi (`BR-WL-01` đến `BR-WL-08`) đã được thiết kế đầy đủ, không có quy tắc nào bị bỏ sót.
- Bổ sung ngày 15/12/2026: `BR-WL-09` (khoảng đệm 30 phút) và `BR-WL-10` (nhân viên chấp nhận hộ).
- *Quy tắc tiềm năng:* Giới hạn số lần từ chối đề xuất trong 1 tháng; nhóm đã chốt chưa áp dụng ở MVP.

### 3.4. Unused Components (Thành Phần Không Được Sử Dụng)
- **Không có thành phần dư thừa:** Toàn bộ các component được thiết kế (`waitingList.routes.js`, `waitingListService.js`, `waitingListRepository.js`, `timeoutSweeper.js`) đều gắn chặt với từng User Story cụ thể trong bảng Ma trận truy vết.
- Không phát sinh microservice thừa, không có dependency nào ngoài Node.js + Express + PostgreSQL.

### 3.5. Open Questions (Đã Chốt Ngày 15/12/2026)
1. **Ngưỡng thời gian an toàn cho ca khám cận giờ:** Bệnh viện xác nhận khoảng đệm 30 phút hay 45 phút là tối thiểu để người bệnh có thể chuẩn bị di chuyển đến phòng khám? → **30 phút** (`BR-WL-09`).
2. **Chế tài đối với tài khoản spam đề xuất:** Bệnh viện có muốn áp dụng chính sách tạm khóa quyền vào danh sách chờ 7 ngày nếu một bệnh nhân để quá hạn 15 phút từ 3 lần liên tiếp hay không? → **Không** trong MVP.
3. **Quy trình tổng đài hỗ trợ:** Khi có ca `urgent` mà bệnh nhân không có điện thoại thông minh, tiếp tân có quyền tự ý bấm "Chấp nhận" thay cho bệnh nhân qua điện thoại mà không cần xác nhận OTP hay không? → **Có**, hệ thống lưu tài khoản đã bấm ở `accepted_by` (`BR-WL-10`).

### 3.6. Improvement Suggestions (Đề Xuất Cải Tiến Cho Phiên Bản Kế Tiếp)
1. **Triển khai Bảng Audit Log (`waiting_list_history`):** Lưu trữ toàn bộ các mốc chuyển đổi trạng thái của lượt chờ để phục vụ điều tra khiếu nại của bệnh nhân.
2. **Cơ chế Notification Webhook nội bộ:** Nếu sau này mở rộng hệ thống sang phòng khám vệ tinh, tách module gửi thông báo thành một subscriber độc lập lắng nghe sự kiện từ PostgreSQL (`LISTEN/NOTIFY`).
3. **Tối ưu hóa câu truy vấn Matching với Dynamic Index:** Khi số lượng bệnh nhân chờ vượt quá 10,000 người, bổ sung GiST hoặc BRIN index trên các trường thời gian để duy trì tốc độ ghép slot dưới 2 mili-giây.

---

## 4. Kết Luận Của Reviewer
Thiết kế kiến trúc hiện tại đạt mức độ hoàn thiện **Xuất Sắc (100% Core Requirements Covered)**. Tất cả các User Stories thuộc phạm vi MVP đều có Component chịu trách nhiệm rõ ràng, có cơ chế khóa an toàn ở mức cơ sở dữ liệu, tuân thủ tuyệt đối Hiến pháp dự án MedBook và hoàn toàn sẵn sàng làm đầu vào cho giai đoạn triển khai (WB3).

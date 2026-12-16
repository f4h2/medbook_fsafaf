# Acceptance Criteria: Dynamic Appointment Rescheduling & Waiting List Management
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Vai trò**: Senior Business Analyst  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. NGUYÊN TẮC THIẾT KẾ ACCEPTANCE CRITERIA
- **Cấu trúc chuẩn Given – When – Then:**
  - **Given:** Tiền điều kiện của hệ thống và người dùng trước khi hành động xảy ra.
  - **When:** Hành vi hoặc sự kiện do người dùng hoặc tiến trình hệ thống kích hoạt.
  - **Then:** Kết quả quan sát được, trạng thái dữ liệu thay đổi và phản hồi của hệ thống.
- **Bao phủ toàn diện:** Happy Path, Luồng thay thế (Alternative), Ngoại lệ (Exception), Quá hạn (Timeout) và Xung đột (Conflict).
- **Tuân thủ Business Rules đã xác nhận:** Bám sát `BR-WL-01` đến `BR-WL-08` từ Requirement Clarification Log.

---

## 2. ACCEPTANCE CRITERIA THEO USER STORY

### BẢNG 1: USER STORY ID: US-01 (ĐĂNG KÝ VÀO DANH SÁCH CHỜ)
*User Story: Là Bệnh nhân, tôi muốn đăng ký vào danh sách chờ khi chuyên khoa hoặc bác sĩ đã hết slot khám trống, để có cơ hội nhận được thông báo khám sớm mà không phải canh lịch thủ công.*

| AC ID | Loại tình huống | Given (Tiền điều kiện) | When (Hành động kích hoạt) | Then (Kết quả kỳ vọng) |
| :---: | :---: | :--- | :--- | :--- |
| **AC-01.1** | **Happy Path** | Bệnh nhân đã đăng nhập vào hệ thống MedBook, chuyên khoa Tim mạch không còn bất kỳ khung giờ khám trống nào trong ngày. | Bệnh nhân chọn chuyên khoa Tim mạch và bấm "Đăng ký danh sách chờ" với tùy chọn bất kỳ bác sĩ nào (`any_doctor = true`). | Hệ thống tạo một bản ghi mới trong bảng `waiting_list` với trạng thái `waiting`, mức ưu tiên `normal`, ghi nhận thời điểm đăng ký (`created_at = now()`), và hiển thị thông báo thành công: *"Đã đăng ký danh sách chờ thành công"*. |
| **AC-01.2** | **Alternative** | Bệnh nhân muốn khám đúng một bác sĩ quen thuộc (Bác sĩ Nguyễn Văn Hùng) thuộc chuyên khoa Tim mạch. | Bệnh nhân chọn Bác sĩ Hùng và tick vào tùy chọn "Chỉ khám đúng bác sĩ này" (`any_doctor = false`) rồi gửi đăng ký. | Hệ thống lưu lượt chờ với `doctor_id = 2`, `any_doctor = false`, trạng thái `waiting`, và chỉ ghép nối khi chính Bác sĩ Hùng có slot trống (`BR-WL-02`). |
| **AC-01.3** | **Exception** | Bệnh nhân đang có một lượt chờ ở trạng thái `waiting` cho chuyên khoa Tim mạch. | Bệnh nhân cố gắng gửi tiếp một yêu cầu đăng ký chờ khác vào chuyên khoa Tim mạch. | Hệ thống từ chối yêu cầu, chặn vi phạm ràng buộc duy nhất (`uq_patient_active_waiting`), trả về mã lỗi `ALREADY_IN_WAITING_LIST` kèm thông báo: *"Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này"* (`BR-WL-01`). |
| **AC-01.4** | **Alternative (Staff)** | Nhân viên y tế (`role: staff`) đang tiếp nhận một ca bệnh cần can thiệp y tế gấp tại quầy tiếp tân. | Nhân viên y tế đăng ký danh sách chờ thay cho bệnh nhân và đánh dấu mức ưu tiên `urgent`. | Hệ thống ghi nhận lượt chờ với `priority = 'urgent'`, lưu mã nhân viên tạo yêu cầu, và đưa vào nhóm ưu tiên cao nhất của hàng đợi (`BR-WL-03`). |
| **AC-01.5** | **Alternative (Cancel)** | Bệnh nhân đang có lượt chờ ở trạng thái `waiting` nhưng quyết định đi khám tại cơ sở y tế khác. | Bệnh nhân bấm nút "Hủy lượt chờ" trên giao diện danh sách chờ cá nhân. | Hệ thống cập nhật trạng thái lượt chờ thành `cancelled`, hiển thị thông báo hủy thành công, và không còn xét lượt này khi có slot trống (`BR-WL-07`). |

---

### BẢNG 2: USER STORY ID: US-02 (TỰ ĐỘNG GHÉP NỐI & TẠM GIỮ SLOT)
*User Story: Là Hệ thống MedBook, tôi muốn tự động tìm kiếm ứng viên phù hợp nhất theo thuật toán ưu tiên 3 tầng khi có slot trống, để tạm giữ slot ở trạng thái `reserved` và gửi đề xuất cho bệnh nhân với thời hạn 15 phút.*

| AC ID | Loại tình huống | Given (Tiền điều kiện) | When (Hành động kích hoạt) | Then (Kết quả kỳ vọng) |
| :---: | :---: | :--- | :--- | :--- |
| **AC-02.1** | **Happy Path** | Khung giờ khám 09:00 sáng mai của Bác sĩ Hùng vừa được giải phóng thành trạng thái trống (`available`), và có 3 bệnh nhân đang chờ khoa Tim mạch (Bệnh nhân An mức `normal` chờ từ 08:00, Bệnh nhân Bình mức `urgent` chờ từ 08:30). | Hệ thống kích hoạt tiến trình ghép nối tự động khi slot chuyển sang `available`. | Hệ thống chọn trúng Bệnh nhân Bình (ưu tiên Bậc 1: `urgent` trước `normal`), chuyển `slots.status` sang `reserved`, chuyển lượt chờ của Bình sang `notified`, ghi nhận `expires_at = now() + interval '15 minutes'` (`BR-WL-03`, `BR-WL-05`). |
| **AC-02.2** | **Alternative (FIFO)** | Có 2 bệnh nhân cùng có mức ưu tiên `normal` đang chờ chuyên khoa Tim mạch, cùng chấp nhận bác sĩ bất kỳ hoặc cùng chỉ định bác sĩ của slot (Bệnh nhân C chờ lúc 08:00, Bệnh nhân D chờ lúc 08:15). | Một slot khám Tim mạch khả dụng được nhả ra và tiến trình ghép nối kích hoạt. | Hệ thống chọn Bệnh nhân C (ưu tiên Bậc 3: FIFO theo `created_at ASC`), chuyển slot sang `reserved` cho Bệnh nhân C trong 15 phút. |
| **AC-02.3** | **Conflict (Trùng lịch)** | Bệnh nhân đứng đầu danh sách chờ khoa Tim mạch đã có một lịch hẹn khám đã xác nhận (`booked`) ở khoa Tiêu hóa vào đúng khung giờ 09:00 sáng mai. | Hệ thống đối chiếu điều kiện ghép nối trước khi gửi đề xuất. | Hệ thống phát hiện xung đột lịch (`SCHEDULE_CONFLICT`), tự động bỏ qua bệnh nhân này (giữ nguyên trạng thái `waiting` của họ) và chọn ứng viên phù hợp kế tiếp trong danh sách chờ (`BR-WL-04`). |
| **AC-02.4** | **Exception (Empty List)** | Một slot khám trở nên trống do hủy lịch, nhưng tại thời điểm đó danh sách chờ của chuyên khoa đó rỗng (không có ai chờ). | Tiến trình ghép nối quét qua danh sách chờ. | Hệ thống giữ nguyên trạng thái slot là `available` trên giao diện công khai để người dùng bình thường có thể đặt khám tự do. |

> **Ghi chú 16/12/2026 (Q18, BR-WL-03):** Bậc 2 là khớp đích danh bác sĩ, đứng trước FIFO. Nếu D chỉ định đúng bác sĩ của slot còn C chọn bác sĩ bất kỳ thì hệ thống chọn D dù D chờ sau; ca `urgent` vẫn đứng trước cả hai.

---

### BẢNG 3: USER STORY ID: US-03 (PHẢN HỒI ĐỀ XUẤT HOẶC QUÁ HẠN 15 PHÚT)
*User Story: Là Bệnh nhân nhận được đề xuất slot trống, tôi muốn chủ động bấm "Chấp nhận" để tạo lịch khám hoặc "Từ chối" để nhường lượt, để xác nhận lịch khám kịp thời hoặc tự động chuyển tiếp cho người khác nếu quá hạn 15 phút.*

| AC ID | Loại tình huống | Given (Tiền điều kiện) | When (Hành động kích hoạt) | Then (Kết quả kỳ vọng) |
| :---: | :---: | :--- | :--- | :--- |
| **AC-03.1** | **Happy Path** | Bệnh nhân đang có một đề xuất slot ở trạng thái `notified` và thời gian đếm ngược còn hiệu lực (chưa quá 15 phút). | Bệnh nhân bấm nút **"Chấp nhận"** trên Web Banner và chọn hình thức khám trực tiếp (`in_person`). | Hệ thống thực thi trong một Database Transaction: tạo bản ghi mới trong bảng `appointments` (`status = 'booked'`), chuyển `slots.status` sang `booked`, cập nhật `waiting_list.status = 'accepted'`, và hiển thị thông báo đặt lịch thành công (`BR-WL-05`). |
| **AC-03.2** | **Alternative (Từ chối)** | Bệnh nhân nhận đề xuất slot ở trạng thái `notified` nhưng khung giờ đó không thuận tiện cho lịch trình cá nhân. | Bệnh nhân bấm nút **"Từ chối"** trên Web Banner trong vòng 15 phút. | Hệ thống cập nhật `waiting_list.status = 'declined'`, giải phóng slot từ `reserved` về lại `available`, và **ngay lập tức kích hoạt bộ ghép nối slot này cho ứng viên tiếp theo** trong hàng đợi (`BR-WL-06`). |
| **AC-03.3** | **Timeout (Quá hạn 15p)** | Bệnh nhân nhận đề xuất slot ở trạng thái `notified` nhưng không phản hồi (không bấm Chấp nhận hay Từ chối) sau 15 phút (`expires_at < now()`). | Worker quét quá hạn nền (`TimeoutSweeperWorker`) thực hiện chu kỳ quét định kỳ. | Hệ thống cập nhật `waiting_list.status = 'expired'`, giải phóng slot về `available`, và **tự động kích hoạt ghép nối slot này cho bệnh nhân phù hợp tiếp theo** trong danh sách chờ (`BR-WL-06`). |
| **AC-03.4** | **Exception (Slot bị hủy)** | Slot khám đang ở trạng thái `reserved` chờ bệnh nhân phản hồi, nhưng bác sĩ có ca mổ cấp cứu đột xuất nên nhân viên y tế thao tác hủy ca khám. | Nhân viên y tế dùng quyền `staff` hủy slot khám. | Hệ thống chuyển slot thành `unavailable`, hủy đề xuất hiện tại, và **tự động hoàn trả lượt chờ của bệnh nhân về trạng thái `waiting` với mức ưu tiên cao** để tiếp tục được ưu tiên ở slot kế tiếp (`BR-WL-08`). |
| **AC-03.5** | **Conflict (Chấp nhận trễ)** | Đề xuất vừa hết hạn 15 phút (hoặc slot vừa bị nhân viên hủy vì bác sĩ bận đột xuất), nhưng bệnh nhân vẫn cố bấm "Chấp nhận" trên trình duyệt. | Yêu cầu chấp nhận gửi tới máy chủ sau khi slot đã bị thu hồi hoặc đổi trạng thái. | Hệ thống mở transaction với khóa dòng `SELECT ... FOR UPDATE`, phát hiện slot không còn ở trạng thái `reserved` hợp lệ, từ chối giao dịch và trả về mã lỗi `409 Conflict`: *"Đề xuất đã hết hạn hoặc không còn khả dụng"*, không làm sai lệch dữ liệu. |

### GHI CHÚ ĐỐI CHIẾU (15/12/2026)
Nội dung AC ở trên giữ nguyên. Các điểm cần biết khi đọc cùng tài liệu khác và mã nguồn:
- **Mã US:** Bảng 2 ghi "US-02" nhưng theo `UserStories.md`, tự động ghép nối là **US-05** (kèm US-10, US-11); US-02 là chọn bác sĩ, ứng với AC-01.2. Tương tự, AC-01.4 thuộc US-07, AC-01.5 thuộc US-04, AC-03.3 thuộc US-09, AC-03.4 thuộc US-06. Mã AC không đổi.
- **AC-01.1:** lượt chờ ở trạng thái `waiting` khi chuyên khoa đã hết slot trống trong ngày muốn khám. Nếu còn slot phù hợp, đăng ký bị từ chối `409 SLOTS_AVAILABLE` và bệnh nhân đặt lịch trực tiếp (`BR-WL-12`, Q16, chốt 15/12/2026 theo week4; thay quyết định 09/12/2026 là "đề xuất ngay").
- **AC-01.6 (bổ sung theo week4):** còn ít nhất một slot `available` chưa qua giờ trong ngày muốn khám, đúng chuyên khoa (hoặc bác sĩ chỉ định) thì từ chối đăng ký chờ (`BR-WL-12`).
- **AC-01.7 (bổ sung theo week4):** bệnh nhân tự gửi `priority = urgent` thì bị từ chối `403 Forbidden` và không tạo lượt chờ (`BR-WL-13`, Q17); trước đây hệ thống ghi đè thành `normal`.
- **AC-01.2:** "Bác sĩ Hùng, `doctor_id = 2`" là ví dụ minh họa; trong dữ liệu mẫu, bác sĩ Tim mạch là BS. Phạm Mạnh Hùng, `doctor_id = 1`.
- **AC-02.1, AC-02.2:** chỉ ghép slot còn cách giờ khám ít nhất 30 phút (`BR-WL-09`, chốt 15/12/2026).
- **AC-03.1:** nhân viên cũng được chấp nhận hộ khi bệnh nhân đồng ý qua điện thoại; lịch hẹn thuộc về bệnh nhân (`BR-WL-10`, chốt 15/12/2026).
- **AC-01.1, AC-01.2, AC-01.4, AC-02.x:** khi đăng ký, bệnh nhân (hoặc nhân viên đăng ký hộ) còn phải chọn **ngày muốn khám** (`desiredDate`); chỉ ghép slot đúng ngày đó (`BR-WL-11`, chốt 15/12/2026).
- **AC-03.3:** tiến trình quét quá hạn trong mã nguồn là `src/workers/timeoutSweeper.js`.

---

## 3. HUMAN CHECKPOINT REVIEW
- ✅ **Khả năng kiểm thử và quan sát:** Toàn bộ các tiêu chí (AC) đều có thể được tự động hóa thành Integration Test (Node.js Test Runner) hoặc kiểm thử thủ công qua API / Web UI.
- ✅ **Định lượng và không mơ hồ:** Thời gian được định lượng rõ ràng là 15 phút (`expires_at = now() + interval '15 minutes'`), thứ tự ưu tiên 3 tầng rõ ràng.
- ✅ **Nhất quán với User Story & Business Rules:** 100% các nhánh rẽ đều đối chiếu chính xác với các quy tắc nghiệp vụ `BR-WL-01` đến `BR-WL-08`.
- ✅ **Bao phủ đầy đủ 5 loại tình huống đề bài yêu cầu:**
  1. *Happy Path:* Chấp nhận đề xuất tạo lịch khám thành công (`AC-03.1`).
  2. *Alternative Flow:* Bệnh nhân chủ động bấm Từ chối nhường lượt (`AC-03.2`).
  3. *Exception Flow:* Bác sĩ bận đột xuất hủy slot đang `reserved` (`AC-03.4`).
  4. *Timeout:* Quá hạn 15 phút tự động thu hồi và chuyển người sau (`AC-03.3`).
  5. *Conflict:* Bấm chấp nhận khi đề xuất vừa hết hạn hoặc bị hủy (`AC-03.5`).
- 🏁 **Phê duyệt:** Bộ Acceptance Criteria chính thức được phê duyệt, đạt chuẩn chất lượng làm đầu vào cho giai đoạn **Architecture Design (Activity 2)** và **Lập trình kiểm thử (WB3)**.

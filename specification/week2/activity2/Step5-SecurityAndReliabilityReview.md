# Step 5: Security & Reliability Review (Đánh Giá Bảo Mật & Độ Tin Cậy)
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Tính năng**: Dynamic Appointment Rescheduling & Waiting List Management  
**Vai trò**: Software Architect & Security/Reliability Reviewer  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. Bảng Tổng Hợp Rủi Ro Hàng Đầu (Top Risk Review)

*Bảng tổng hợp rủi ro trọng tâm, bao gồm 3 tình huống bắt buộc và các rủi ro hệ thống then chốt theo đúng biểu mẫu:*

| Tình huống rủi ro | Tác động | Mitigation đề xuất (Biện pháp giảm thiểu) | Human cần quyết định? |
| :--- | :--- | :--- | :---: |
| **1. Hai bệnh nhân chấp nhận cùng một slot gần như đồng thời** *(Tình huống bắt buộc 1)* | Xảy ra tranh chấp đồng thời (Race Condition), dẫn đến lỗi nghiêm trọng: **Đúng 1 slot bị đặt trùng cho 2 bệnh nhân (Double Booking)**, gây xung đột lịch khám tại phòng khám. | Bọc toàn bộ logic kiểm tra và đổi trạng thái trong một Database Transaction có khóa dòng cưỡng bức: **`SELECT * FROM slots WHERE id = $1 FOR UPDATE`** (tuân thủ ADR-004). Tiến trình đến trước sẽ cập nhật slot thành `booked` và tạo lịch hẹn. Tiến trình đến sau đọc được trạng thái đã đổi sẽ bị từ chối an toàn với mã lỗi HTTP `409 Conflict: "Đề xuất không còn khả dụng hoặc đã có người khác xác nhận"`. | **Đã duyệt (Phê duyệt áp dụng khóa dòng cấp độ Database)** |
| **2. Notification gửi thất bại nhưng offer vẫn đang đếm thời gian** *(Tình huống bắt buộc 2)* | Bệnh nhân không nhìn thấy đề xuất do đóng tab hoặc mất mạng, trong khi mốc 15 phút vẫn trôi qua. Khiến bệnh nhân mất lượt chờ oan uổng và khiếu nại dịch vụ. | 1. **Cơ chế Polling kết hợp Web Banner:** Khi bệnh nhân mở tab MedBook, giao diện gọi `GET /api/waiting-list/my` mỗi 10 giây để lấy trạng thái mới nhất.<br>2. **Màn hình tiếp tân y tế (Staff Dashboard):** Cung cấp danh sách các lượt chờ đang ở trạng thái `notified` để nhân viên tiếp tân có thể gọi điện trực tiếp hỗ trợ bệnh nhân cao tuổi.<br>3. **Ghi nhận thời gian khách quan:** Mốc `notified_at` và `expires_at` lưu trực tiếp trên Server PostgreSQL, không phụ thuộc client. | **Cần xác nhận (Chốt chính sách có cho phép gọi điện thoại nhắc bệnh nhân hay không)** |
| **3. Bệnh nhân chấp nhận offer sau khi offer đã hết hạn** *(Tình huống bắt buộc 3)* | Bệnh nhân gửi request `POST /accept` vào phút thứ 16 (do trễ mạng hoặc cố tình gửi muộn). Nếu không kiểm tra chặt chẽ, hệ thống có thể tạo lịch khám đè lên slot đã được chuyển tiếp cho người khác. | Kiểm tra điều kiện thời gian trực tiếp trong câu lệnh SQL cập nhật trạng thái có khóa dòng:<br>`UPDATE waiting_list SET status = 'accepted' WHERE id = $1 AND status = 'notified' AND expires_at > CURRENT_TIMESTAMP;`<br>Nếu không có dòng nào được cập nhật (`rowCount = 0`), lập tức `ROLLBACK` và trả về lỗi `409 Conflict: "Đề xuất đã hết thời hạn phản hồi 15 phút"`. Đồng thời tiến trình `timeoutSweeperWorker` chạy ngầm mỗi 60s để dọn dẹp các slot quá hạn. | **Đã duyệt (Thống nhất dùng đồng hồ máy chủ cơ sở dữ liệu làm chuẩn đo lường)** |
| **4. Tấn công giả mạo quyền sở hữu (IDOR) để xem/hủy lượt của người khác** | Người dùng thay đổi tham số ID trên URL để xem thông tin bệnh án hoặc hủy lượt chờ của người khác trái phép, vi phạm quyền riêng tư y tế. | Kiểm tra quyền sở hữu bắt buộc tại tầng Service (`waitingListService.js`): Bệnh nhân chỉ được xem, chấp nhận hoặc hủy lượt chờ nếu `waiting_list.patient_id == req.user.id`. Chỉ tài khoản có `role: 'staff'` mới được phép thao tác thay mặt bệnh nhân. | **Đã duyệt (Bắt buộc kiểm tra quyền sở hữu tại Service layer)** |
| **5. Bác sĩ hủy slot đột xuất khi slot đang tạm khóa đề xuất** | Slot khám bị bác sĩ chặn do ca cấp cứu khi bệnh nhân đang xem xét đề xuất. Nếu bệnh nhân bấm đồng ý sẽ bị báo lỗi không rõ nguyên nhân. | Áp dụng quy tắc `BR-WL-08`: Khi bác sĩ chuyển slot sang `unavailable`, hệ thống tự động hủy đề xuất hiện tại và **hoàn trả lượt chờ của bệnh nhân về trạng thái `waiting` với mức ưu tiên cao (`priority = 'urgent'`)** để được ưu tiên ghép ở slot tiếp theo. | **Đã duyệt (Bảo vệ quyền lợi bệnh nhân và tính nhân văn y tế)** |

---

## 2. Đánh Giá Chi Tiết Theo 04 Góc Nhìn Kỹ Thuật

### 2.1. Góc Nhìn 1: Security & Privacy (Bảo Mật & Quyền Riêng Tư)
- **Rủi ro 1.1: Tấn công tham chiếu đối tượng trực tiếp (IDOR - Insecure Direct Object Reference)**
  - *Mô tả rủi ro:* Bệnh nhân thay đổi `waitingListId` trên endpoint `DELETE /api/waiting-list/:id` hoặc `POST /accept` để thao tác trên lượt chờ của người khác.
  - *Thành phần bị ảnh hưởng:* `waitingListRoutes.js`, `waitingListService.js`.
  - *Mức độ ảnh hưởng:* **High**.
  - *Biện pháp giảm thiểu:* Tầng Service thực hiện câu lệnh kiểm tra:
    ```sql
    SELECT * FROM waiting_list WHERE id = $1 AND (patient_id = $2 OR $3 = 'staff');
    ```
    Nếu không khớp quyền sở hữu, trả về ngay lập tức lỗi `403 Forbidden: "Bạn không có quyền thao tác trên lượt chờ này"`.
  - *Cần Human quyết định:* Không (Đã chuẩn hóa theo quy chuẩn bảo mật).

- **Rủi ro 1.2: Leo thang đặc quyền gán mức ưu tiên cấp cứu (Privilege Escalation)**
  - *Mô tả rủi ro:* Bệnh nhân tự ý gửi payload `{"priority": "urgent"}` khi gọi `POST /api/waiting-list` để chen ngang hàng đợi.
  - *Thành phần bị ảnh hưởng:* `waitingListService.createWaitingRequest()`.
  - *Mức độ ảnh hưởng:* **High**.
  - *Biện pháp giảm thiểu:* Chỉ cho phép gán `priority = 'urgent'` nếu người gửi request có `req.user.role === 'staff'`. Nếu bệnh nhân thường (`role === 'patient'`) gửi `urgent`, hệ thống tự động ép về `'normal'`.
  - *Cần Human quyết định:* Không.

- **Rủi ro 1.3: Nguy cơ SQL Injection**
  - *Mô tả rủi ro:* Kẻ xấu chèn mã độc SQL qua các trường tìm kiếm hoặc filter.
  - *Thành phần bị ảnh hưởng:* `waitingListRepository.js`, `slotRepository.js`.
  - *Mức độ ảnh hưởng:* **High**.
  - *Biện pháp giảm thiểu:* Tuân thủ Hiến pháp MedBook (ADR-003): 100% câu lệnh SQL sử dụng Parameterized Query (`$1, $2, ...`), tuyệt đối không nối chuỗi.
  - *Cần Human quyết định:* Không.

---

### 2.2. Góc Nhìn 2: Concurrency & Data Consistency (Xung Đột Đồng Thời & Nhất Quán Dữ Liệu)
- **Rủi ro 2.1: Double Booking do 2 tiến trình cùng xử lý 1 slot trống**
  - *Mô tả rủi ro:* Hai lịch hẹn khác nhau cùng bị hủy tại cùng một thời điểm, giải phóng 2 slot trống; hoặc 2 tiến trình cùng quét tìm ứng viên cho 1 slot trống, dẫn đến xung đột dữ liệu.
  - *Thành phần bị ảnh hưởng:* `appointmentService.cancelAppointment()`, `waitingListService.matchWaitingListForSlot()`.
  - *Mức độ ảnh hưởng:* **High**.
  - *Biện pháp giảm thiểu:* 
    1. Khi tìm ứng viên trong bảng `waiting_list`, sử dụng mệnh đề:
       ```sql
       SELECT * FROM waiting_list 
       WHERE specialization_id = $1 AND status = 'waiting' 
       ORDER BY priority DESC, created_at ASC 
       LIMIT 1 FOR UPDATE SKIP LOCKED;
       ```
    2. Câu lệnh `FOR UPDATE SKIP LOCKED` giúp các tiến trình song song không bao giờ chọn trùng một ứng viên, đồng thời không bị treo chờ khóa (Lock Contention).
  - *Cần Human quyết định:* Không.

- **Rủi ro 2.2: Bệnh nhân đăng ký nhiều lượt chờ trùng lặp trên cùng chuyên khoa (Spam Queue)**
  - *Mô tả rủi ro:* Bệnh nhân gửi liên tiếp nhiều request đăng ký chờ để tăng cơ hội nhận slot.
  - *Thành phần bị ảnh hưởng:* `waiting_list` table, `POST /api/waiting-list`.
  - *Mức độ ảnh hưởng:* **Medium**.
  - *Biện pháp giảm thiểu:* Bảo vệ 2 lớp:
    - *Lớp ứng dụng:* Service kiểm tra bản ghi active trước khi tạo.
    - *Lớp Database (Chốt chặn tuyệt đối):* Sử dụng Partial Unique Index:
      ```sql
      CREATE UNIQUE INDEX uq_patient_active_waiting 
      ON waiting_list (patient_id, specialization_id) 
      WHERE status IN ('waiting', 'notified');
      ```
  - *Cần Human quyết định:* Không.

---

### 2.3. Góc Nhìn 3: Failure Handling & Recovery (Xử Lý Sự Cố & Phục Hồi Hệ Thống)
- **Rủi ro 3.1: Server Node.js bị Crash hoặc Khởi động lại trong lúc Offer đang đếm ngược**
  - *Mô tả rủi ro:* Server sập nguồn hoặc được redeploy khi có 5 ca đang trong thời gian 15 phút đếm ngược.
  - *Thành phần bị ảnh hưởng:* Bộ đếm thời gian, các slot đang ở trạng thái `reserved`.
  - *Mức độ ảnh hưởng:* **High**.
  - *Biện pháp giảm thiểu:* 
    - Nhờ áp dụng **Phương Án B (Persistent Database-Backed Sweeper)**, toàn bộ mốc `expires_at` nằm an toàn trong PostgreSQL.
    - Khi server bật dậy, tiến trình `timeoutSweeperWorker` chạy hàm `startupScan()` ngay lập tức để thu hồi toàn bộ các slot đã quá hạn trong thời gian server tắt.
  - *Cần Human quyết định:* Không.

- **Rủi ro 3.2: Cạn kiệt Connection Pool của Database do Sweeper Worker**
  - *Mô tả rủi ro:* Worker quét nền giữ connection quá lâu, gây nghẽn các API đặt lịch của người dùng.
  - *Thành phần bị ảnh hưởng:* `db.js`, `timeoutSweeperWorker.js`.
  - *Mức độ ảnh hưởng:* **Medium**.
  - *Biện pháp giảm thiểu:*
    - Tạo index chuyên dụng: `CREATE INDEX idx_waiting_list_timeout ON waiting_list (status, expires_at) WHERE status = 'notified';`
    - Câu query của sweeper thực thi trong $< 5\text{ms}$ và lập tức giải phóng client về pool.
  - *Cần Human quyết định:* Không.

---

### 2.4. Góc Nhìn 4: Business Risks (Rủi Ro Nghiệp Vụ Y Tế)
- **Rủi ro 4.1: Bệnh nhân nhận đề xuất nhưng liên tục bỏ mặc quá hạn hoặc từ chối nhiều lần**
  - *Mô tả rủi ro:* Một bệnh nhân chiếm dụng thời gian đếm ngược 15 phút nhưng không phản hồi, làm chậm trễ cơ hội khám của những người chờ phía sau.
  - *Thành phần bị ảnh hưởng:* Hiệu suất lấp đầy slot trống của bệnh viện.
  - *Mức độ ảnh hưởng:* **Medium**.
  - *Biện pháp giảm thiểu:* 
    - Khi hết hạn hoặc từ chối, hệ thống đóng hẳn lượt chờ (`expired` / `declined`). Bệnh nhân muốn chờ tiếp phải tự đăng ký lại từ đầu (xuống cuối hàng đợi FIFO).
    - **Open Question:** Bệnh viện có muốn đưa ra chế tài khóa đăng ký danh sách chờ 7 ngày đối với bệnh nhân để quá hạn > 3 lần hay không?
  - *Cần Human quyết định:* **CẦN HUMAN QUYẾT ĐỊNH (Phòng khám xem xét chính sách chế tài trong tương lai).**

- **Rủi ro 4.2: Đề xuất slot khám quá cận giờ khiến bệnh nhân không kịp di chuyển**
  - *Mô tả rủi ro:* Slot trống lúc 08:00 sáng, một ca hủy lúc 07:50 sáng. Hệ thống ghép cho bệnh nhân cách viện 10km, dẫn đến việc dù chấp nhận cũng không thể đến kịp.
  - *Thành phần bị ảnh hưởng:* Thuật toán matching (`waitingListService.js`).
  - *Mức độ ảnh hưởng:* **Medium**.
  - *Biện pháp giảm thiểu:* Bổ sung điều kiện lọc thời gian: Chỉ đưa vào thuật toán matching các slot trống trong tương lai và **cách thời điểm hiện tại tối thiểu 30 phút**:
    ```sql
    WHERE (s.date + s.start_time) > CURRENT_TIMESTAMP + interval '30 minutes'
    ```
  - *Cần Human quyết định:* **CẦN HUMAN QUYẾT ĐỊNH (Xác nhận con số 30 phút hay 60 phút là ngưỡng an toàn).**


---

## 3. Bảng Ma Trận Truy Vết Yêu Cầu (Requirement Traceability Matrix)

| Mã yêu cầu | Mô tả yêu cầu nghiệp vụ | Thành phần phụ trách (Component) | Phương thức hiện thực | Trạng thái |
| :--- | :--- | :--- | :--- | :---: |
| **FR-001** | Bệnh nhân đăng ký danh sách chờ | `waitingListRoutes.js`, `waitingListService.js` | `POST /api/waiting-list`, bảng `waiting_list` | **Covered** |
| **FR-002** | Chặn đăng ký trùng lặp / chuyên khoa | `waitingListRepository.js`, Database Index | Partial Unique Index `uq_patient_active_waiting` | **Covered** |
| **FR-003** | Đánh dấu ưu tiên khẩn cấp (`urgent`) | `waitingListService.js`, `authMiddleware.js` | Kiểm tra role `staff`, cập nhật `priority = 'urgent'` | **Covered** |
| **FR-004** | Chọn bác sĩ chỉ định vs bất kỳ bác sĩ | `waitingListService.js`, `waitingListRepository.js` | Trường `any_doctor`, thuật toán matching | **Covered** |
| **FR-005** | Tự động ghép slot khi có ca hủy lịch | `appointmentService.js`, `waitingListService.js` | Trigger trong `cancelAppointment()`, thuật toán 3 tầng | **Covered** |
| **FR-006** | Khóa dòng chống Double Booking | `slotRepository.js`, PostgreSQL Engine | Transaction kèm **`SELECT ... FOR UPDATE`** (ADR-004) | **Covered** |
| **FR-007** | Tạm giữ slot và đếm ngược 15 phút | Bảng `slots`, `waitingListService.js` | Trạng thái `reserved`, cột `expires_at = NOW() + 15m` | **Covered** |
| **FR-008** | Bệnh nhân Chấp nhận / Từ chối offer | `waitingListRoutes.js`, `waitingListService.js` | `POST /accept` (tạo appt), `POST /decline` (nhả slot) | **Covered** |
| **FR-009** | Tự động thu hồi slot khi quá 15 phút | `timeoutSweeperWorker.js` | Worker quét DB mỗi 60s và lúc startup | **Covered** |
| **FR-010** | Hoàn trả ưu tiên khi bác sĩ hủy slot | `slotService.js`, `waitingListService.js` | Chuyển slot `unavailable`, bảo lưu lượt với `urgent` | **Covered** |
| **FR-011** | Bỏ qua bệnh nhân bị trùng lịch khám | `waitingListService.js`, `appointmentRepository.js` | Kiểm tra `SCHEDULE_CONFLICT`, giữ lượt và xét người sau | **Covered** |
| **FR-012** | Đảm bảo an toàn phân quyền (IDOR) | `waitingListService.js` | Kiểm tra `patient_id == req.user.id` tại Service | **Covered** |

- **Rủi ro 2.2: Bệnh nhân đăng ký nhiều lượt chờ trùng lặp trên cùng chuyên khoa (Spam Queue)**
  - *Mô tả rủi ro:* Bệnh nhân gửi liên tiếp nhiều request đăng ký chờ để tăng cơ hội nhận slot.
  - *Thành phần bị ảnh hưởng:* `waiting_list` table, `POST /api/waiting-list`.
  - *Mức độ ảnh hưởng:* **Medium**.
  - *Biện pháp giảm thiểu:* Bảo vệ 2 lớp:
    - *Lớp ứng dụng:* Service kiểm tra bản ghi active trước khi tạo.
    - *Lớp Database (Chốt chặn tuyệt đối):* Sử dụng Partial Unique Index:
      ```sql
      CREATE UNIQUE INDEX uq_patient_active_waiting 
      ON waiting_list (patient_id, specialization_id) 
      WHERE status IN ('waiting', 'notified');
      ```
  - *Cần Human quyết định:* Không.

---

### 2.3. Góc Nhìn 3: Failure Handling & Recovery (Xử Lý Sự Cố & Phục Hồi Hệ Thống)
- **Rủi ro 3.1: Server Node.js bị Crash hoặc Khởi động lại trong lúc Offer đang đếm ngược**
  - *Mô tả rủi ro:* Server sập nguồn hoặc được redeploy khi có 5 ca đang trong thời gian 15 phút đếm ngược.
  - *Thành phần bị ảnh hưởng:* Bộ đếm thời gian, các slot đang ở trạng thái `reserved`.
  - *Mức độ ảnh hưởng:* **High**.
  - *Biện pháp giảm thiểu:* 
    - Nhờ áp dụng **Phương Án B (Persistent Database-Backed Sweeper)**, toàn bộ mốc `expires_at` nằm an toàn trong PostgreSQL.
    - Khi server bật dậy, tiến trình `timeoutSweeperWorker` chạy hàm `startupScan()` ngay lập tức để thu hồi toàn bộ các slot đã quá hạn trong thời gian server tắt.
  - *Cần Human quyết định:* Không.

- **Rủi ro 3.2: Cạn kiệt Connection Pool của Database do Sweeper Worker**
  - *Mô tả rủi ro:* Worker quét nền giữ connection quá lâu, gây nghẽn các API đặt lịch của người dùng.
  - *Thành phần bị ảnh hưởng:* `db.js`, `timeoutSweeperWorker.js`.
  - *Mức độ ảnh hưởng:* **Medium**.
  - *Biện pháp giảm thiểu:*
    - Tạo index chuyên dụng: `CREATE INDEX idx_waiting_list_timeout ON waiting_list (status, expires_at) WHERE status = 'notified';`
    - Câu query của sweeper thực thi trong $< 5\text{ms}$ và lập tức giải phóng client về pool.
  - *Cần Human quyết định:* Không.

---

### 2.4. Góc Nhìn 4: Business Risks (Rủi Ro Nghiệp Vụ Y Tế)
- **Rủi ro 4.1: Bệnh nhân nhận đề xuất nhưng liên tục bỏ mặc quá hạn hoặc từ chối nhiều lần**
  - *Mô tả rủi ro:* Một bệnh nhân chiếm dụng thời gian đếm ngược 15 phút nhưng không phản hồi, làm chậm trễ cơ hội khám của những người chờ phía sau.
  - *Thành phần bị ảnh hưởng:* Hiệu suất lấp đầy slot trống của bệnh viện.
  - *Mức độ ảnh hưởng:* **Medium**.
  - *Biện pháp giảm thiểu:* 
    - Khi hết hạn hoặc từ chối, hệ thống đóng hẳn lượt chờ (`expired` / `declined`). Bệnh nhân muốn chờ tiếp phải tự đăng ký lại từ đầu (xuống cuối hàng đợi FIFO).
    - **Open Question:** Bệnh viện có muốn đưa ra chế tài khóa đăng ký danh sách chờ 7 ngày đối với bệnh nhân để quá hạn > 3 lần hay không?
  - *Cần Human quyết định:* **CẦN HUMAN QUYẾT ĐỊNH (Phòng khám xem xét chính sách chế tài trong tương lai).**

- **Rủi ro 4.2: Đề xuất slot khám quá cận giờ khiến bệnh nhân không kịp di chuyển**
  - *Mô tả rủi ro:* Slot trống lúc 08:00 sáng, một ca hủy lúc 07:50 sáng. Hệ thống ghép cho bệnh nhân cách viện 10km, dẫn đến việc dù chấp nhận cũng không thể đến kịp.
  - *Thành phần bị ảnh hưởng:* Thuật toán matching (`waitingListService.js`).
  - *Mức độ ảnh hưởng:* **Medium**.
  - *Biện pháp giảm thiểu:* Bổ sung điều kiện lọc thời gian: Chỉ đưa vào thuật toán matching các slot trống trong tương lai và **cách thời điểm hiện tại tối thiểu 30 phút**:
    ```sql
    WHERE (s.date + s.start_time) > CURRENT_TIMESTAMP + interval '30 minutes'
    ```
  - *Cần Human quyết định:* **CẦN HUMAN QUYẾT ĐỊNH (Xác nhận con số 30 phút hay 60 phút là ngưỡng an toàn).**

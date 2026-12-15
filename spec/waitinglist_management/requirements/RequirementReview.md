# Requirement Review Report: Dynamic Appointment Rescheduling & Waiting List Management
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Vai trò**: Senior Business Analyst & Software Architect  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. Mục Tiêu Review & Phạm Vi Đánh Giá
Đánh giá toàn diện chất lượng của **Requirement Package** (bao gồm Business Problem Canvas, Requirement Clarification Log, User Story Backlog, Acceptance Criteria và Hiện trạng mã nguồn/API hiện có của MedBook).  
Mục đích là phát hiện sớm các lỗ hổng (Gaps), điểm mơ hồ (Ambiguities), mâu thuẫn (Conflicts), rủi ro kỹ thuật và bảo mật trước khi bước vào giai đoạn thiết kế kiến trúc và triển khai phần mềm.

---

## 2. Bảng Requirement Review Report

| ID | Loại vấn đề | Mô tả chi tiết vấn đề & Phân tích tác động | Mức độ ảnh hưởng | Đề xuất xử lý & Nội dung cần xác nhận | Human cần quyết định |
| :---: | :---: | :--- | :---: | :--- | :---: |
| **R-01** | **Missing Requirement** | Thiếu yêu cầu xử lý các slot trống phát sinh trong quá khứ hoặc quá cận giờ khám (ví dụ hủy lịch của ca khám cách đây 10 phút, hoặc slot chỉ còn 5 phút nữa bắt đầu). Nếu tự động ghép, bệnh nhân không thể đến kịp. | **Medium** | Bổ sung điều kiện nghiệp vụ: Chỉ đưa vào thuật toán matching các slot trống trong tương lai và cách thời điểm hiện tại tối thiểu 30 phút: `WHERE (s.date + s.start_time) >= NOW() + interval '30 minutes'`. **Đã chốt 30 phút và hiện thực ngày 15/12/2026** (`BR-WL-09`). | ☑ |
| **R-02** | **Ambiguous Requirement** | Yêu cầu ghi "thời hạn phản hồi 15 phút" nhưng chưa làm rõ mốc thời gian bắt đầu tính: tính từ lúc server ghi nhận `notified_at` hay lúc client nhận được banner trên trình duyệt? Nếu tính theo client sẽ có rủi ro gian lận chỉnh giờ máy. | **Medium** | Thống nhất đo lường thời gian tuyệt đối dựa trên đồng hồ máy chủ cơ sở dữ liệu: `expires_at = notified_at + interval '15 minutes'`. Trình duyệt client chỉ đóng vai trò hiển thị đếm ngược. | ☑ |
| **R-03** | **Conflict / Incompatibility** | Yêu cầu cập nhật slot sang trạng thái `reserved` mâu thuẫn trực tiếp với ràng buộc CHECK constraint của bảng `slots` hiện hữu (`CHECK (status IN ('available', 'booked'))`). Nếu ghi giá trị `reserved` sẽ làm sập ứng dụng với lỗi `check_violation`. | **High** | Kế hoạch kỹ thuật phải chứa script migration nâng cấp DB schema: `ALTER TABLE slots DROP CONSTRAINT IF EXISTS slots_status_check; ALTER TABLE slots ADD CONSTRAINT slots_status_check CHECK (status IN ('available', 'booked', 'unavailable', 'reserved'));`. | ☑ |
| **R-04** | **Missing NFR / Reliability** | Thiếu yêu cầu đảm bảo tính bền vững (Durability) của bộ đếm 15 phút khi server Node.js bị restart, crash hoặc redeploy. Nếu chỉ dùng timer trong RAM (`setTimeout`), toàn bộ các lượt đếm ngược sẽ bị mất và slot bị treo vĩnh viễn ở `reserved`. | **High** | Thiết kế cơ chế **Persistent Database Sweeper**: lưu mốc `expires_at` trực tiếp trong database; thiết lập worker chạy nền quét DB định kỳ mỗi 60 giây và tự động quét dọn dẹp ngay khi server khởi động lại. | ☑ |
| **R-05** | **Security & Concurrency** | Nguy cơ tranh chấp đồng thời (Race Condition) khi 2 tiến trình cùng ghép 1 slot, hoặc 2 bệnh nhân cùng bấm chấp nhận vào cùng một thời điểm, dẫn đến lỗi nghiêm trọng: Đặt trùng chỗ (Double Booking) cho cùng 1 khung giờ khám. | **High** | Bắt buộc tuân thủ Hiến pháp MedBook (ADR-004): Toàn bộ thao tác cập nhật trạng thái slot và lượt chờ phải bọc trong transaction có khóa dòng **`SELECT ... FOR UPDATE`**; đồng thời thêm Partial Unique Index `uq_patient_active_waiting` ở tầng DB. | ☑ |
| **R-06** | **Edge Case / Exception** | Chưa có quy trình rõ ràng khi bác sĩ có ca mổ cấp cứu đột xuất và nhân viên phải hủy/chặn slot trong lúc slot đó đang ở trạng thái `reserved` chờ bệnh nhân phản hồi. Bệnh nhân bấm chấp nhận sẽ bị báo lỗi không rõ nguyên nhân. | **Medium** | Ban hành quy tắc nghiệp vụ `BR-WL-08`: Khi nhân viên y tế chặn slot, hệ thống chuyển slot sang `unavailable`, tự động hủy đề xuất hiện tại và **hoàn trả lượt chờ của bệnh nhân về trạng thái `waiting` với mức ưu tiên cao** để được ưu tiên ở slot kế tiếp. | ☑ |
| **R-07** | **Fairness / Open Question** | Bệnh nhân nhận đề xuất nhưng liên tục từ chối nhiều lần (hoặc cố tình để quá hạn) làm mất cơ hội của những bệnh nhân khác thực sự cần khám. Yêu cầu hiện tại chưa có chế tài xử lý. | **Low** | **Đã chốt ngày 15/12/2026:** không khóa đăng ký sau nhiều lần từ chối. Trong phiên bản MVP chưa phạt, chỉ đóng lượt hiện tại (`status = 'expired'/'declined'`) để tránh phức tạp. | ☑ |
| **R-08** | **Privacy & Authorization** | Rủi ro rò rỉ thông tin y tế và vi phạm quyền sở hữu dữ liệu (IDOR) nếu bệnh nhân có thể đoán ID và gửi lệnh xem/hủy lượt chờ của người khác qua API. | **High** | Bắt buộc kiểm tra quyền sở hữu tại Service layer (`waitingListService.js`): Bệnh nhân chỉ được xem, chấp nhận và hủy lượt chờ của chính mình (`patient_id = req.user.patientId`). Chỉ nhân viên y tế (`role: staff`) mới có quyền thao tác trên lượt chờ của người khác. | ☑ |

---

## 3. Human Checkpoint Review
- ✅ **Yêu cầu không còn mơ hồ hoặc mâu thuẫn:** Toàn bộ 8 vấn đề từ R-01 đến R-08 đã được chỉ rõ nguyên nhân gốc rễ và đề xuất giải pháp xử lý cụ thể.
- ✅ **Xác định rõ vai trò quyết định:** Các vấn đề kiến trúc (R-03, R-04, R-05, R-08) được bàn giao cho Software Architect phê duyệt; các vấn đề chính sách nghiệp vụ (R-01, R-06, R-07) được bàn giao cho Medical Staff và Product Owner.
- ✅ **Yêu cầu phi chức năng (NFR) được bảo đảm:** Đã tích hợp đầy đủ các tiêu chí về Tính sẵn sàng (Reliability), An toàn đồng thời (Concurrency Lock), Bảo mật phân quyền (Data Ownership) và Tính công bằng (Fairness).
- 🏁 **Phê duyệt:** Bản đánh giá chất lượng yêu cầu chính thức được thông qua. Đủ điều kiện để tiến hành thiết kế kiến trúc hệ thống (**Activity 2**).

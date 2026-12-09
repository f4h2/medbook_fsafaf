# Business Rules: Waiting List Management
**Dự án**: MedBook  
**Mã tài liệu**: `BusinessRules.md`  

---

| Mã quy tắc | Tên quy tắc nghiệp vụ | Mô tả chi tiết & Ràng buộc | Thành phần chịu trách nhiệm |
| :---: | :--- | :--- | :--- |
| **BR-WL-01** | Giới hạn đăng ký | Mỗi bệnh nhân chỉ được có tối đa 1 lượt chờ hoạt động (`waiting` hoặc `notified`) cho mỗi chuyên khoa tại một thời điểm. | `WaitingListService` / DB Partial Unique Index |
| **BR-WL-02** | Khớp bác sĩ linh hoạt | Mặc định lượt chờ chấp nhận bất kỳ bác sĩ nào cùng chuyên khoa (`any_doctor = true`), trừ khi bệnh nhân chỉ định rõ (`any_doctor = false`). | `WaitingListService` / Repository |
| **BR-WL-03** | Thứ tự ưu tiên 3 tầng | Ưu tiên chọn ứng viên theo thứ tự: Mức khẩn cấp (`urgent` > `normal`) $\rightarrow$ Thời gian chờ (FIFO `created_at ASC`) $\rightarrow$ Khớp đích danh bác sĩ. | `WaitingListRepository` (SQL ORDER BY) |
| **BR-WL-04** | Tránh xung đột lịch | Bỏ qua bệnh nhân đã có lịch hẹn khác ở trạng thái `booked`/`confirmed` trùng khung giờ của slot trống (`SCHEDULE_CONFLICT`). | `WaitingListService` |
| **BR-WL-05** | Tạm giữ slot khi đề xuất | Slot chuyển sang `reserved` trong suốt thời hạn 15 phút đếm ngược; người khác không thể đặt slot này. | Database Transaction & Lock |
| **BR-WL-06** | Xử lý từ chối & quá hạn | Khi từ chối (`declined`) hoặc hết 15 phút (`expired`), đóng lượt chờ hiện tại và giải phóng slot chuyển cho người sau. | `TimeoutSweeperWorker` / Service |
| **BR-WL-07** | Phân quyền hủy lượt chờ | Bệnh nhân chỉ được hủy lượt chờ của chính mình; Nhân viên (`staff`) có quyền hủy lượt chờ của bất kỳ ai. Nếu hủy khi đang `notified`, giải phóng slot `reserved` về `available` ngay lập tức. | `WaitingListService` |
| **BR-WL-08** | Khôi phục khi bác sĩ bận | Nếu slot `reserved` bị hủy do bác sĩ bận đột xuất, đề xuất bị hủy và lượt chờ được hoàn trả về `waiting` với ưu tiên cao. | `SlotService` / `WaitingListService` |

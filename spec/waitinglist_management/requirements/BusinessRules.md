# Business Rules: Waiting List Management
**Dự án**: MedBook  
**Mã tài liệu**: `BusinessRules.md`  

---

| Mã quy tắc | Tên quy tắc nghiệp vụ | Mô tả chi tiết & Ràng buộc | Thành phần chịu trách nhiệm |
| :---: | :--- | :--- | :--- |
| **BR-WL-01** | Giới hạn đăng ký | Mỗi bệnh nhân chỉ được có tối đa 1 lượt chờ hoạt động (`waiting` hoặc `notified`) cho mỗi chuyên khoa tại một thời điểm. | `WaitingListService` / DB Partial Unique Index |
| **BR-WL-02** | Khớp bác sĩ linh hoạt | Mặc định lượt chờ chấp nhận bất kỳ bác sĩ nào cùng chuyên khoa (`any_doctor = true`), trừ khi bệnh nhân chỉ định rõ (`any_doctor = false`). Khi `any_doctor = true`, bác sĩ gửi kèm bị bỏ qua (Q11). | `WaitingListService` / Repository |
| **BR-WL-03** | Thứ tự ưu tiên 3 tầng | Ưu tiên chọn ứng viên theo thứ tự: Mức khẩn cấp (`urgent` > `normal`) $\rightarrow$ Khớp đích danh bác sĩ (lượt chỉ định đúng bác sĩ của slot đứng trước lượt chọn bác sĩ bất kỳ) $\rightarrow$ Thời gian chờ (FIFO `created_at ASC`). Hai bậc sau đổi chỗ ngày 16/12/2026 (Q18): trước đó FIFO đứng trước nên bậc khớp bác sĩ gần như không có tác dụng. Danh sách chờ hiển thị cho nhân viên chỉ sắp `urgent` rồi FIFO, vì bậc khớp bác sĩ phụ thuộc slot cụ thể. | `WaitingListRepository` (SQL ORDER BY) |
| **BR-WL-04** | Tránh xung đột lịch | Bỏ qua bệnh nhân đã có lịch hẹn khác ở trạng thái `booked`/`confirmed` trùng khung giờ của slot trống (`SCHEDULE_CONFLICT`). | `WaitingListRepository` (điều kiện SQL) |
| **BR-WL-05** | Tạm giữ slot khi đề xuất | Slot chuyển sang `reserved` trong suốt thời hạn 15 phút đếm ngược; người khác không thể đặt slot này. | Database Transaction & Lock |
| **BR-WL-06** | Xử lý từ chối & quá hạn | Khi từ chối (`declined`) hoặc hết 15 phút (`expired`), đóng lượt chờ hiện tại và giải phóng slot chuyển cho người sau. Không có chế tài khi từ chối hoặc quá hạn nhiều lần (Q8). | `timeoutSweeper` / `WaitingListService` |
| **BR-WL-07** | Phân quyền hủy lượt chờ | Bệnh nhân chỉ được hủy lượt chờ của chính mình; Nhân viên (`staff`) có quyền hủy lượt chờ của bất kỳ ai. Nếu hủy khi đang `notified`, giải phóng slot `reserved` về `available` ngay lập tức. | `WaitingListService` |
| **BR-WL-08** | Khôi phục khi bác sĩ bận | Nếu slot `reserved` bị nhân viên hủy do bác sĩ bận đột xuất, đề xuất bị hủy và lượt chờ được hoàn trả về `waiting` với ưu tiên cao. | `SlotService` / `WaitingListRepository` |
| **BR-WL-09** | Khoảng đệm trước giờ khám | Chỉ đề xuất slot còn cách giờ khám ít nhất 30 phút, tính theo giờ phòng khám. Slot cận giờ hơn vẫn `available` để đặt tự do (R-01, Q9). | `slotMatching` / `SlotRepository` (điều kiện SQL) |
| **BR-WL-10** | Nhân viên chấp nhận hộ | Nhân viên (`staff`) được chấp nhận đề xuất thay bệnh nhân khi bệnh nhân đồng ý qua điện thoại; lịch hẹn thuộc về bệnh nhân, tài khoản đã bấm được lưu ở `accepted_by`. Nhân viên không từ chối hộ, chỉ hủy hộ theo BR-WL-07 (Q10). | `WaitingListService` |
| **BR-WL-11** | Ngày muốn khám | Khi đăng ký, bệnh nhân chọn ngày muốn khám (`desired_date`, bắt buộc, không ở quá khứ). Chỉ ghép slot đúng ngày đó. Lượt chờ tạo trước khi có quy tắc này (`desired_date` rỗng) được ghép với mọi ngày (Q15). Qua ngày muốn khám mà lượt vẫn `waiting` thì hệ thống tự đóng thành `expired` để bệnh nhân đăng ký lại được (R9, review 16/12/2026). | `WaitingListService` / `WaitingListRepository`, `SlotRepository` (điều kiện SQL) |
| **BR-WL-12** | Chỉ đăng ký chờ khi hết slot | Bệnh nhân hoặc nhân viên chỉ được đăng ký chờ khi chuyên khoa (hoặc bác sĩ chỉ định) không còn slot `available` nào chưa qua giờ trong ngày muốn khám. Còn thì từ chối `409 SLOTS_AVAILABLE` để bệnh nhân đặt lịch trực tiếp (Q16, week4 BR-14). Dùng cùng bộ lọc với ghép nối (đúng bác sĩ, đúng ngày, không trùng lịch của chính bệnh nhân) nhưng không áp dụng đệm 30 phút. | `WaitingListService`, `SlotRepository.existsAvailableForEntry` |
| **BR-WL-13** | Bệnh nhân không tự gán `urgent` | Chỉ nhân viên được gán `priority = urgent`. Bệnh nhân gửi `urgent` bị từ chối `403 URGENT_NOT_ALLOWED` và không tạo lượt chờ; gửi `normal` hoặc bỏ trống thì lượt là `normal`; giá trị khác hai loại này là `400` (Q17, week4 AC-01.7). | `WaitingListService.resolveRegistrant` |

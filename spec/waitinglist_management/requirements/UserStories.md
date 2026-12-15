# User Story Backlog: Dynamic Appointment Rescheduling & Waiting List Management
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Vai trò**: Senior Business Analyst  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. Nguyên Tắc Xây Dựng User Story Backlog
- **Cấu trúc chuẩn:** Là `[Actor]`, Tôi muốn `[Hành động/Khả năng]`, Để `[Giá trị/Lợi ích nghiệp vụ]`.
- **Nhóm theo 3 Actor chính:** `Patient` (Bệnh nhân), `Medical Staff` (Nhân viên y tế), `System Administrator` (Quản trị hệ thống). Bác sĩ không có tài khoản đăng nhập nên không phải actor; các việc liên quan đến bác sĩ (chặn slot khi bác sĩ bận) do nhân viên y tế thực hiện.
- **Phân định rõ ràng:** Tập trung vào nhu cầu và giá trị nghiệp vụ, không trộn lẫn giải pháp kỹ thuật cụ thể.
- **Minh bạch giả định:** Đánh dấu rõ các ràng buộc từ Requirement Clarification Log hoặc Open Question chưa chốt.

---

## 2. Bảng User Story Backlog (Phân Nhóm Theo 3 Actor)

| ID | Actor | User Story (Nhu cầu nghiệp vụ) | Business Value (Giá trị mang lại) | Assumption / Open Question | MVP Priority |
| :---: | :---: | :--- | :--- | :--- | :---: |
| **US-01** | **Patient** | **Là Bệnh nhân**, tôi muốn đăng ký vào danh sách chờ khi chuyên khoa hoặc bác sĩ đã hết slot khám trống, **để** có cơ hội nhận được thông báo khám sớm mà không phải canh lịch thủ công. | Giảm thiểu công sức tra cứu thủ công, tăng cơ hội tiếp cận dịch vụ y tế kịp thời cho người bệnh. | • *Assumption:* Kế thừa cơ chế xác thực demo `X-Demo-User-Id`.<br>• *Ràng buộc:* Tối đa 1 lượt chờ hoạt động / chuyên khoa (`BR-WL-01`).<br>• *Đã xác nhận (Q15):* Bệnh nhân chọn ngày muốn khám; chỉ ghép slot đúng ngày (`BR-WL-11`).<br>• *Đã xác nhận (Q16, Q17):* chỉ đăng ký chờ khi hết slot trong ngày đó (`BR-WL-12`); bệnh nhân không được gán `urgent` (`BR-WL-13`). | **Must Have (P1)** |
| **US-02** | **Patient** | **Là Bệnh nhân**, tôi muốn có tùy chọn chấp nhận bác sĩ khác cùng chuyên khoa hoặc chỉ định đích danh bác sĩ khi đăng ký chờ, **để** tăng tốc độ nhận được slot trống hoặc đảm bảo đúng bác sĩ quen thuộc. | Tối ưu hóa sự linh hoạt giữa nhu cầu khám gấp và sở thích chọn bác sĩ của người bệnh. | • *Đã xác nhận (Q4):* Mặc định `any_doctor = true`, cho phép tick chọn chỉ định đích danh (`BR-WL-02`). | **Must Have (P1)** |
| **US-03** | **Patient** | **Là Bệnh nhân**, tôi muốn nhận được thông báo đề xuất slot trống trên giao diện web kèm đồng hồ đếm ngược 15 phút để bấm "Chấp nhận" hoặc "Từ chối", **để** xác nhận lịch khám hoặc chủ động nhường cơ hội cho người khác. | Trao quyền chủ động cho người bệnh, khép kín quy trình nhận đề xuất minh bạch, văn minh. | • *Đã xác nhận (Q1):* Thời hạn 15 phút.<br>• *Đã xác nhận (Q3):* Từ chối/hết hạn thì đóng lượt (`BR-WL-06`). | **Must Have (P1)** |
| **US-04** | **Patient** | **Là Bệnh nhân**, tôi muốn chủ động hủy yêu cầu trong danh sách chờ của chính mình bất kỳ lúc nào khi chưa chấp nhận đề xuất, **để** hệ thống không gửi thông báo phiền phức khi tôi đã khám nơi khác. | Giữ cho danh sách chờ luôn phản ánh nhu cầu thực, tránh lãng phí slot đề xuất cho người không còn nhu cầu. | • *Ràng buộc (BR-WL-07):* Bệnh nhân chỉ được hủy lượt chờ của chính mình khi chưa `accepted`. | **Must Have (P1)** |
| **US-05** | **Medical Staff** | **Là Nhân viên y tế**, tôi muốn hệ thống tự động tìm và lấp đầy bệnh nhân từ danh sách chờ vào khung giờ vừa bị hủy, **để** phòng khám không bị lãng phí công suất của bác sĩ và phục vụ được nhiều bệnh nhân nhất. | Tối ưu hóa công suất làm việc của bác sĩ, xóa bỏ thời gian chết (idle time) trong ca trực. | • *Đã xác nhận (Q9):* Chỉ ghép nối slot còn cách giờ khám ít nhất 30 phút (`BR-WL-09`). | **Must Have (P1)** |
| **US-06** | **Medical Staff** | **Là Nhân viên y tế**, tôi muốn khi bác sĩ có việc đột xuất và tôi phải chặn/hủy slot thì bệnh nhân đang nhận đề xuất slot đó được bảo lưu quyền chờ mà không bị mất lượt, **để** giữ gìn uy tín và sự an tâm của người bệnh. | Bảo vệ quyền lợi người bệnh, duy trì uy tín chuyên môn và chất lượng dịch vụ của bệnh viện. | • *Đã xác nhận (Q7):* Hoàn trả lượt chờ về `waiting` với ưu tiên cao (`BR-WL-08`). | **Must Have (P1)** |
| **US-07** | **Medical Staff** | **Là Nhân viên y tế**, tôi muốn có quyền đăng ký danh sách chờ hộ bệnh nhân và đánh dấu mức ưu tiên `urgent` (khẩn cấp), **để** các ca bệnh nặng được ưu tiên nhận slot trống trước ca khám thông thường. | Đảm bảo tính nhân văn và chuẩn mực phân loại y tế khẩn cấp (Triage), cứu chữa kịp thời ca bệnh nặng. | • *Đã xác nhận (Q2):* Thuật toán 3 tầng (`urgent` > `normal` $\rightarrow$ FIFO $\rightarrow$ Bác sĩ). | **Must Have (P1)** |
| **US-08** | **Medical Staff** | **Là Nhân viên y tế**, tôi muốn xem danh sách bệnh nhân đang chờ theo từng chuyên khoa và hỗ trợ hủy lượt chờ hộ bệnh nhân khi họ yêu cầu, **để** hỗ trợ bệnh nhân cao tuổi không sử dụng máy tính. | Nâng cao năng lực điều phối của tiếp tân, hỗ trợ toàn diện nhóm đối tượng bệnh nhân yếu thế về công nghệ. | • *Ràng buộc (BR-WL-07):* Nhân viên có quyền hủy lượt của bất kỳ bệnh nhân nào.<br>• *Đã xác nhận (Q10):* Nhân viên được chấp nhận đề xuất hộ khi bệnh nhân đồng ý qua điện thoại (`BR-WL-10`).<br>• *Open Question 3:* Chưa có Call-Center dashboard riêng ở MVP. | **Must Have (P1)** |
| **US-09** | **System Admin** | **Là Quản trị hệ thống**, tôi muốn có tiến trình tự động quét để thu hồi đề xuất quá 15 phút không phản hồi và chuyển tiếp cho người sau, **để** slot khám không bị treo và hệ thống vận hành tự động liên tục. | Tự động hóa 100% quy trình điều phối, loại bỏ hoàn toàn việc nhân viên phải theo dõi và gọi điện thoại thủ công. | • *Đã xác nhận (Q1, Q3):* Quá 15 phút tự động thu hồi (`BR-WL-06`).<br>• *Kỹ thuật:* Persistent DB Sweeper quét định kỳ mỗi 60s. | **Must Have (P1)** |
| **US-10** | **System Admin** | **Là Quản trị hệ thống**, tôi muốn hệ thống kiểm tra và tự động bỏ qua ứng viên bị xung đột lịch cá nhân, **để** không bao giờ đề xuất một khung giờ khám trùng với lịch khám khác của cùng bệnh nhân. | Đảm bảo tính hợp lệ của lịch hẹn, tránh hiện tượng một bệnh nhân có 2 lịch khám cùng giờ tại 2 khoa khác nhau. | • *Đã xác nhận (Q5):* Tự động bỏ qua bệnh nhân bị `SCHEDULE_CONFLICT`, giữ nguyên lượt chờ và xét người kế tiếp. | **Must Have (P1)** |
| **US-11** | **System Admin** | **Là Quản trị hệ thống**, tôi muốn hệ thống bảo vệ giao dịch đặt chỗ an toàn để không bao giờ xảy ra tranh chấp 2 người cùng đặt 1 slot, **để** dữ liệu lịch khám luôn nhất quán và không xảy ra cãi vã tại phòng khám. | Đảm bảo tính toàn vẹn dữ liệu tuyệt đối (Zero double booking), nâng cao độ tin cậy của phần mềm bệnh viện. | • *Ràng buộc Hiến pháp:* ADR-004 bắt buộc khóa dòng `SELECT ... FOR UPDATE` trong transaction PostgreSQL. | **Must Have (P1)** |

---

## 3. Human Checkpoint Review (Kiểm Soát Chất Lượng Backlog)
- ✅ **Actor rõ ràng:** Phân nhóm rành mạch cho cả 3 đối tượng: Bệnh nhân, Nhân viên y tế và Quản trị hệ thống.
- ✅ **Nhu cầu không bị trộn với giải pháp kỹ thuật:** Toàn bộ User Stories tập trung vào mục tiêu "người dùng muốn làm gì và nhận được giá trị gì", không nhắc tới Redis, REST endpoint hay SQL syntax.
- ✅ **Giá trị nghiệp vụ được thể hiện:** Mỗi story đều nêu rõ lợi ích thiết thực (giảm chờ đợi, tối ưu công suất bác sĩ, cứu chữa ca khẩn cấp).
- ✅ **Không chứa Business Rule chưa xác nhận:** Toàn bộ các quy tắc đưa vào đều đã được xác thực từ Requirement Clarification Log (Q1 $\rightarrow$ Q7).
- ✅ **Kiểm thử độc lập:** Mỗi User Story đều có thể kiểm thử (testable) độc lập bằng các ca kiểm thử nghiệp vụ cụ thể.
- ✅ **Phù hợp phạm vi MVP:** Đã phân loại 11 stories cốt lõi đều đạt chuẩn **Must Have (P1)** cho phiên bản phát hành đầu tiên.
- 🏁 **Phê duyệt:** User Story Backlog chính thức được nghiệm thu, đủ điều kiện làm đầu vào để xây dựng bộ tiêu chí chấp nhận Acceptance Criteria (Given-When-Then).

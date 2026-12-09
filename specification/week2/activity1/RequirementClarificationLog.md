# Requirement Clarification Log: Waiting List Management
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Vai trò**: Senior Business Analyst  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. Phân Tích Business Context (Bối Cảnh Nghiệp Vụ)
Hệ thống MedBook hiện tại phục vụ khám chữa bệnh theo mô hình đặt lịch cố định. Khi các khung giờ khám (`slots`) của một bác sĩ hoặc chuyên khoa đã kín, người bệnh có nhu cầu khám không thể đặt lịch mà phải tự quay lại kiểm tra thủ công nhiều lần. Ngược lại, khi có bệnh nhân hủy lịch khám đột xuất, khung giờ đó bị bỏ trống do không có cơ chế tự động kết nối với những người đang cần khám.

Để giải quyết bài toán này, bệnh viện quyết định xây dựng chức năng: **Quản lý linh hoạt việc thay đổi lịch khám và danh sách chờ (Dynamic Waiting List Management)**. Tuy nhiên, bản mô tả yêu cầu thô ban đầu còn chứa nhiều điểm mơ hồ và khoảng trống thông tin nghiêm trọng, đòi hỏi Business Analyst phải làm rõ với các bên liên quan trước khi tiến hành viết User Stories và thiết kế hệ thống.

---

## 2. Xác Định Các Information Gaps (Khoảng Trống Thông Tin Còn Tồn Tại)
Trước khi xây dựng User Stories, nhóm BA đã phát hiện các khoảng trống thông tin cốt lõi sau:
1. **Khoảng trống về Thời hạn phản hồi:** Yêu cầu ban đầu chỉ ghi "bệnh nhân phản hồi trong $X$ phút" nhưng không định lượng con số cụ thể và cơ chế đếm giờ.
2. **Khoảng trống về Thuật toán ưu tiên:** Tiêu chí "mức độ ưu tiên y tế" và "thời gian chờ" chưa được xác định thứ bậc ưu tiên rõ ràng khi có nhiều người cùng chờ một chuyên khoa.
3. **Khoảng trống về Phạm vi khớp Bác sĩ vs Chuyên khoa:** Chưa rõ bệnh nhân đăng ký đích danh Bác sĩ A thì có được đề xuất slot của Bác sĩ B cùng chuyên khoa hay không.
4. **Khoảng trống về Vòng đời lượt chờ sau khi từ chối hoặc hết hạn:** Khi bệnh nhân từ chối đề xuất hoặc để quá hạn, lượt chờ đó bị đóng vĩnh viễn hay được giữ lại ở cuối hàng đợi?
5. **Khoảng trống về Xung đột lịch khám cá nhân:** Hệ thống xử lý ra sao nếu bệnh nhân đang chờ khoa Tim mạch lại có một lịch hẹn trùng giờ ở khoa Răng?
6. **Khoảng trống về Giới hạn đăng ký:** Một bệnh nhân được phép có tối đa bao nhiêu lượt chờ đang hoạt động cùng một lúc để tránh tình trạng "đầu cơ giữ chỗ ảo"?
7. **Khoảng trống về Kịch bản bác sĩ bận đột xuất:** Khi slot đang ở trạng thái tạm khóa chờ bệnh nhân phản hồi nhưng bác sĩ bận đột xuất phải hủy ca khám, hệ thống xử lý như thế nào?

---

## 3. Bảng Requirement Clarification Log (Chi Tiết Các Câu Hỏi Làm Rõ)

| ID | Thông tin còn thiếu | Câu hỏi cần làm rõ với Stakeholder | Vì sao thông tin này quan trọng? | Stakeholder xác nhận | Câu trả lời & Quyết định (Decision) | Status |
| :---: | :--- | :--- | :--- | :---: | :--- | :---: |
| **Q1** | **Thời hạn phản hồi $X$ phút** | Thời gian quy định cho bệnh nhân phản hồi đề xuất slot trống cụ thể là bao nhiêu phút? | Quyết định trực tiếp đến trải nghiệm người bệnh và công suất phòng khám: ngắn quá thì bệnh nhân không kịp xem, dài quá thì lãng phí giờ khám của bác sĩ. | **Medical Staff / Clinic Manager** | **15 phút**. Đếm ngược liên tục trên giao diện web. Quá 15 phút hệ thống tự động thu hồi slot để chuyển cho người tiếp theo. | **Answered** |
| **Q2** | **Thứ bậc thuật toán ưu tiên** | Khi có nhiều bệnh nhân cùng chờ một chuyên khoa, thứ tự ưu tiên chọn ứng viên được xếp theo quy tắc nào? | Quyết định tính công bằng, minh bạch và an toàn y tế trong việc điều phối người bệnh. | **Medical Staff / Lead Doctor** | Áp dụng thuật toán 3 tầng:<br>1. *Bậc 1:* Mức khẩn cấp (`urgent` ưu tiên trước `normal`).<br>2. *Bậc 2:* Thời gian chờ (FIFO `created_at ASC`).<br>3. *Bậc 3:* Khớp đích danh bác sĩ chỉ định. | **Answered** |
| **Q3** | **Số phận lượt chờ khi từ chối / hết hạn** | Khi bệnh nhân Từ chối hoặc để Quá hạn 15 phút, lượt chờ của họ sẽ được xử lý như thế nào? | Tránh việc danh sách chờ bị "rác" bởi các tài khoản ảo hoặc người bệnh đã khám nơi khác mà không hủy. | **Business Analyst / Clinic Manager** | **Đóng lượt chờ hiện tại** (chuyển sang trạng thái `declined` hoặc `expired`), giải phóng slot ngay cho người kế tiếp. Bệnh nhân muốn chờ tiếp phải tạo yêu cầu mới. | **Answered** |
| **Q4** | **Phạm vi chọn Bác sĩ vs Chuyên khoa** | Nếu bệnh nhân chọn Bác sĩ A nhưng có slot trống của Bác sĩ B cùng khoa thì có đề xuất không? | Ảnh hưởng đến logic ghép nối dữ liệu và tỷ lệ lấp đầy slot trống của bệnh viện. | **Patient / Medical Staff** | Cho phép bệnh nhân tick chọn: **Mặc định chấp nhận bác sĩ khác cùng chuyên khoa (`any_doctor = true`)**, trừ khi bệnh nhân tick "Chỉ khám đúng bác sĩ này" (`any_doctor = false`). | **Answered** |
| **Q5** | **Xử lý xung đột lịch khám cá nhân** | Bệnh nhân đang chờ Khoa A nhưng đã có lịch khám Khoa B trùng khung giờ trống vừa nhả ra thì hệ thống xử lý thế nào? | Ngăn chặn việc bệnh nhân nhận đề xuất cho một khung giờ mà họ không thể có mặt khám. | **Medical Staff** | Hệ thống tự động kiểm tra xung đột lịch (`SCHEDULE_CONFLICT`). Nếu trùng giờ, **tự động bỏ qua bệnh nhân này**, giữ nguyên lượt chờ của họ và xét người tiếp theo. | **Answered** |
| **Q6** | **Giới hạn số lượt chờ hoạt động** | Một bệnh nhân được phép có tối đa bao nhiêu lượt chờ đang hoạt động cùng một thời điểm trong hệ thống? | Ngăn chặn hành vi spam, đặt giữ chỗ ảo làm nghẽn hệ thống và mất cơ hội của người khác. | **System Admin / Clinic Manager** | **Tối đa 1 lượt chờ hoạt động cho mỗi chuyên khoa** tại một thời điểm (`BR-WL-01`). Bệnh nhân có thể chờ ở nhiều chuyên khoa khác nhau nhưng không được trùng khoa. | **Answered** |
| **Q7** | **Bác sĩ bận đột xuất khi slot đang chờ phản hồi** | Khi slot đang ở trạng thái tạm khóa `reserved` nhưng bác sĩ bận đột xuất phải hủy slot, hệ thống xử lý ra sao? | Đảm bảo tính nhất quán dữ liệu và quyền lợi của bệnh nhân đang xem xét đề xuất. | **Lead Doctor / Medical Staff** | Cho phép nhân viên hủy slot; hệ thống tự động hủy đề xuất hiện tại và **hoàn trả lượt chờ của bệnh nhân về trạng thái `waiting` với ưu tiên cao** (`BR-WL-08`). | **Answered** |
| **Q8** | **Chính sách đối với bệnh nhân từ chối nhiều lần** | Nếu bệnh nhân liên tục từ chối hoặc để quá hạn 3 lần liên tiếp, có nên tạm khóa đăng ký không? | Cân nhắc chính sách chế tài để tối ưu hóa tỷ lệ nhận lịch khám thành công. | **Board of Directors / PO** | Chưa áp dụng chế tài phạt trong phiên bản MVP này; ghi nhận thành Open Question để đánh giá sau khi có dữ liệu vận hành thực tế. | **Open** |

---

## 4. Human Checkpoint Review
- **Đánh giá:** 7 câu hỏi nghiệp vụ quan trọng nhất (Q1 – Q7) đã được các Stakeholder xác nhận chính thức. 
- **Kết luận:** Khoảng trống thông tin đã được lấp đầy hoàn toàn, không còn giả định vô căn cứ. Đủ điều kiện phê duyệt để chuyển sang **Bước 3: Xây dựng User Stories & Acceptance Criteria**.

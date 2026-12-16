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
| **Q2** | **Thứ bậc thuật toán ưu tiên** | Khi có nhiều bệnh nhân cùng chờ một chuyên khoa, thứ tự ưu tiên chọn ứng viên được xếp theo quy tắc nào? | Quyết định tính công bằng, minh bạch và an toàn y tế trong việc điều phối người bệnh. | **Medical Staff / Lead Doctor** | Áp dụng thuật toán 3 tầng:<br>1. *Bậc 1:* Mức khẩn cấp (`urgent` ưu tiên trước `normal`).<br>2. *Bậc 2:* Thời gian chờ (FIFO `created_at ASC`).<br>3. *Bậc 3:* Khớp đích danh bác sĩ chỉ định.<br>*Đã đổi ngày 16/12/2026 (Q18): bậc 2 là khớp đích danh bác sĩ, bậc 3 là FIFO.* | **Answered** |
| **Q3** | **Số phận lượt chờ khi từ chối / hết hạn** | Khi bệnh nhân Từ chối hoặc để Quá hạn 15 phút, lượt chờ của họ sẽ được xử lý như thế nào? | Tránh việc danh sách chờ bị "rác" bởi các tài khoản ảo hoặc người bệnh đã khám nơi khác mà không hủy. | **Business Analyst / Clinic Manager** | **Đóng lượt chờ hiện tại** (chuyển sang trạng thái `declined` hoặc `expired`), giải phóng slot ngay cho người kế tiếp. Bệnh nhân muốn chờ tiếp phải tạo yêu cầu mới. | **Answered** |
| **Q4** | **Phạm vi chọn Bác sĩ vs Chuyên khoa** | Nếu bệnh nhân chọn Bác sĩ A nhưng có slot trống của Bác sĩ B cùng khoa thì có đề xuất không? | Ảnh hưởng đến logic ghép nối dữ liệu và tỷ lệ lấp đầy slot trống của bệnh viện. | **Patient / Medical Staff** | Cho phép bệnh nhân tick chọn: **Mặc định chấp nhận bác sĩ khác cùng chuyên khoa (`any_doctor = true`)**, trừ khi bệnh nhân tick "Chỉ khám đúng bác sĩ này" (`any_doctor = false`). | **Answered** |
| **Q5** | **Xử lý xung đột lịch khám cá nhân** | Bệnh nhân đang chờ Khoa A nhưng đã có lịch khám Khoa B trùng khung giờ trống vừa nhả ra thì hệ thống xử lý thế nào? | Ngăn chặn việc bệnh nhân nhận đề xuất cho một khung giờ mà họ không thể có mặt khám. | **Medical Staff** | Hệ thống tự động kiểm tra xung đột lịch (`SCHEDULE_CONFLICT`). Nếu trùng giờ, **tự động bỏ qua bệnh nhân này**, giữ nguyên lượt chờ của họ và xét người tiếp theo. | **Answered** |
| **Q6** | **Giới hạn số lượt chờ hoạt động** | Một bệnh nhân được phép có tối đa bao nhiêu lượt chờ đang hoạt động cùng một thời điểm trong hệ thống? | Ngăn chặn hành vi spam, đặt giữ chỗ ảo làm nghẽn hệ thống và mất cơ hội của người khác. | **System Admin / Clinic Manager** | **Tối đa 1 lượt chờ hoạt động cho mỗi chuyên khoa** tại một thời điểm (`BR-WL-01`). Bệnh nhân có thể chờ ở nhiều chuyên khoa khác nhau nhưng không được trùng khoa. | **Answered** |
| **Q7** | **Bác sĩ bận đột xuất khi slot đang chờ phản hồi** | Khi slot đang ở trạng thái tạm khóa `reserved` nhưng bác sĩ bận đột xuất nên nhân viên phải hủy slot, hệ thống xử lý ra sao? | Đảm bảo tính nhất quán dữ liệu và quyền lợi của bệnh nhân đang xem xét đề xuất. | **Medical Staff** | Cho phép nhân viên hủy slot; hệ thống tự động hủy đề xuất hiện tại và **hoàn trả lượt chờ của bệnh nhân về trạng thái `waiting` với ưu tiên cao** (`BR-WL-08`). | **Answered** |
| **Q8** | **Chính sách đối với bệnh nhân từ chối nhiều lần** | Nếu bệnh nhân liên tục từ chối hoặc để quá hạn 3 lần liên tiếp, có nên tạm khóa đăng ký không? | Cân nhắc chính sách chế tài để tối ưu hóa tỷ lệ nhận lịch khám thành công. | **Board of Directors / PO** | **Không áp dụng chế tài trong MVP** (nhóm chốt 15/12/2026). Từ chối hoặc quá hạn chỉ đóng lượt chờ hiện tại; muốn chờ tiếp phải đăng ký lại, xuống cuối hàng đợi. Xem lại khi có dữ liệu vận hành thực tế. | **Answered** |
| **Q9** | **Khoảng đệm trước giờ khám** | Slot còn cách giờ khám bao lâu thì vẫn được đề xuất cho người chờ: 30, 45 hay 60 phút? | Slot quá cận giờ thì bệnh nhân không kịp đến dù đã chấp nhận. | **Nhóm dự án** | **30 phút** (chốt 15/12/2026, `BR-WL-09`). Slot cận giờ hơn không được ghép nhưng vẫn `available` để ai đến kịp thì tự đặt. | **Answered** |
| **Q10** | **Nhân viên chấp nhận hộ** | Bệnh nhân đồng ý qua điện thoại thì nhân viên có được bấm "Chấp nhận" thay không? | Bệnh nhân cao tuổi được đăng ký hộ thường không mở web, nên dễ bị quá hạn 15 phút. | **Nhóm dự án** | **Được**, không cần OTP, và lưu tài khoản đã bấm vào `accepted_by` (chốt 15/12/2026, `BR-WL-10`). Không có từ chối hộ: muốn bỏ lượt thì dùng "Hủy hộ". | **Answered** |
| **Q11** | **Bác sĩ ưa thích** | Bệnh nhân chấp nhận bác sĩ bất kỳ nhưng vẫn gửi kèm một bác sĩ thì xử lý ra sao? | Quyết định ý nghĩa của `doctor_id` khi `any_doctor = true`. | **Nhóm dự án** | **Bỏ qua bác sĩ gửi kèm**, lưu `doctor_id = NULL` (chốt 15/12/2026). Chỉ có hai lựa chọn: bác sĩ bất kỳ, hoặc chỉ đúng một bác sĩ. | **Answered** |
| **Q13** | **FK `patient_id` của `waiting_list`** | Cột trỏ tới `users(id)` (thiết kế tuần 2) hay `patients(id)` (code)? | Trỏ tới `users` thì nhân viên cũng thành "bệnh nhân" hợp lệ, và lệch với bảng `appointments`. | **Architect** | **Giữ `patients(id)`**, đồng nhất với `appointments` (chốt 15/12/2026). | **Answered** |
| **Q14** | **Định dạng lỗi API** | Dùng `{ error: { code, message } }` như thiết kế hay giữ `{ error: "..." }` hiện có? | Đổi định dạng làm hỏng 16 API cũ và giao diện. | **Tech Lead** | **Giữ `{ error, code? }`**: chỉ thêm `code` cho lỗi nghiệp vụ (chốt 15/12/2026). | **Answered** |
| **Q15** | **Ngày muốn khám** | Bệnh nhân có chọn ngày muốn khám khi đăng ký không, và slot ở ngày khác có được ghép không? | Không có ngày thì bệnh nhân chờ Tim mạch thứ Hai vẫn bị đề xuất slot thứ Sáu. | **Nhóm dự án** | **Có, bắt buộc** (`desiredDate`, định dạng `YYYY-MM-DD`, không ở quá khứ); chỉ ghép slot đúng ngày (chốt 15/12/2026, `BR-WL-11`, theo week4). | **Answered** |
| **Q16** | **Đăng ký chờ khi còn slot trống** | Chuyên khoa còn slot trống phù hợp thì có cho đăng ký chờ không? | Cho phép thì bệnh nhân nằm chờ dù đặt lịch trực tiếp được ngay. | **Nhóm dự án** | **Từ chối `409 SLOTS_AVAILABLE`, yêu cầu đặt lịch trực tiếp** (chốt 15/12/2026, `BR-WL-12`, theo week4). Thay quyết định ngày 09/12/2026 là "đề xuất ngay" (T031). | **Answered** |
| **Q17** | **Bệnh nhân tự gửi `urgent`** | Ép về `normal` hay từ chối? | Ép ngầm khiến bệnh nhân tưởng đã được ưu tiên. | **Nhóm dự án** | **Từ chối `403 URGENT_NOT_ALLOWED`**, không tạo lượt chờ (chốt 15/12/2026, `BR-WL-13`, theo week4). Thay cách "ép về `normal`" (SEC 1.2). | **Answered** |
| **Q18** | **Thứ tự khớp bác sĩ và FIFO** | Khớp đích danh bác sĩ nên đứng trước hay sau FIFO? | Nếu FIFO đứng trước thì bậc khớp bác sĩ gần như không bao giờ có tác dụng, vì `created_at` hiếm khi bằng nhau. | **Nhóm dự án** | **Đưa khớp đích danh bác sĩ lên bậc 2, FIFO xuống bậc 3 (`urgent` → đích danh → FIFO).** Danh sách chờ của nhân viên vẫn sắp `urgent` rồi FIFO. | **Answered (nhóm chốt 16/12/2026)** |
| **Q12** | **Câu chữ lỗi đầu vào** | Các câu báo lỗi khi nhập sai do AI đề xuất có được dùng chính thức không? | QA cần câu chữ ổn định để viết test. | **Nhóm dự án** | **Duyệt** các câu đang dùng trong code (chốt 15/12/2026); danh sách ở `api-specification.md` mục 3.3. | **Answered** |

---

## 4. Human Checkpoint Review
- **Đánh giá:** 7 câu hỏi nghiệp vụ quan trọng nhất (Q1 – Q7) đã được các Stakeholder xác nhận chính thức. Q8 – Q17 được nhóm dự án chốt ngày 15/12/2026, Q18 ngày 16/12/2026.
- **Kết luận:** Khoảng trống thông tin đã được lấp đầy hoàn toàn, không còn giả định vô căn cứ. Đủ điều kiện phê duyệt để chuyển sang **Bước 3: Xây dựng User Stories & Acceptance Criteria**.

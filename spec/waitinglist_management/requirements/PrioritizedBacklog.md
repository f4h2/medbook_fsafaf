# Prioritized Backlog (MoSCoW): Dynamic Appointment Rescheduling & Waiting List Management
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Vai trò**: Senior Business Analyst  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. Nguyên Tắc & Yếu Tố Đánh Giá Ưu Tiên (MoSCoW Framework)
Đề xuất mức độ ưu tiên cho từng User Story được xem xét dựa trên 6 yếu tố cốt lõi:
1. **Business Value:** Giá trị mang lại cho bệnh nhân, bác sĩ và bệnh viện.
2. **Mức độ cần thiết cho luồng chính:** Có nằm trên luồng cốt lõi (Core Critical Flow) để giải phóng slot và ghép nối hay không.
3. **Mối quan hệ phụ thuộc (Dependencies):** Các story nền tảng phải được triển khai trước.
4. **Rủi ro nếu không triển khai:** Nguy cơ thất thoát công suất, lỗi dữ liệu hoặc gián đoạn hoạt động.
5. **Khả năng tận dụng hệ thống hiện có:** Tái sử dụng bảng `slots`, `appointments` và Express routes sẵn có.
6. **Độ phức tạp triển khai (Complexity):** Thời gian và công sức ước tính trong phạm vi 1 Sprint.

*Quy ước:*
- **Must Have:** Bắt buộc phải có để tạo Minimum Viable Product (MVP). Không có thì hệ thống không vận hành được.
- **Should Have:** Quan trọng nhưng có thể lùi sang Sprint tiếp theo nếu thời gian gấp rút.
- **Could Have:** Tiện ích gia tăng, chỉ làm khi còn dư nguồn lực.
- **Won't Have:** Chưa xem xét trong phiên bản hiện tại.

---

## 2. Bảng Prioritized Backlog

| User Story | AI đề xuất | Human quyết định | Lý do & Yếu tố cân nhắc (Business Value, Phụ thuộc, Độ phức tạp) |
| :--- | :---: | :---: | :--- |
| **US-01: Đăng ký danh sách chờ**<br>*(Bệnh nhân đăng ký khi hết slot)* | **Must Have** | **Must Have** | **Entry Point bắt buộc:** Là điểm khởi đầu để thu thập nhu cầu chờ khám. Không có story này thì toàn bộ hệ thống waiting list không có dữ liệu đầu vào. Tận dụng bảng `specializations` và `doctors` hiện có. Độ phức tạp: Thấp. |
| **US-02: Khớp bác sĩ linh hoạt**<br>*(Tùy chọn any_doctor vs đích danh)* | **Should Have** | **Must Have** | **Human nâng lên Must Have:** Bệnh nhân khám chuyên khoa rất cần sự linh hoạt: ca khám thường chấp nhận bất kỳ bác sĩ nào để được khám sớm, trong khi ca mạn tính cần đúng bác sĩ quen. Nếu không có ở MVP, tỷ lệ từ chối đề xuất sẽ rất cao. Độ phức tạp: Thấp (1 trường boolean). |
| **US-03: Nhận đề xuất & Phản hồi 15p**<br>*(Banner đếm ngược, Chấp nhận/Từ chối)* | **Must Have** | **Must Have** | **Luồng nghiệp vụ cốt lõi:** Đảm bảo quyền tự quyết của người bệnh. Nếu không có cơ chế phản hồi, hệ thống không thể tự động chốt lịch chính thức vào bảng `appointments`. Độ phức tạp: Trung bình. |
| **US-04: Bệnh nhân chủ động hủy lượt**<br>*(Rút khỏi danh sách khi hết nhu cầu)* | **Should Have** | **Must Have** | **Human nâng lên Must Have:** Bệnh nhân có thể tự khỏi hoặc đã đi khám nơi khác. Nếu không cho hủy, hệ thống sẽ đề xuất slot cho người không còn nhu cầu, làm lãng phí 15 phút chờ đợi của người bệnh khác. Độ phức tạp: Rất thấp (1 API DELETE). |
| **US-05: Tự động ghép slot khi có ca hủy**<br>*(Thuật toán ưu tiên 3 tầng)* | **Must Have** | **Must Have** | **Trái tim của hệ thống (Core Engine):** Giải quyết trực tiếp Pain Point lớn nhất: lãng phí slot trống khi bệnh nhân hủy lịch. Tự động hóa thay thế hoàn toàn nhân viên gọi điện thủ công. Độ phức tạp: Trung bình cao. |
| **US-06: Hoàn trả lượt khi slot bị hủy vì bác sĩ bận**<br>*(Bảo lưu quyền chờ khi slot bị hủy)* | **Could Have** | **Must Have** | **Human nâng lên Must Have (Quy tắc y đức & CSAT):** AI coi đây là edge case hiếm gặp nên xếp Could Have. Nhưng Human xác định đây là tình huống bác sĩ bận cấp cứu thường xuyên xảy ra ở bệnh viện; nếu không hoàn trả ưu tiên cho bệnh nhân, họ sẽ bị mất lượt oan ức và khiếu nại. |
| **US-07: Nhân viên thêm ca khẩn cấp**<br>*(Staff gán mức priority = urgent)* | **Must Have** | **Must Have** | **Chuẩn mực phân loại y tế (Triage):** Đảm bảo ca bệnh nặng cấp bách được ưu tiên cứu chữa trước các ca khám định kỳ thông thường. Đem lại Business Value nhân văn cao nhất cho bệnh viện. Độ phức tạp: Thấp. |
| **US-08: Nhân viên hỗ trợ hủy lượt hộ**<br>*(Xem danh sách & hủy qua điện thoại)* | **Should Have** | **Must Have** | **Tính bao hàm (Inclusivity):** Giúp tiếp tân hỗ trợ nhóm bệnh nhân cao tuổi không sử dụng điện thoại thông minh hoặc internet. Tận dụng giao diện quản trị nhân viên hiện có. Độ phức tạp: Thấp. |
| **US-09: Quét quá hạn tự động 15 phút**<br>*(Sweeper dọn dẹp và chuyển tiếp)* | **Must Have** | **Must Have** | **Tự động hóa hoàn toàn:** Tránh tình trạng slot khám bị "treo" vĩnh viễn ở trạng thái `reserved` nếu bệnh nhân không phản hồi. Giải phóng tài nguyên kịp thời cho người khác. Độ phức tạp: Trung bình. |
| **US-10: Bỏ qua xung đột lịch cá nhân**<br>*(SCHEDULE_CONFLICT)* | **Should Have** | **Must Have** | **Toàn vẹn lịch khám:** Ngăn ngừa việc một bệnh nhân được xếp 2 lịch khám cùng giờ tại 2 chuyên khoa khác nhau, gây xung đột không thể giải quyết tại phòng khám. Tận dụng query kiểm tra bảng `appointments`. |
| **US-11: Khóa an toàn chống Double Booking**<br>*(SELECT ... FOR UPDATE)* | **Must Have** | **Must Have** | **Yêu cầu sống còn về dữ liệu:** Bắt buộc tuân thủ Hiến pháp MedBook (ADR-004) để triệt tiêu 100% nguy cơ 2 bệnh nhân cùng đặt thành công 1 slot khám trong tích tắc. Độ phức tạp: Trung bình (PostgreSQL Transaction). |
| **US-12: Thông báo đẩy Web Push**<br>*(Push Notification khi đóng tab web)* | **Should Have** | **Should Have** | Giúp bệnh nhân nhận thông báo ngay cả khi không nhìn màn hình MedBook. Tuy nhiên, ở phiên bản MVP, cơ chế Web Banner polling khi mở tab đã đủ để nghiệm thu luồng nghiệp vụ. Dành cho Sprint 2. |
| **US-13: Gửi tin nhắn SMS / Zalo OTP**<br>*(Tích hợp Twilio / Zalo ZNS gateway)* | **Must Have** | **Won't Have** | **Human hạ xuống Won't Have:** AI đề xuất Must Have vì cho rằng SMS phổ biến với người bệnh. Nhưng Human bác bỏ vì: (1) Vi phạm Hiến pháp MedBook (Nguyên tắc II: Không thêm dependency ngoài); (2) Tốn chi phí phát sinh SMS; (3) Môi trường demo chỉ yêu cầu chạy local web app. |
| **US-14: Đặt cọc tiền giữ chỗ trực tuyến**<br>*(Tích hợp cổng thanh toán VNPay)* | **Could Have** | **Won't Have** | Chưa phù hợp với chính sách khám bệnh bảo hiểm y tế hiện hành và tạo thêm rào cản tiếp cận cho bệnh nhân nghèo. Loại bỏ khỏi phạm vi hiện tại. |

---

## 3. Trả Lời Các Câu Hỏi Thảo Luận (Discussion Questions)

### 1. AI và Human có lựa chọn mức ưu tiên khác nhau không?
> **Trả lời:** **CÓ, có sự khác biệt rõ rệt** ở một số User Stories then chốt (như US-02, US-06, US-13).

### 2. Nguyên nhân khác biệt giữa AI và Human là gì?
> **Trả lời:**  
> - **AI đánh giá dựa trên mức độ phổ biến lý thuyết và tính năng hấp dẫn:** AI thường ưu tiên tích hợp SMS/Email bên thứ ba (US-13) vì cho rằng đây là chuẩn mực của các app hiện đại, đồng thời coi các tình huống bác sĩ hủy lịch đột xuất (US-06) là "edge case kỹ thuật ít gặp" nên xếp ưu tiên thấp.  
> - **Human đánh giá dựa trên bối cảnh thực tế và ràng buộc dự án:** Human hiểu rõ **Hiến pháp MedBook cấm cài thư viện ngoài**, hiểu được thực tế bệnh viện bác sĩ bận mổ cấp cứu là chuyện hàng ngày, và đặt trải nghiệm y đức của người bệnh lên trên công nghệ hào nhoáng.

### 3. Quyết định ưu tiên nào phụ thuộc vào giá trị nghiệp vụ mà AI khó tự xác định?
> **Trả lời:** Quyết định về **US-06 (Hoàn trả lượt chờ với ưu tiên cao khi slot bị hủy vì bác sĩ bận)** và **US-07 (Quyền ưu tiên cấp cứu `urgent` của nhân viên y tế)**. Đây là những giá trị y tế đặc thù mang tính đạo đức và lâm sàng, máy móc AI không thể tự lượng hóa nếu không có sự định hướng từ các chuyên gia y tế con người.

### 4. Có User Story nào AI đánh giá cao nhưng nhóm cho rằng chưa nên triển khai không?
> **Trả lời:** **US-13 (Tích hợp SMS qua Twilio/SendGrid)**. AI đề xuất mức **Must Have**, nhưng nhóm quyết định chuyển thành **Won't Have** cho phiên bản này. Lý do: Bảo vệ tính độc lập của kiến trúc (chạy trọn vẹn trong Docker Compose offline), tránh phát sinh chi phí gateway và tuân thủ tuyệt đối Hiến pháp dự án.

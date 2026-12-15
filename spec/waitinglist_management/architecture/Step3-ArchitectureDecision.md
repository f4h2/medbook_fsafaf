# Step 3: Architecture Decision (Đánh Giá Trade-off & Ra Quyết Định Kiến Trúc)
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Tính năng**: Dynamic Appointment Rescheduling & Waiting List Management  
**Vai trò**: Software Architect & Independent Architecture Reviewer  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. Xác Định Các Tiêu Chí Đánh Giá Cốt Lõi Trong Bối Cảnh MedBook

Không áp dụng các tiêu chí chung chung một cách máy móc, nhóm Architect chọn lọc 10 tiêu chí có ý nghĩa quyết định đối với sự thành bại của dự án MedBook dựa trên Task-specific Context và Hiến pháp dự án:

1. **Phù hợp kiến trúc hiện tại (Weight: 15%):** Khả năng khớp với mô hình Monolith 3 tầng (Route $\rightarrow$ Service $\rightarrow$ Repository) và tuân thủ Hiến pháp MedBook (Zero external runtime dependency).
2. **Độ đơn giản triển khai (Weight: 10%):** Mức độ dễ dàng khi viết mã nguồn, không đòi hỏi cấu hình mạng phức tạp hay thiết lập hạ tầng phụ trợ.
3. **Khả năng bảo trì (Maintainability - Weight: 10%):** Dễ đọc, dễ khoanh vùng lỗi (Troubleshooting), dễ viết Unit/Integration Tests.
4. **Khả năng mở rộng (Scalability - Weight: 10%):** Năng lực chịu tải khi số lượng bệnh nhân và yêu cầu chờ tăng lên trong tương lai.
5. **Độ tin cậy & Tính bền vững (Reliability & Durability - Weight: 15%):** Trạng thái đếm ngược 15 phút không bị mất khi ứng dụng crash hoặc redeploy; ngăn ngừa triệt để Double Booking.
6. **Security & Privacy (Weight: 10%):** Bảo vệ dữ liệu khám chữa bệnh, kiểm soát IDOR và tuân thủ phân quyền y tế (RBAC).
7. **Chi phí vận hành (Operational Cost - Weight: 10%):** Chi phí tài nguyên phần cứng, server/container, và phí dịch vụ bên thứ ba (bằng 0 đối với giải pháp on-premise local).
8. **Khả năng rollback (Weight: 5%):** Khả năng khôi phục trạng thái ban đầu nhanh chóng nếu việc release gặp sự cố mà không làm mất dữ liệu lịch khám cũ.
9. **Mức độ phù hợp với đội ngũ (Team Fit - Weight: 10%):** Tương thích với năng lực kỹ thuật của team (Node.js, Express, PostgreSQL thô, không chuyên về Distributed Systems).
10. **Thời gian triển khai (Time to Market - Weight: 5%):** Khả năng hoàn thành và nghiệm thu trong phạm vi 1 Sprint phát triển.

---

## 2. Phân Tích So Sánh Chi Tiết 03 Phương Án Kiến Trúc

### 2.1. Phương Án A: Monolith với Bộ đếm RAM (In-Memory Timer)
- **Điểm mạnh:**
  - Thời gian triển khai nhanh nhất, logic viết bằng `setTimeout()` native rất đơn giản.
  - Tận dụng 100% các route, middleware và connection pool hiện có mà không cần tạo thêm worker service.
- **Hạn chế:**
  - **Độ tin cậy bằng 0 (Zero Durability):** Dữ liệu timer nằm trong RAM. Khi server bị khởi động lại, redeploy hoặc crash, toàn bộ các lượt đếm ngược 15 phút đang chạy sẽ bị xóa sạch; các slot bị kẹt ở trạng thái `reserved` vĩnh viễn và không bao giờ được giải phóng.
  - Không thể chạy môi trường đa tiến trình (Clustering / Load Balancing) vì các tiến trình không chia sẻ bộ nhớ RAM với nhau.
- **Trade-off quan trọng:** Đánh đổi độ tin cậy và an toàn dữ liệu y tế để lấy tốc độ phát triển mã nguồn ban đầu.
- **Căn cứ Requirement & Impact Analysis:** Vi phạm nghiêm trọng yêu cầu phi chức năng về Reliability (R-04) và `AC-03.4` (Tự động thu hồi slot sau 15 phút).
- **Risk & Assumption:** Giả định server Node.js chạy liên tục 24/7 mà không bao giờ bị restart hoặc lỗi ngoài ý muốn (giả định phi thực tế trong môi trường production).
- **Thông tin cần xác nhận:** Bệnh viện có chấp nhận việc mất dữ liệu và treo slot mỗi khi kỹ thuật viên khởi động lại server hay không? (Chắc chắn KHÔNG).

### 2.2. Phương Án B: Monolith với Persistent Database-Backed Sweeper
- **Điểm mạnh:**
  - **Độ tin cậy và tính bền vững tuyệt đối:** Mốc hết hạn `expires_at` được lưu trực tiếp trong PostgreSQL. Dù server sập nguồn 100 lần thì khi khởi động lại, tiến trình `startup scan` sẽ quét và thu hồi ngay lập tức các slot quá hạn.
  - **Tuân thủ 100% Hiến pháp MedBook:** Không cài đặt bất kỳ runtime dependency ngoài nào (không Redis, không RabbitMQ, không Cron ngoài). Chạy trọn vẹn trong 1 container Docker duy nhất.
  - **Triệt tiêu tranh chấp đồng thời (Race Condition):** Cơ chế khóa dòng `SELECT ... FOR UPDATE` (ADR-004) bảo vệ 100% tính nguyên tử, triệt tiêu nguy cơ Double Booking.
  - Đảm bảo 14/14 integration tests hiện có tiếp tục PASS.
- **Hạn chế:**
  - Việc thu hồi slot có độ trễ tối đa 60 giây (theo chu kỳ chạy của sweeper worker), không đạt mức chính xác mili-giây như timer RAM.
  - Thêm một lượng query định kỳ nhỏ vào Database (`SELECT ... WHERE expires_at < NOW()`).
- **Trade-off quan trọng:** Chấp nhận độ trễ thu hồi trong phạm vi $\le 60$ giây để đổi lấy tính toàn vẹn dữ liệu, độ bền vững tuyệt đối và không phát sinh chi phí hạ tầng.
- **Căn cứ Requirement & Impact Analysis:** Đáp ứng trọn vẹn 11/11 User Stories, bao phủ đầy đủ các quy tắc nghiệp vụ `BR-WL-01` đến `BR-WL-08`, khắc phục triệt để các rủi ro R-03, R-04, R-05 đã nêu trong Requirement Review.
- **Risk & Assumption:** Cần đảm bảo index trên cột `(status, expires_at)` để câu query sweeper chạy trong thời gian $\le 5\text{ms}$.
- **Thông tin cần xác nhận:** Xác nhận từ Product Owner/Phòng khám: Đồng ý rằng slot hết hạn sau 15 phút có thể được thu hồi trong khoảng từ 15 phút 01 giây đến 15 phút 59 giây.

### 2.3. Phương Án C: Distributed Event-Driven & Queue Architecture (Redis + RabbitMQ)
- **Điểm mạnh:**
  - Khả năng mở rộng tải độc lập (Horizontal Scalability) rất lớn; có thể scale hàng trăm worker tiêu thụ danh sách chờ mà không ảnh hưởng đến app chính.
  - Độ chính xác thời gian delayed job đạt mức mili-giây, hỗ trợ retry và dead-letter-queue chuyên nghiệp.
- **Hạn chế:**
  - **Vi phạm trực tiếp Hiến pháp MedBook (Nguyên tắc II):** Đưa thêm 3 service bên ngoài (Redis, RabbitMQ, Worker process) vào hệ thống.
  - **Độ phức tạp vượt ngưỡng (Over-engineering):** Đòi hỏi triển khai Distributed Transaction (Saga pattern) để đồng bộ giữa PostgreSQL và Message Broker; phát sinh rủi ro Eventual Consistency dẫn đến việc slot bị đặt trùng trước khi event kịp tới nơi.
  - Đội ngũ kỹ thuật phải duy trì, cấu hình mạng và giám sát nhiều container khác nhau.
- **Trade-off quan trọng:** Đánh đổi sự đơn giản, tính nhất quán tức thời và vi phạm ràng buộc dự án để lấy năng lực mở rộng tải cho tương lai xa.
- **Căn cứ Requirement & Impact Analysis:** Không cần thiết vì quy mô phòng khám MedBook chỉ ở mức dưới 100 TPS, cơ sở dữ liệu PostgreSQL đơn lẻ đủ sức gánh tải mà không gặp bất kỳ điểm nghẽn nào.
- **Risk & Assumption:** Giả định hệ thống cần phục vụ hàng triệu người dùng cùng lúc (thực tế MedBook là hệ thống quản lý phòng khám quy mô vừa). Nguy cơ lỗi mạng phân tán (Split-brain / Network partition).
- **Thông tin cần xác nhận:** Bệnh viện có ngân sách và nhân sự chuyên biệt để vận hành cụm phân tán Redis/RabbitMQ hay không?

---

## 3. Khuyến Nghị Của Software Architect & Rationale

**Khuyến nghị chính thức:** Lựa chọn **Phương Án B (Monolith + Persistent Database-Backed Sweeper)** làm kiến trúc chuẩn mực để triển khai tính năng Waiting List cho MedBook.

**Lý do cốt lõi (Rationale):**
1. **Tuân thủ tuyệt đối Hiến pháp dự án:** Giữ đúng nguyên tắc "Zero external runtime dependency", đóng gói hoàn chỉnh trong Node.js + Express + PostgreSQL.
2. **Đảm bảo tính mạng dữ liệu y tế (Medical Data Integrity):** Không thể chấp nhận phương án mất mát dữ liệu như Option A, cũng không thể chấp nhận sự bất định của giao dịch phân tán như Option C. Khóa dòng PostgreSQL là giải pháp chuẩn công nghiệp mạnh mẽ nhất cho bài toán chống Double Booking.
3. **Chi phí tối ưu và rủi ro thấp nhất:** Thời gian triển khai nhanh, dễ kiểm thử tự động, phù hợp tuyệt đối với năng lực đội ngũ.

---

## 4. Phản Biện Của Architecture Reviewer Độc Lập

Nhằm đảm bảo tính khách quan và phát hiện các điểm mù kỹ thuật, một **Software Architecture Reviewer độc lập** đưa ra các luận điểm phản biện như sau:

### 4.1. Chỉ ra các giả định chưa hợp lý của Software Architect
- *Giả định:* Architect giả định chu kỳ quét 60 giây của Worker là "hoàn toàn không ảnh hưởng đến trải nghiệm người bệnh".
  - *Phản biện:* Trong trường hợp giờ cao điểm, nếu một slot trống bị giữ thêm 59 giây do chưa tới chu kỳ quét, người chờ tiếp theo có thể không kịp nhận đề xuất trước giờ khám (ví dụ slot cách giờ hiện tại chỉ 30 phút).
- *Giả định:* Architect giả định MedBook sẽ chỉ chạy ở mô hình Single Instance (1 Node process duy nhất).
  - *Phản biện:* Nếu bệnh viện quyết định scale ngang (Horizontal Scaling) lên 2-3 container Node.js phía sau Nginx Load Balancer, các tiến trình Sweeper ở các node khác nhau có thể quét trùng lặp cùng một slot quá hạn.

### 4.2. Phát hiện các rủi ro còn bỏ sót
- **Rủi ro cạn kiệt Connection Pool (Pool Exhaustion):** Nếu câu truy vấn của Sweeper bị block hoặc lock kéo dài do một transaction khác, nó có thể giữ connection của pool và gây nghẽn các API đặt lịch bình thường.
- **Rủi ro dồn cục tải lúc khởi động (Startup Thundering Herd):** Nếu server bị restart sau khi sập nguồn nhiều giờ, hàng trăm slot quá hạn cùng được xử lý lúc startup có thể gây spike CPU/IO trên database.

### 4.3. Các trường hợp mà một phương án khác sẽ phù hợp hơn
- **Phương án C sẽ phù hợp hơn khi:** Bệnh viện mở rộng quy mô thành chuỗi bệnh viện đa chi nhánh trên toàn quốc, có hàng triệu người dùng trực tuyến và yêu cầu gửi hàng trăm ngàn tin nhắn Push/SMS trong tích tắc. Khi đó, kiến trúc hướng sự kiện phân tán là bắt buộc.
- **Phương án A sẽ phù hợp hơn khi:** Làm bản thử nghiệm Prototype trong 24 giờ cho cuộc thi Hackathon, nơi mà sự cố restart server không được tính tới.

### 4.4. Các câu hỏi Software Architect bắt buộc phải giải quyết trước khi chốt thiết kế
1. *Cơ chế Sweeper đã có câu lệnh `FOR UPDATE SKIP LOCKED` để sẵn sàng cho môi trường đa instance chưa?*
   $\rightarrow$ **Kiến trúc sư xác nhận:** Đã bổ sung `SKIP LOCKED` vào thiết kế query của Sweeper.
2. *Làm thế nào để hạn chế trễ slot khi bệnh nhân chủ động bấm Từ chối?*
   $\rightarrow$ **Kiến trúc sư xác nhận:** Khi bệnh nhân bấm Từ chối (`decline`), hệ thống kích hoạt ghép nối ngay lập tức (Event-driven nội bộ), không cần đợi chu kỳ 60s của Sweeper. Chu kỳ 60s chỉ dành riêng cho ca bệnh nhân bỏ quên máy (Timeout).

---

## 5. Bảng Ma Trận Đánh Giá Trade-off (Trade-off Matrix)

*Thang điểm: 1 (Kém nhất) đến 10 (Xuất sắc nhất). Điểm tổng = $\sum (\text{Điểm} \times \text{Trọng số})$.*

| Tiêu chí đánh giá | Trọng số | Phương án A (Timer RAM) | Phương án B (DB Sweeper) | Phương án C (Queue Phân Tán) |
| :--- | :---: | :---: | :---: | :---: |
| **Phù hợp kiến trúc hiện tại** | 15% | 8 / 10 | **10 / 10** | 3 / 10 |
| **Độ đơn giản triển khai** | 10% | **10 / 10** | 9 / 10 | 4 / 10 |
| **Khả năng bảo trì** | 10% | 7 / 10 | **9 / 10** | 5 / 10 |
| **Khả năng mở rộng** | 10% | 4 / 10 | 7 / 10 | **10 / 10** |
| **Độ tin cậy & Tính bền vững** | 15% | 2 / 10 | **10 / 10** | 8 / 10 |
| **Security & Privacy** | 10% | 8 / 10 | **10 / 10** | 7 / 10 |
| **Chi phí vận hành** | 10% | **10 / 10** | **10 / 10** | 4 / 10 |
| **Khả năng rollback** | 5% | 9 / 10 | **9 / 10** | 5 / 10 |
| **Mức độ phù hợp với đội ngũ** | 10% | **10 / 10** | **10 / 10** | 4 / 10 |
| **Thời gian triển khai** | 5% | **10 / 10** | 9 / 10 | 4 / 10 |
| **TỔNG ĐIỂM CÓ TRỌNG SỐ** | **100%** | **7.15 / 10** | 🏆 **9.45 / 10** | **5.45 / 10** |

---

## 6. Quyết Định Kiến Trúc (Architecture Decision Record)

| Nội dung | Quyết định của nhóm kỹ thuật |
| :--- | :--- |
| **Phương án AI đề xuất cao nhất** | Ban đầu AI đề xuất **Phương án C (Distributed Event-Driven với Redis + RabbitMQ)** vì đánh giá cao trên lý thuyết về khả năng scale mở rộng và độ trễ mili-giây. |
| **Phương án nhóm lựa chọn** | **Phương án B: Monolith mở rộng dựa trên PostgreSQL Transaction Lock & Persistent Database Sweeper**. |
| **Lý do lựa chọn** | 1. **Tuân thủ tuyệt đối Hiến pháp dự án MedBook (Nguyên tắc II):** Giữ nguyên tắc 0 external dependency, chạy trọn gói trong Docker Compose hiện tại.<br>2. **Độ tin cậy & Tính bền vững (100% Durability):** Lưu hạn giờ trong Database, không sợ mất dữ liệu khi server sập nguồn hoặc restart.<br>3. **Triệt tiêu Double Booking (ADR-004):** Khóa dòng `SELECT ... FOR UPDATE` bảo vệ toàn vẹn lịch khám y tế.<br>4. **Phù hợp năng lực thực tế:** Đạt điểm cao nhất ở Ma trận Trade-off (9.45/10), hoàn thành an toàn trong 1 Sprint. |
| **Trade-off chấp nhận** | Chấp nhận việc xử lý timeout đối với ca bệnh nhân không phản hồi có độ trễ dao động từ 1 đến 60 giây (theo chu kỳ chạy của sweeper), đổi lấy độ bền vững dữ liệu và sự đơn giản kiến trúc. Riêng ca bấm Từ chối chủ động thì nhả slot ngay lập tức. |
| **Rủi ro còn lại & Biện pháp kiểm soát** | • *Rủi ro quét trùng khi chạy nhiều Node:* Thêm mệnh đề `FOR UPDATE SKIP LOCKED` vào câu truy vấn của Sweeper Worker.<br>• *Rủi ro phá vỡ constraint cũ:* Chuẩn bị script migration `ALTER TABLE slots DROP CONSTRAINT ... ADD CONSTRAINT ...` an toàn trước khi deploy.<br>• *Rủi ro nghẽn pool DB:* Sweeper chỉ mở transaction ngắn, query trên index `(status, expires_at)` với thời gian thực thi $< 5\text{ms}$. |

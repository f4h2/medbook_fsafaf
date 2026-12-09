# WB-3 · Activity 1 — Slide trình bày

Chức năng: Danh sách chờ (Waiting List) cho MedBook · Task: CT-01 — Bệnh nhân đăng ký danh sách chờ
16 slide · speaking note tổng khoảng 9 phút. Nếu chỉ có 5 phút, có thể bỏ slide 11 và slide 13. Slide 7, 9, 10 là phần bổ sung về CT-01 (quy trình thực hiện, quy trình xử lý, demo).

---

## Slide 1 — Dùng AI để phát triển chức năng Danh sách chờ cho MedBook
<!-- layout: title -->

WB-3 · Activity 1 — AI-Assisted Development
Task thực hiện: CT-01 — Bệnh nhân đăng ký vào danh sách chờ

**Speaking note (~20 giây):**
Chào thầy và các bạn. Nhóm em xin trình bày kết quả Activity 1: dùng AI để hỗ trợ phát triển chức năng danh sách chờ cho hệ thống MedBook. Nhóm sẽ đi từ bài toán, tài liệu đầu vào, cách chia việc, những gì đã làm, cách kiểm chứng, và cuối cùng là quyết định có bàn giao cho QA hay không.

---

## Slide 2 — Bài toán của bệnh viện
<!-- layout: bullets -->

- Khi bệnh nhân hủy lịch hoặc bác sĩ đổi lịch, bệnh viện xuất hiện những khung giờ khám bị trống.
- Hiện nay nhân viên phải tự rà danh sách, gọi điện cho từng bệnh nhân và cập nhật lịch bằng tay, nên vừa mất thời gian vừa dễ sai sót.
- Hậu quả là khung giờ bị bỏ phí, bệnh nhân phải chờ lâu, còn nhân viên thì quá tải.
- Vì vậy bệnh viện muốn có chức năng danh sách chờ: hệ thống tự tìm bệnh nhân phù hợp và mời họ vào khung giờ vừa trống.

**Speaking note (~30 giây):**
Bài toán bắt đầu từ thực tế ở bệnh viện. Mỗi khi có lịch bị hủy hay bác sĩ đổi lịch, sẽ có những khung giờ trống. Hiện nay nhân viên phải tự làm mọi thứ bằng tay: xem danh sách, so sánh từng người, gọi điện và cập nhật lịch. Cách làm này chậm và dễ sai, nên nhiều khung giờ bị bỏ trống trong khi vẫn còn nhiều người đang chờ khám. Chức năng danh sách chờ ra đời để tự động hóa toàn bộ quá trình đó.

---

## Slide 3 — Đầu vào: bộ tài liệu đặc tả từ tuần 2
<!-- layout: table -->

| Tài liệu tuần 2 | Nhóm dùng để làm gì |
| --- | --- |
| User Stories | Biết người dùng cần gì, ví dụ "bệnh nhân muốn đăng ký chờ khi hết lịch trống". |
| Acceptance Criteria | Biết khi nào chức năng được coi là làm đúng, dùng để viết test. |
| Business Rules | Biết các quy tắc bắt buộc, ví dụ "mỗi chuyên khoa chỉ có một lượt chờ". |
| Requirement Clarification Log | Biết các câu hỏi đã được bệnh viện trả lời và chốt. |
| Architecture Blueprint | Biết cấu trúc dữ liệu, API và cách tổ chức code đã được duyệt. |

- File đặc tả tổng hợp mà WB-3 nhắc tới không có trong repo, nên nhóm dùng trực tiếp bộ tài liệu tuần 2 làm đầu vào và ghi rõ điều này trong báo cáo.

**Speaking note (~35 giây):**
Đầu vào của nhóm là bộ tài liệu đặc tả đã làm ở tuần 2. User Story cho biết người dùng cần gì. Acceptance Criteria cho biết khi nào thì chức năng được coi là đúng, và đây cũng là căn cứ để viết test. Business Rules là các quy tắc bắt buộc. Clarification Log ghi lại những câu hỏi đã được bệnh viện trả lời, ví dụ mỗi bệnh nhân được giữ tối đa bao nhiêu lượt chờ. Cuối cùng, Architecture Blueprint mô tả cấu trúc dữ liệu và API đã được duyệt. Đề bài có nhắc một file đặc tả tổng hợp, nhưng file này không có trong repo, nên nhóm dùng trực tiếp bộ tài liệu tuần 2 và ghi rõ điều đó trong báo cáo.

---

## Slide 4 — Chia chức năng lớn thành 11 task nhỏ
<!-- layout: table -->

| Nhóm task | Nội dung chính |
| --- | --- |
| CT-01 | Bệnh nhân đăng ký vào danh sách chờ — task nền móng |
| CT-02 đến CT-04 | Nhân viên đăng ký hộ ca khẩn cấp; bệnh nhân xem và hủy lượt chờ |
| CT-05 đến CT-09 | Ghép bệnh nhân vào khung giờ trống, giữ chỗ 15 phút, chấp nhận hoặc từ chối, tự thu hồi khi quá hạn |
| CT-10, CT-11 | Nhân viên xem danh sách chờ; giao diện web |

- "CT" là viết tắt của Coding Task, tức task lập trình; mã số do nhóm đặt khi dùng AI phân rã chức năng.
- Mỗi task có thể làm và kiểm thử độc lập, và AI chỉ ra luôn task nào phải làm trước task nào.

**Speaking note (~35 giây):**
Chức năng danh sách chờ khá lớn, nên nhóm không yêu cầu AI làm hết trong một lần. Nhóm dùng công cụ Spec-Kit để AI chia chức năng thành 11 task nhỏ, đặt mã từ CT-01 đến CT-11, trong đó CT là viết tắt của Coding Task. Các task được gom thành bốn nhóm: đăng ký chờ, quản lý lượt chờ, ghép bệnh nhân vào khung giờ trống, và phần dành cho nhân viên cùng giao diện. AI cũng vẽ ra quan hệ phụ thuộc, nên nhóm biết task nào cần làm trước.

---

## Slide 5 — Vì sao chọn CT-01 và CT-01 dựa trên tài liệu nào
<!-- layout: table -->

| Nội dung của CT-01 | Căn cứ trong spec tuần 2 của nhóm |
| --- | --- |
| Bệnh nhân đăng ký chờ, chọn bác sĩ bất kỳ hoặc chỉ định | User Story US-01, US-02 |
| Đăng ký thành công, chỉ định bác sĩ, chặn đăng ký trùng | Acceptance Criteria AC-01.1 đến AC-01.3 |
| Mỗi chuyên khoa một lượt chờ; mặc định chấp nhận mọi bác sĩ | Business Rules BR-WL-01, BR-WL-02 |
| Bảng dữ liệu danh sách chờ và API đăng ký | Architecture Blueprint, Impact Analysis |

- Nguồn: bộ spec tuần 2 do Quân soạn (repo it5433-vibe-coding, thư mục documents/week2), được nhóm thống nhất làm đầu vào.
- Nhóm chọn CT-01 vì mọi task khác đều cần dữ liệu danh sách chờ, task vừa sức 35 phút, và chỉ thêm mới nên không ảnh hưởng tới chức năng đang chạy.

**Speaking note (~35 giây):**
Nhóm chọn CT-01 vì ba lý do. Thứ nhất, đây là nền móng: muốn ghép bệnh nhân vào khung giờ trống thì trước hết phải có danh sách chờ. Thứ hai, task vừa sức trong 35 phút, chỉ gồm một bảng dữ liệu, một API và ba tiêu chí chấp nhận. Thứ ba, task chỉ thêm mới nên không làm hỏng chức năng cũ.
Bảng trên slide cho thấy mỗi phần của CT-01 đều có căn cứ rõ ràng trong bộ spec tuần 2 mà nhóm thống nhất dùng, là phần do bạn Quân soạn: nhu cầu lấy từ User Story US-01 và US-02, tiêu chí đúng sai từ AC-01.1 đến AC-01.3, và quy tắc từ BR-WL-01 và BR-WL-02. AI không tự đặt thêm quy tắc nào.

---

## Slide 6 — Quy trình làm việc: tài liệu trước, code sau
<!-- layout: flow -->

**Lập kế hoạch → Chuẩn bị ngữ cảnh → Viết code → Kiểm thử → Review → Quality Gate**

- Ở mỗi bước, AI làm và tạo ra một tài liệu kết quả, còn nhóm đọc lại và quyết định có chấp nhận hay không.
- AI chỉ được viết code sau khi tài liệu kế hoạch và ngữ cảnh của task đã sẵn sàng, đúng nguyên tắc "tài liệu trước, code sau" của dự án.
- Kết quả là 7 tài liệu, từ kế hoạch task đến tài liệu bàn giao cho QA, và lịch sử commit cũng thể hiện đúng thứ tự này.

**Speaking note (~35 giây):**
Nhóm làm theo sáu bước của WB-3. Đầu tiên AI lập kế hoạch và chia task. Tiếp theo, AI chỉ lọc ra những thông tin liên quan trực tiếp tới CT-01, gọi là ngữ cảnh phát triển. Sau đó mới viết code, viết test, cho AI review, và cuối cùng tổng hợp lại ở Quality Gate.
Điểm quan trọng là AI chỉ được viết code khi tài liệu đã sẵn sàng. Ở lần chạy thử đầu tiên, AI nhảy thẳng vào viết code, nên nhóm đã dừng lại, sửa prompt để bắt buộc đúng thứ tự, rồi mới chạy lại.

---

## Slide 7 — Quy trình thực hiện CT-01: mỗi bước một đầu ra
<!-- layout: 6 thẻ đánh số (2 hàng × 3) + ô điểm dừng cho con người -->

| Bước | Việc chính | Đầu ra |
| --- | --- | --- |
| 0. Lập kế hoạch | Chia 11 task, chọn CT-01 | `task-plan.md` |
| 1. Chuẩn bị ngữ cảnh | Lọc US, AC, BR liên quan CT-01 | `development-context.md` |
| 2. Viết code | Route → Service → Repository, bảng mới | `coding-log.md` |
| 3. Kiểm thử | Viết test từ AC, chạy thật | `unit-test-report.md` |
| 4. Review | AI soát lỗi, nhóm duyệt từng ý | `review-report.md` |
| 5. Quality Gate | Chấm 6 tiêu chí, bàn giao QA | `development-handoff.md` |

**Sau mỗi bước có một điểm dừng cho con người:** nhóm đọc tài liệu đầu ra, trả lời checklist Human Review và chọn Chấp nhận, Điều chỉnh hoặc Từ chối. Chỉ khi bước trước được chấp nhận, AI mới làm bước sau.

**Speaking note (~40 giây):**
Slide này đi sâu vào quy trình riêng của CT-01. Có sáu bước, mỗi bước AI tạo ra đúng một tài liệu. Bước 0 lập kế hoạch, chia chức năng thành 11 task và chọn CT-01. Bước 1 lọc ra User Story, Acceptance Criteria và Business Rule liên quan tới CT-01, gọi là development context. Bước 2 mới viết code theo đúng ba tầng của dự án. Bước 3 viết test từ tiêu chí chấp nhận và chạy thật. Bước 4 cho AI review, nhóm duyệt từng góp ý. Bước 5 chấm sáu tiêu chí Quality Gate và lập tài liệu bàn giao cho QA.
Điểm quan trọng là ô cuối: sau mỗi bước, nhóm đều dừng lại đọc tài liệu và quyết định chấp nhận, điều chỉnh hay từ chối. AI không được tự chuyển sang bước sau.

---

## Slide 8 — CT-01 hoạt động như thế nào
<!-- layout: table -->

| Tình huống | Hệ thống xử lý |
| --- | --- |
| Bệnh nhân đăng ký chờ khoa Tim mạch, không chọn bác sĩ | Ghi nhận lượt chờ, chấp nhận bất kỳ bác sĩ nào của khoa |
| Bệnh nhân chỉ định đúng một bác sĩ quen | Ghi nhận lượt chờ chỉ dành cho bác sĩ đó |
| Bệnh nhân chọn bác sĩ không thuộc khoa đã chọn | Từ chối và báo "Bác sĩ không thuộc chuyên khoa đã chọn" |
| Bệnh nhân đăng ký lần hai cho cùng chuyên khoa | Từ chối và báo đã có lượt chờ đang hoạt động |
| Bệnh nhân tự đánh dấu mình là ca khẩn cấp | Vẫn ghi nhận ở mức thường, vì quyền khẩn cấp thuộc về nhân viên |

**Speaking note (~40 giây):**
Để dễ hình dung, đây là cách CT-01 hoạt động qua năm tình huống. Trường hợp thông thường, bệnh nhân đăng ký chờ khoa Tim mạch và không chọn bác sĩ, hệ thống sẽ chấp nhận bất kỳ bác sĩ nào của khoa. Nếu bệnh nhân muốn khám đúng bác sĩ quen, họ có thể chỉ định, và hệ thống kiểm tra bác sĩ đó có đúng khoa không.
Nếu bệnh nhân đăng ký lần thứ hai cho cùng chuyên khoa, hệ thống sẽ từ chối, vì mỗi người chỉ có một lượt chờ đang hoạt động cho mỗi khoa. Cuối cùng, bệnh nhân không thể tự gán mình là ca khẩn cấp; quyền đó dành cho nhân viên y tế, để tránh việc chen hàng.

---

## Slide 9 — Quy trình xử lý một yêu cầu đăng ký chờ
<!-- layout: flowchart — hàng trên là đường thành công, hàng dưới là các nhánh từ chối -->

**Bệnh nhân gửi yêu cầu → Kiểm tra tài khoản → Kiểm tra dữ liệu → Ghi vào danh sách chờ → Đăng ký thành công (đang chờ)**

| Bước kiểm tra | Nếu không đạt |
| --- | --- |
| Kiểm tra tài khoản: phải đăng nhập, đúng vai bệnh nhân | Từ chối · 401 / 403 |
| Kiểm tra dữ liệu: chuyên khoa có thật, bác sĩ đúng khoa | Từ chối · 400 / 404 |
| Ghi vào danh sách chờ (ưu tiên luôn là mức thường) | Từ chối · 409 — đã có lượt chờ đang hoạt động ở khoa này |

- Mỗi bước kiểm tra ứng với một quy tắc trong spec tuần 2: AC-01.2 (bác sĩ đúng khoa), AC-01.3 và BR-WL-01 (không đăng ký trùng).
- Chặn trùng được khóa ở cơ sở dữ liệu, nên 5 yêu cầu gửi cùng lúc vẫn chỉ tạo đúng 1 lượt chờ.

**Speaking note (~35 giây):**
Slide này cho thấy hệ thống xử lý một yêu cầu đăng ký chờ qua những bước nào. Hàng trên là đường đi khi mọi thứ hợp lệ: bệnh nhân gửi yêu cầu, hệ thống kiểm tra tài khoản, kiểm tra dữ liệu, ghi vào danh sách chờ và trả về thành công với trạng thái đang chờ.
Hàng dưới là ba chỗ hệ thống có thể từ chối. Chưa đăng nhập hoặc không phải bệnh nhân thì bị chặn ngay. Dữ liệu sai, ví dụ chọn bác sĩ không thuộc khoa, thì báo lỗi 400 hoặc 404. Còn nếu bệnh nhân đã có lượt chờ ở khoa đó thì báo 409. Riêng mức ưu tiên luôn là thường, vì chỉ nhân viên mới được gán khẩn cấp.

---

## Slide 10 — Demo CT-01: trước và sau thay đổi
<!-- layout: ảnh chụp giao diện thật (trái) + bảng so sánh (phải) -->

*Ảnh: giao diện bản sau thay đổi — đăng ký Tim mạch lần 2 bị chặn với mã 409 (AC-01.3).*

| AC | Trước thay đổi (cổng 4301) | Sau thay đổi (cổng 4300) |
| --- | --- | --- |
| AC-01.1 | Không có chức năng (404) | Đăng ký thành công (201) |
| AC-01.2 | Không có chức năng (404) | Lưu đúng bác sĩ chỉ định (201) |
| AC-01.3 | Không có chức năng (404) | Chặn đăng ký trùng (409) |

- Hai bản chạy song song: bản gốc cổng 4301, bản sau thay đổi cổng 4300.
- Bản sau có mục "Danh sách chờ" cho bệnh nhân, hiện rõ mã HTTP và thông báo để đối chiếu AC.
- 14 test cũ vẫn đạt ở cả hai bản, nên chức năng cũ không bị ảnh hưởng.

**Tự kiểm chứng trong 1 phút:** mở localhost:4300, đăng nhập `an@medbook.local` / `demo123` → vào "Danh sách chờ", chọn Tim mạch, bấm Đăng ký (201) → bấm lần nữa (409, đúng AC-01.3).

**Speaking note (~40 giây):**
Để chứng minh CT-01 thực sự thay đổi hệ thống, nhóm chạy song song hai bản: bản gốc ở cổng 4301 và bản sau thay đổi ở cổng 4300, rồi gửi cùng một yêu cầu tới cả hai.
Ở bản gốc, cả ba tiêu chí đều trả về lỗi 404, nghĩa là chức năng chưa tồn tại. Ở bản sau thay đổi, đăng ký lần đầu thành công, chỉ định bác sĩ được lưu đúng, và đăng ký lần hai bị chặn với mã 409. Ảnh bên trái là màn hình thật của bản sau thay đổi ở đúng tình huống đăng ký trùng. Toàn bộ 14 test cũ vẫn đạt, nên chức năng đặt lịch cũ không bị ảnh hưởng.

---

## Slide 11 — Những gì đã thay đổi trong mã nguồn
<!-- layout: flow -->

**Tiếp nhận yêu cầu → Kiểm tra quy tắc → Ghi dữ liệu → Cơ sở dữ liệu**

- Code mới chia đúng ba tầng có sẵn của MedBook: một tầng nhận yêu cầu, một tầng kiểm tra quy tắc nghiệp vụ, và một tầng làm việc với cơ sở dữ liệu.
- Hệ thống có thêm một bảng dữ liệu cho danh sách chờ và một API đăng ký, còn 16 API cũ được giữ nguyên.
- Quy tắc "mỗi chuyên khoa một lượt chờ" được khóa ngay trong cơ sở dữ liệu, nên vẫn đúng kể cả khi nhiều yêu cầu gửi tới cùng lúc.
- Nhóm không cài thêm thư viện nào, đúng ràng buộc của dự án.

**Speaking note (~35 giây):**
Về mã nguồn, nhóm giữ đúng kiến trúc ba tầng đang có của MedBook. Tầng đầu tiên nhận yêu cầu từ bệnh nhân. Tầng thứ hai kiểm tra các quy tắc nghiệp vụ, như bác sĩ có đúng khoa không. Tầng thứ ba ghi dữ liệu vào cơ sở dữ liệu.
Thay đổi chỉ gồm một bảng mới và một API mới, không đụng tới 16 API cũ. Điểm đáng chú ý là quy tắc chống đăng ký trùng không chỉ kiểm tra trong code mà còn được khóa ở cơ sở dữ liệu. Nhờ vậy, dù hai yêu cầu đến cùng một lúc, hệ thống vẫn chỉ ghi nhận một lượt.

---

## Slide 12 — Kiểm thử: chứng minh chức năng chạy đúng
<!-- layout: stats -->

| 27/27 | 1/5 | 3/3 |
| --- | --- | --- |
| test đều đạt, gồm 14 test cũ và 13 test mới | 5 yêu cầu gửi cùng lúc thì chỉ 1 yêu cầu thành công | tiêu chí chấp nhận của CT-01 đều có test chứng minh |

- Các test được viết từ tiêu chí chấp nhận chứ không phải từ code, nên chúng kiểm tra đúng điều bệnh viện cần.
- Để chắc test có tác dụng thật, nhóm thử tạm bỏ ràng buộc chống trùng trong cơ sở dữ liệu, và test lập tức báo lỗi.

**Speaking note (~40 giây):**
Để chứng minh chức năng chạy đúng, nhóm chạy toàn bộ bộ test: cả 27 test đều đạt, gồm 14 test cũ của hệ thống và 13 test mới. Việc 14 test cũ vẫn đạt cho thấy nhóm không làm hỏng chức năng đang có.
Test đáng chú ý nhất là gửi 5 yêu cầu đăng ký giống hệt nhau cùng một lúc: đúng 1 yêu cầu thành công, 4 yêu cầu còn lại bị từ chối. Nhóm còn kiểm tra ngược: tạm bỏ ràng buộc trong cơ sở dữ liệu thì test báo lỗi ngay. Như vậy test thực sự bảo vệ quy tắc, chứ không phải lúc nào cũng xanh.

---

## Slide 13 — Code review: AI phát hiện gì, nhóm xử lý ra sao
<!-- layout: table -->

| Vấn đề AI phát hiện | Mức độ | Hướng xử lý |
| --- | --- | --- |
| Tài liệu hệ thống chưa cập nhật theo bảng dữ liệu mới | Major | Đã sửa ngay, test vẫn đạt |
| Lỗi hệ thống có thể để lộ thông tin cơ sở dữ liệu | Major | Lỗi có sẵn từ code cũ, đề xuất tách thành task riêng |
| Một số trường hợp nhập sai chưa có test | Minor | Bổ sung sau khi bệnh viện duyệt câu chữ thông báo lỗi |
| Bốn góp ý nhỏ khác về cách viết code | Minor | Giữ nguyên để thống nhất với code hiện có |

- Không có lỗi mức nghiêm trọng (Critical), và mọi đề xuất của AI đều đang chờ nhóm xác nhận lần cuối.

**Speaking note (~40 giây):**
Ở bước review, AI tìm ra 8 vấn đề: 2 vấn đề quan trọng và 6 vấn đề nhỏ, không có vấn đề nghiêm trọng. Vấn đề quan trọng thứ nhất là tài liệu hệ thống chưa cập nhật theo bảng mới; vấn đề này đã được sửa ngay. Vấn đề thứ hai là khi gặp lỗi hệ thống, thông báo có thể để lộ thông tin cơ sở dữ liệu. Tuy nhiên đây là hành vi có sẵn của code cũ, sửa sẽ ảnh hưởng cả 16 API, nên nhóm đề xuất tách thành một task riêng thay vì sửa lẫn vào CT-01.
Với các góp ý nhỏ, nhóm không làm theo tất cả. Có góp ý được hoãn, có góp ý bị từ chối để giữ thống nhất với code đang có.

---

## Slide 14 — AI và con người phối hợp như thế nào
<!-- layout: two-col -->

| AI làm tốt | Con người quyết định |
| --- | --- |
| Đọc và đối chiếu nhiều tài liệu trong thời gian ngắn. | Chọn task và giới hạn phạm vi cho phù hợp thời gian. |
| Phát hiện những chỗ tài liệu mâu thuẫn với code thực tế. | Chốt các điểm tài liệu chưa rõ thay vì để AI tự đoán. |
| Viết code và test đúng quy ước của dự án. | Duyệt kết quả review và quyết định có bàn giao hay không. |

**AI đề xuất, con người quyết định.**

**Speaking note (~40 giây):**
Qua activity này, nhóm thấy AI làm rất tốt việc đọc nhiều tài liệu cùng lúc và đối chiếu chúng với code. Ví dụ, tài liệu kiến trúc tuần 2 ghi lượt chờ liên kết với bảng tài khoản người dùng, trong khi code thực tế lại dùng bảng bệnh nhân. AI không tự sửa theo ý mình mà đánh dấu điểm này là "cần xác nhận". AI cũng phát hiện thiết kế của một task sau, CT-06, vi phạm nguyên tắc kiến trúc của dự án.
Còn những quyết định quan trọng vẫn thuộc về con người: chọn task nào, chốt các điểm còn mơ hồ, chấp nhận hay từ chối từng đề xuất review, và quyết định có bàn giao cho QA hay không.

---

## Slide 15 — Quality Gate: đánh giá trước khi bàn giao
<!-- layout: table -->

| Tiêu chí | Kết quả |
| --- | --- |
| Làm đúng phạm vi của task đã chọn | Đạt |
| Hiện thực đủ quy tắc nghiệp vụ và tiêu chí chấp nhận | Đạt |
| Test đã chạy thật và đều đạt | Đạt — 27/27 |
| Code review đã hoàn thành | Đạt |
| Không còn lỗi nghiêm trọng chưa xử lý | Đạt |
| Rủi ro và giả định đã được ghi lại | Đạt |

- Cả 6 tiêu chí đều đạt, nên AI đề xuất PASS – Ready for QA cho task CT-01, và quyết định cuối cùng thuộc về nhóm.

**Speaking note (~30 giây):**
Trước khi bàn giao, nhóm đánh giá task theo 6 tiêu chí của Quality Gate. Task làm đúng phạm vi, hiện thực đủ quy tắc, test đều đạt, đã review, không còn lỗi nghiêm trọng, và các rủi ro đều đã được ghi lại. Vì cả 6 tiêu chí đều đạt, AI đề xuất PASS – Ready for QA.
Quyết định cuối cùng của nhóm là: [nhóm điền PASS hoặc FAIL].

---

## Slide 16 — Việc cần chốt và bước tiếp theo
<!-- layout: bullets -->

- Nhóm cần chốt với bệnh viện ba điểm: lượt chờ liên kết với bảng bệnh nhân hay bảng tài khoản, cách xử lý khi bệnh nhân vừa chọn "bác sĩ bất kỳ" vừa ghi tên bác sĩ, và câu chữ các thông báo lỗi.
- QA cần biết rằng nhân viên chưa đăng ký hộ được và chưa có màn hình xem hay hủy lượt chờ, vì đó là các task tiếp theo.
- Bộ tài liệu bàn giao cho Activity 2 gồm đặc tả API mới và tài liệu handoff, trong đó đã ghi rõ những phần chưa làm.
- Task kế tiếp nhóm đề xuất là CT-03 và CT-04, để bệnh nhân xem và hủy được lượt chờ của mình.

**Speaking note (~35 giây):**
Cuối cùng là những việc cần làm tiếp. Có ba điểm tài liệu chưa rõ mà nhóm cần chốt với bệnh viện, quan trọng nhất là lượt chờ liên kết với bảng bệnh nhân hay bảng tài khoản. Nhóm cũng đã ghi rõ cho QA những phần chưa làm, để QA không kiểm thử nhầm. Bộ tài liệu bàn giao cho Activity 2 gồm đặc tả API mới và tài liệu handoff. Bước tiếp theo, nhóm đề xuất làm CT-03 và CT-04 để bệnh nhân xem và hủy được lượt chờ.
Phần trình bày của nhóm em đến đây là hết. Cảm ơn thầy và các bạn đã lắng nghe.

#!/usr/bin/env bash
# Gửi cùng một loạt request tới bản gốc và bản sau thay đổi, in kết quả cạnh nhau.
# Cách dùng:  bash test-so-sanh.sh            (mặc định gốc :4301, sau thay đổi :4300)
#             GOC=4301 MOI=4300 bash test-so-sanh.sh
# Lưu ý: script ghi dữ liệu lượt chờ vào database của bản sau thay đổi.
#        Chạy lại từ đầu: trong source-code/ chạy `docker compose down -v && docker compose up -d`.

GOC=${GOC:-4301}
MOI=${MOI:-4300}
# X-Demo-User-Id là id tài khoản (users.id), xem bằng: curl localhost:4300/api/demo-users
PATIENT=1   # an@medbook.local   (Nguyễn Minh An, patientId 1)
PATIENT2=3  # linh@medbook.local (Trần Hà Linh, patientId 2) - dùng để thử hủy lượt của người khác
STAFF=2     # mai.staff@medbook.local
DAY=$(date +%F)  # ngày muốn khám (bắt buộc, không ở quá khứ)
TOMORROW=$(date -d '+1 day' +%F 2>/dev/null || date -v+1d +%F)  # slot mẫu "ngày mai" của Tim mạch còn trống

call() { # call PORT METHOD PATH USER_ID [BODY]  -> in "HTTP mã | nội dung rút gọn"
  local port=$1 method=$2 path=$3 user=$4 body=$5 args=()
  [ -n "$user" ] && args+=(-H "X-Demo-User-Id: $user")
  [ -n "$body" ] && args+=(-H "Content-Type: application/json" -d "$body")
  local out code
  out=$(curl -s -w $'\n%{http_code}' -X "$method" "${args[@]}" "localhost:$port$path")
  code=${out##*$'\n'}
  out=${out%$'\n'*}
  out=$(printf '%s' "$out" | sed -E 's/.*"(error|message)":"([^"]*)".*/\2/; s/^\{"data":.*"status":"([a-z]+)".*/có dữ liệu (status=\1)/; s/^\{"data":\[.*/có dữ liệu/')
  printf '%s | %s' "$code" "$out"
}

row() { # row "Tên kịch bản" "Mong đợi ở bản mới" METHOD PATH USER [BODY]
  local name=$1 expect=$2; shift 2
  local a b
  a=$(call "$GOC" "$@")
  b=$(call "$MOI" "$@")
  local mark="✅"
  [ "${b%% *}" != "$expect" ] && mark="❌"
  echo "$mark $name   (bản mới mong đợi HTTP $expect)"
  echo "     Bản gốc      : $a"
  echo "     Sau thay đổi : $b"
}

for p in "$GOC" "$MOI"; do
  curl -s -o /dev/null "localhost:$p" || { echo "Không kết nối được localhost:$p — hãy chạy docker compose trước."; exit 1; }
done

echo "So sánh: bản gốc localhost:$GOC  vs  sau thay đổi localhost:$MOI"
echo
row "0. API cũ: danh sách chuyên khoa"  200 GET  /api/specializations "$PATIENT"
row "AC-01.6 Còn slot trống thì từ chối"  409 POST /api/waiting-list "$PATIENT" '{"desiredDate":"'$TOMORROW'","specializationId":1}'
# Từ đây cần chuyên khoa hết slot (BR-WL-12): nhân viên chặn mọi slot còn trống ở bản sau thay đổi.
for id in 1 3 4 5 6 8 9 10 11 12; do
  curl -s -o /dev/null -X PUT "localhost:$MOI/api/slots/$id" -H "Content-Type: application/json" -H "X-Demo-User-Id: $STAFF" -d '{"status":"unavailable"}'
done
row "AC-01.1 Đăng ký chờ Tim mạch"       201 POST /api/waiting-list "$PATIENT" '{"desiredDate":"'$DAY'","specializationId":1}'
row "AC-01.3 Đăng ký trùng"              409 POST /api/waiting-list "$PATIENT" '{"desiredDate":"'$DAY'","specializationId":1}'
row "AC-01.2 Chỉ định bác sĩ 2 (Da liễu)" 201 POST /api/waiting-list "$PATIENT" '{"desiredDate":"'$DAY'","specializationId":2,"anyDoctor":false,"doctorId":2}'
row "AC-01.2 Thiếu doctorId"             400 POST /api/waiting-list "$PATIENT" '{"desiredDate":"'$DAY'","specializationId":3,"anyDoctor":false}'
row "AC-01.2 Bác sĩ sai chuyên khoa"     400 POST /api/waiting-list "$PATIENT" '{"desiredDate":"'$DAY'","specializationId":3,"anyDoctor":false,"doctorId":2}'
row "AC-01.7 Bệnh nhân gửi urgent"       403 POST /api/waiting-list "$PATIENT" '{"desiredDate":"'$DAY'","specializationId":4,"priority":"urgent"}'
row "T039 Thiếu desiredDate"                400 POST /api/waiting-list "$PATIENT" '{"specializationId":1}'
row "Thiếu specializationId"             400 POST /api/waiting-list "$PATIENT" '{}'
row "Chuyên khoa không tồn tại"          404 POST /api/waiting-list "$PATIENT" '{"desiredDate":"'$DAY'","specializationId":999}'
row "Không có tài khoản demo"            401 POST /api/waiting-list "" '{"desiredDate":"'$DAY'","specializationId":1}'
row "AC-01.4 Staff đăng ký hộ urgent"    201 POST /api/waiting-list "$STAFF" '{"patientId":2,"desiredDate":"'$DAY'","specializationId":1,"priority":"urgent"}'
row "AC-01.4 Staff thiếu patientId"      400 POST /api/waiting-list "$STAFF" '{"desiredDate":"'$DAY'","specializationId":1}'
row "CT-03 Bệnh nhân xem lượt chờ"       200 GET  /api/waiting-list/my "$PATIENT"
row "CT-10 Staff xem danh sách chờ"      200 GET  "/api/waiting-list?specializationId=1" "$STAFF"
row "CT-10 Bệnh nhân gọi API staff"      403 GET  /api/waiting-list "$PATIENT"
row "BR-WL-07 Hủy lượt người khác"       404 DELETE /api/waiting-list/1 "$PATIENT2"
row "AC-01.5 Hủy lượt chờ của mình"      200 DELETE /api/waiting-list/1 "$PATIENT"
row "AC-01.5 Hủy lại lượt đã hủy"        409 DELETE /api/waiting-list/1 "$PATIENT"
row "BR-WL-01 Đăng ký lại sau khi hủy"   201 POST /api/waiting-list "$PATIENT" '{"desiredDate":"'$DAY'","specializationId":1}'
echo
echo "Ghi chú: '✅/❌' chỉ chấm bản sau thay đổi. Bản gốc chưa có danh sách chờ nên mọi API /api/waiting-list đều trả 404."

const { pool } = require("./pool");

async function migrate() {
  await pool.query(`
    create table if not exists patients (
      id serial primary key,
      name varchar(150) not null,
      phone varchar(30) not null
    );

    create table if not exists users (
      id serial primary key,
      name varchar(150) not null,
      email varchar(150) unique not null,
      demo_password varchar(80) not null default 'demo123',
      role varchar(20) not null check (role in ('patient', 'staff')),
      patient_id integer references patients(id)
    );

    alter table users add column if not exists demo_password varchar(80) not null default 'demo123';

    create table if not exists specializations (
      id serial primary key,
      name varchar(120) unique not null
    );

    create table if not exists doctors (
      id serial primary key,
      name varchar(150) not null,
      title varchar(150) not null,
      room varchar(50) not null,
      specialization_id integer not null references specializations(id)
    );

    create table if not exists slots (
      id serial primary key,
      doctor_id integer not null references doctors(id),
      date date not null,
      start_time time not null,
      end_time time not null,
      status varchar(20) not null default 'available' check (status in ('available', 'booked'))
    );

    create table if not exists appointments (
      id serial primary key,
      patient_id integer not null references patients(id),
      slot_id integer not null references slots(id),
      status varchar(20) not null default 'booked' check (status in ('booked', 'confirmed', 'cancelled')),
      type varchar(20) not null default 'in_person' check (type in ('in_person', 'online')),
      created_at timestamptz not null default now()
    );

    create unique index if not exists one_active_appointment_per_slot
      on appointments(slot_id)
      where status in ('booked', 'confirmed');

    -- CT-01 / BR-WL-01, BR-WL-02: danh sách chờ (DDL theo Blueprint tuần 2 mục 3.2).
    -- patient_id tham chiếu patients(id) theo codebase hiện có (Blueprint ghi users(id) - CẦN XÁC NHẬN).
    create table if not exists waiting_list (
      id serial primary key,
      patient_id integer not null references patients(id) on delete cascade,
      specialization_id integer not null references specializations(id) on delete cascade,
      doctor_id integer references doctors(id) on delete set null,
      any_doctor boolean not null default true,
      priority varchar(20) not null default 'normal' check (priority in ('normal', 'urgent')),
      status varchar(20) not null default 'waiting'
        check (status in ('waiting', 'notified', 'accepted', 'declined', 'expired', 'cancelled')),
      reserved_slot_id integer references slots(id) on delete set null,
      notified_at timestamptz,
      expires_at timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create index if not exists idx_waiting_list_matching
      on waiting_list (specialization_id, status, priority desc, created_at asc);

    create index if not exists idx_waiting_list_timeout
      on waiting_list (status, expires_at)
      where status = 'notified';

    create unique index if not exists uq_patient_active_waiting
      on waiting_list (patient_id, specialization_id)
      where status in ('waiting', 'notified');

    -- CT-02 / AC-01.4: lưu tài khoản tạo lượt chờ (bệnh nhân tự đăng ký hoặc staff đăng ký hộ).
    alter table waiting_list
      add column if not exists created_by integer references users(id) on delete set null;

    -- T036 / AC-03.1: lưu tài khoản bấm chấp nhận đề xuất (bệnh nhân hoặc staff chấp nhận hộ).
    alter table waiting_list
      add column if not exists accepted_by integer references users(id) on delete set null;

    -- T039 / desiredDate: ngày bệnh nhân muốn khám; chỉ ghép slot đúng ngày này.
    -- Cho phép NULL để lượt chờ tạo trước đó vẫn hợp lệ (NULL = ngày nào cũng được).
    alter table waiting_list
      add column if not exists desired_date date;

    -- CT-05 / BR-WL-05, AC-03.4 (R-03): slot có thêm trạng thái tạm giữ và không khả dụng.
    alter table slots drop constraint if exists slots_status_check;
    alter table slots add constraint slots_status_check
      check (status in ('available', 'booked', 'reserved', 'unavailable'));

    -- CT-05: một slot chỉ được đề xuất cho đúng một lượt chờ (lớp phòng thủ cuối).
    create unique index if not exists uq_waiting_reserved_slot
      on waiting_list (reserved_slot_id)
      where status = 'notified';

  `);
}

if (require.main === module) {
  migrate()
    .then(() => pool.end())
    .catch((error) => {
      console.error(error);
      pool.end().finally(() => process.exit(1));
    });
}

module.exports = { migrate };

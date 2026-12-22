-- Data fiktif tambahan, jalankan SEKALI di SQL Editor
insert into appointments (patient_id, doctor_id, mulai, durasi)
select p.id, d.id, t.mulai::timestamptz, 30
from (values ('Pasien Contoh B','drg. Sari%','2026-12-23 10:00+07'),
             ('Pasien Contoh B','drg. Bima%','2026-12-21 13:00+07')) t(pasien, dokter, mulai)
join patients p on p.nama = t.pasien
join doctors d on d.nama like t.dokter;

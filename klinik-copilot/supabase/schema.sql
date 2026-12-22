create table patients (id uuid primary key default gen_random_uuid(), nama text not null, telepon text);
create table doctors (id uuid primary key default gen_random_uuid(), nama text not null, jam_praktik jsonb);
create table appointments (id uuid primary key default gen_random_uuid(), patient_id uuid references patients, doctor_id uuid references doctors, mulai timestamptz not null, durasi int not null, status text not null default 'terjadwal');
create table proposals (id uuid primary key default gen_random_uuid(), jenis text not null, data_lama jsonb, data_baru jsonb, status text not null default 'pending', diputuskan_oleh text);
create table messages (id uuid primary key default gen_random_uuid(), patient_id uuid references patients, proposal_id uuid references proposals, isi text, arah text, status text);
create table agent_logs (id bigint generated always as identity primary key, tool text, input jsonb, output jsonb, waktu timestamptz default now());

-- Tutup akses publik; server memakai service role
alter table patients enable row level security;
alter table doctors enable row level security;
alter table appointments enable row level security;
alter table proposals enable row level security;
alter table messages enable row level security;
alter table agent_logs enable row level security;

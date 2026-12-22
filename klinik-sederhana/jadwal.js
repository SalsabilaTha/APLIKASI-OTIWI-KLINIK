// Algoritma penjadwalan (greedy). Bobot silakan disesuaikan.
const A = 1, B = 5, C = 10;
const JAM = 3600000;
export const tanggal = (t) => new Date(+new Date(t) + 7 * JAM).toISOString().slice(0, 10); // WIB
export const tampil = (t) => new Date(t).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });

export const bentrok = (slot, daftar) => daftar.some((x) =>
  x.doctor_id === slot.doctor_id &&
  +new Date(slot.mulai) < +new Date(x.mulai) + x.durasi * 60000 &&
  +new Date(x.mulai) < +new Date(slot.mulai) + slot.durasi * 60000);

export const skor = (lama, baru) =>
  A * Math.abs(new Date(baru.mulai) - new Date(lama.mulai)) / JAM +
  B * (lama.doctor_id !== baru.doctor_id) +
  C * (tanggal(lama.mulai) !== tanggal(baru.mulai));

export function cariSlot(lama, dokter, terisi, absen) {
  let terbaik = null;
  for (let h = 0; h < 7; h++) {
    const hari = tanggal(+new Date(lama.mulai) + h * 24 * JAM);
    for (let menit = 9 * 60; menit + lama.durasi <= 16 * 60; menit += 30) {
      const jam = String(Math.floor(menit / 60)).padStart(2, "0") + ":" + String(menit % 60).padStart(2, "0");
      const mulai = new Date(`${hari}T${jam}:00+07:00`);
      if (mulai <= new Date()) continue;
      for (const d of dokter) {
        const slot = { doctor_id: d.id, dokter: d.nama, mulai: mulai.toISOString(), durasi: lama.durasi };
        const kenaAbsen = d.id === absen.dokter_id && mulai < absen.sampai && +mulai + lama.durasi * 60000 > absen.dari;
        if (kenaAbsen || bentrok(slot, terisi)) continue;
        if (!terbaik || skor(lama, slot) < skor(lama, terbaik)) terbaik = slot;
      }
    }
  }
  return terbaik;
}

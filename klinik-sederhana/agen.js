import { db, janji } from "./db.js";
import { cariSlot, tampil } from "./jadwal.js";

const s = { type: "STRING" };
const fungsi = (name, description, props = {}) => ({ name, description,
  ...(Object.keys(props).length && { parameters: { type: "OBJECT", properties: props, required: Object.keys(props) } }) });

const deklarasi = [
  fungsi("daftar_dokter", "Daftar dokter beserta id"),
  fungsi("susun_jadwal_ulang", "Buat usulan jadwal ulang saat dokter berhalangan. Waktu ISO 8601 dengan +07:00", { dokter_id: s, dari: s, sampai: s }),
  fungsi("cari_perlu_followup", "Janji temu yang sudah selesai dan belum di-follow-up"),
  fungsi("buat_usulan_followup", "Simpan draf pesan follow-up untuk disetujui admin", { appointment_id: s, pesan: s }),
];

async function sudahDiusulkan() {
  return db("proposals?select=*&status=in.(pending,disetujui)");
}

const tools = {
  daftar_dokter: () => db("doctors?select=id,nama"),

  async susun_jadwal_ulang({ dokter_id, dari, sampai }) {
    const absen = { dokter_id, dari: new Date(dari), sampai: new Date(sampai) };
    if (!(absen.dari < absen.sampai)) return { error: "Rentang waktu tidak valid" };
    const [semua, dokter, usulan] = await Promise.all([janji(), db("doctors?select=*"), sudahDiusulkan()]);
    const pending = usulan.filter((u) => u.jenis === "reschedule" && u.status === "pending");
    const terisi = [...semua.filter((j) => j.status === "terjadwal"), ...pending.map((u) => u.data_baru)];
    const terdampak = semua.filter((j) => j.status === "terjadwal" && j.doctor_id === dokter_id &&
      new Date(j.mulai) >= absen.dari && new Date(j.mulai) < absen.sampai &&
      !pending.some((u) => u.data_lama.id === j.id));
    const hasil = [];
    for (const j of terdampak) {
      const baru = cariSlot(j, dokter, terisi, absen);
      if (!baru) { hasil.push({ pasien: j.patients.nama, error: "Tidak ada slot" }); continue; }
      terisi.push(baru);
      const pesan = `Halo ${j.patients.nama}, jadwal Anda ${tampil(j.mulai)} kami usulkan pindah ke ${tampil(baru.mulai)} bersama ${baru.dokter}. Mohon konfirmasinya.`;
      await db("proposals", "POST", { jenis: "reschedule", data_lama: j, data_baru: { ...baru, pesan } });
      hasil.push({ pasien: j.patients.nama, jadwal_baru: tampil(baru.mulai), dokter: baru.dokter });
    }
    return { jumlah: hasil.length, hasil };
  },

  async cari_perlu_followup() {
    const [semua, usulan] = await Promise.all([janji(), sudahDiusulkan()]);
    const sudah = new Set(usulan.filter((u) => u.jenis === "followup").map((u) => u.data_lama.id));
    return semua.filter((j) => j.status === "terjadwal" && +new Date(j.mulai) + j.durasi * 60000 < Date.now() && !sudah.has(j.id))
      .map((j) => ({ appointment_id: j.id, pasien: j.patients.nama, dokter: j.doctors.nama, waktu: tampil(j.mulai) }));
  },

  async buat_usulan_followup({ appointment_id, pesan }) {
    const boleh = await tools.cari_perlu_followup();
    if (!boleh.some((x) => x.appointment_id === appointment_id)) return { error: "Janji temu tidak memenuhi syarat" };
    const j = (await janji()).find((x) => x.id === appointment_id);
    await db("proposals", "POST", { jenis: "followup", data_lama: j, data_baru: { pesan } });
    return { tersimpan: true };
  },
};

export async function jalankanAgen(instruksi) {
  const contents = [{ role: "user", parts: [{ text: instruksi }] }];
  const langkah = [];
  const sistem = `Kamu asisten admin klinik gigi. Sekarang ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB. "Pagi" berarti 09:00-12:00. Gunakan tool; kamu hanya membuat usulan, admin yang menyetujui. Jangan memberi saran medis. Jawab singkat dalam Bahasa Indonesia.`;
  for (let i = 0; i < 8; i++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sistem }] }, contents, tools: [{ functionDeclarations: deklarasi }] }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error("Gemini: " + data.error?.message);
    const isi = data.candidates?.[0]?.content;
    if (!isi?.parts) throw new Error("Gemini tidak memberi jawaban, coba lagi");
    contents.push(isi);
    const panggilan = isi.parts.filter((p) => p.functionCall);
    if (!panggilan.length) return { jawaban: isi.parts.map((p) => p.text || "").join(""), langkah };
    const balasan = [];
    for (const { functionCall: f } of panggilan) {
      const hasil = tools[f.name] ? await tools[f.name](f.args || {}) : { error: "Tool tidak dikenal" };
      langkah.push({ tool: f.name, input: f.args, output: hasil });
      await db("agent_logs", "POST", { tool: f.name, input: f.args, output: hasil });
      balasan.push({ functionResponse: { name: f.name, id: f.id, response: { hasil } } });
    }
    contents.push({ role: "user", parts: balasan });
  }
  return { jawaban: "Batas langkah agen tercapai.", langkah };
}

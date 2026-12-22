import http from "node:http";
import { readFile } from "node:fs/promises";
import { db, janji } from "./db.js";
import { bentrok } from "./jadwal.js";
import { jalankanAgen } from "./agen.js";

const { APP_PASSWORD, PORT = 3000 } = process.env;
if (!APP_PASSWORD) throw new Error("Isi APP_PASSWORD di .env.local");
const login = "Basic " + Buffer.from("admin:" + APP_PASSWORD).toString("base64");
const file = { "/": ["index.html", "text/html"], "/app.js": ["app.js", "text/javascript"], "/style.css": ["style.css", "text/css"] };

// Persetujuan: tanpa AI, satu-satunya jalur yang mengubah jadwal
async function putuskan({ id, setuju, pesan }) {
  const [u] = await db(`proposals?id=eq.${encodeURIComponent(id)}&status=eq.pending`, "PATCH",
    { status: setuju ? "disetujui" : "ditolak", diputuskan_oleh: "admin" });
  if (!u) throw new Error("Usulan sudah diputuskan");
  if (!setuju) return {};
  if (u.jenis === "reschedule") {
    const lain = (await janji()).filter((j) => j.id !== u.data_lama.id && j.status === "terjadwal");
    if (bentrok(u.data_baru, lain)) {
      await db(`proposals?id=eq.${u.id}`, "PATCH", { status: "batal" });
      throw new Error("Slot sudah terisi, minta agen menyusun ulang");
    }
    await db(`appointments?id=eq.${u.data_lama.id}`, "PATCH", { mulai: u.data_baru.mulai, doctor_id: u.data_baru.doctor_id });
  }
  await db("messages", "POST", { patient_id: u.data_lama.patient_id, proposal_id: u.id, isi: pesan || u.data_baru.pesan, arah: "keluar", status: "terkirim (simulasi)" });
  return {};
}

const api = {
  "GET /api/data": async () => {
    const [jadwal, usulan, pasien, pesan, log] = await Promise.all([
      janji(), db("proposals?select=*&status=eq.pending"), db("patients?select=*&order=nama"),
      db("messages?select=*,patients(nama)"), db("agent_logs?select=*&order=id.desc&limit=30")]);
    return { jadwal, usulan, pasien, pesan, log };
  },
  "POST /api/agen": (b) => jalankanAgen(String(b.instruksi).slice(0, 500)),
  "POST /api/putuskan": putuskan,
  "POST /api/balasan": (b) => db("messages", "POST", { patient_id: b.patient_id, isi: String(b.isi).slice(0, 500), arah: "masuk",
    status: /sakit|nyeri|darah|bengkak|demam/i.test(b.isi) ? "PERLU STAF" : "diterima" }),
};

http.createServer(async (req, res) => {
  const kirim = (kode, isi, tipe = "application/json") => {
    res.writeHead(kode, { "Content-Type": tipe + "; charset=utf-8" });
    res.end(isi);
  };
  try {
    if (req.headers.authorization !== login) {
      res.setHeader("WWW-Authenticate", 'Basic realm="Klinik"');
      return kirim(401, "Perlu login", "text/plain");
    }
    const path = req.url.split("?")[0];
    if (file[path]) return kirim(200, await readFile(new URL("./public/" + file[path][0], import.meta.url)), file[path][1]);
    const aksi = api[`${req.method} ${path}`];
    if (!aksi) return kirim(404, "{}");
    let body = "";
    if (req.method === "POST") {
      if (req.headers["content-type"] !== "application/json") return kirim(415, "{}");
      for await (const c of req) { body += c; if (body.length > 10000) return kirim(413, "{}"); }
    }
    kirim(200, JSON.stringify(await aksi(body && JSON.parse(body))));
  } catch (e) {
    console.error(e);
    kirim(500, JSON.stringify({ error: e.message }));
  }
}).listen(PORT, () => console.log("Buka http://localhost:" + PORT));

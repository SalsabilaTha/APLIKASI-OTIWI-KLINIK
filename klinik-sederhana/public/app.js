const $ = (s) => document.querySelector(s);
const aman = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const waktu = (t) => new Date(t).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });
const kartu = (h) => `<article>${h}</article>`;
let data, halaman = "Dashboard";

async function api(url, body) {
  const r = await fetch(url, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Gagal");
  return j;
}

const tampilan = {
  Dashboard: () => kartu(`${data.jadwal.length} janji temu`) + kartu(`${data.usulan.length} usulan menunggu persetujuan`) +
    kartu(`${data.pesan.filter((p) => p.status === "PERLU STAF").length} balasan perlu ditangani staf`),
  Jadwal: () => data.jadwal.map((j) => kartu(`<b>${waktu(j.mulai)}</b><br>${aman(j.patients.nama)}, ${aman(j.doctors.nama)}, ${j.durasi} menit`)).join(""),
  Asisten: () => "",
  Persetujuan: () => data.usulan.map((u) => kartu(`<b>${aman(u.data_lama.patients.nama)}</b> (${aman(u.jenis)})<br>
    Sekarang: ${waktu(u.data_lama.mulai)}, ${aman(u.data_lama.doctors.nama)}
    ${u.data_baru.mulai ? `<br>Usulan: ${waktu(u.data_baru.mulai)}, ${aman(u.data_baru.dokter)}` : ""}
    <textarea id="p-${u.id}" rows="3">${aman(u.data_baru.pesan)}</textarea>
    <button data-id="${u.id}" data-setuju="1">Setujui dan kirim</button>
    <button class="tolak" data-id="${u.id}">Tolak</button>`)).join(""),
  Pasien: () => `<form id="balas"><h2>Simulasi balasan pasien</h2>
    <select name="patient_id">${data.pasien.map((p) => `<option value="${p.id}">${aman(p.nama)}</option>`).join("")}</select>
    <input name="isi" required placeholder="Isi balasan"><button>Kirim balasan</button></form>` +
    data.pesan.map((p) => kartu(`<b>${aman(p.patients.nama)}</b>, ${aman(p.arah)}, ${aman(p.status)}<br>${aman(p.isi)}`)).join(""),
  Log: () => data.log.map((l) => kartu(`<b>${aman(l.tool)}</b>, ${waktu(l.waktu)}<pre>${aman(JSON.stringify({ input: l.input, output: l.output }, null, 1))}</pre>`)).join(""),
};

function gambar() {
  $("nav").innerHTML = Object.keys(tampilan).map((n) => `<button data-halaman="${n}" ${n === halaman ? "aria-current" : ""}>${n}</button>`).join("");
  $("#asisten").hidden = halaman !== "Asisten";
  if (data) $("#isi").innerHTML = halaman === "Asisten" ? "" : `<h1>${halaman}</h1>` + (tampilan[halaman]() || "<p>Belum ada data.</p>");
}
const muat = async () => { data = await api("/api/data"); gambar(); };
const lapor = (e) => ($("#info").textContent = e.message);

document.addEventListener("click", async (e) => {
  const d = e.target.dataset;
  if (d.halaman) { halaman = d.halaman; $("#info").textContent = ""; gambar(); muat().catch(lapor); }
  if (d.id) {
    e.target.disabled = true;
    try {
      await api("/api/putuskan", { id: d.id, setuju: !!d.setuju, pesan: $("#p-" + d.id).value });
      $("#info").textContent = d.setuju ? "Disetujui" : "Ditolak";
    } catch (err) { lapor(err); }
    muat().catch(lapor);
  }
});

document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, tombol = f.querySelector("button");
  tombol.disabled = true;
  $("#info").textContent = "Memproses...";
  try {
    if (f.id === "balas") await api("/api/balasan", Object.fromEntries(new FormData(f)));
    else {
      const h = await api("/api/agen", { instruksi: f.querySelector("textarea").value });
      $("#hasil").innerHTML = kartu(aman(h.jawaban)) + h.langkah.map((l, i) => kartu(`${i + 1}. ${aman(l.tool)}<pre>${aman(JSON.stringify(l.output, null, 1))}</pre>`)).join("");
    }
    $("#info").textContent = "Selesai";
    await muat();
  } catch (err) { lapor(err); }
  tombol.disabled = false;
});

gambar();
muat().catch(lapor);

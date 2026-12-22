// Akses Supabase lewat REST API
export async function db(path, method = "GET", body) {
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: { apikey: process.env.SUPABASE_SECRET_KEY, "Content-Type": "application/json", Prefer: "return=representation" },
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error("Database: " + (await r.text()));
  return r.json();
}
export const janji = () => db("appointments?select=*,patients(nama),doctors(nama)&order=mulai");

// Endpoint persetujuan: TANPA AI. Satu-satunya jalur yang boleh mengubah jadwal.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // TODO: cek login, pastikan status masih pending, cek ulang bentrok,
  // ubah jadwal, kirim pesan simulasi, catat log.
  return Response.json({ id, pesan: "Belum diimplementasikan" }, { status: 501 });
}

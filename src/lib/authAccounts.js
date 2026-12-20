// [PANDUAN:LOGIN-MASKING] Memformat nomor telepon untuk tampilan verifikasi OTP dengan menyamarkan digit tengah.
export function maskPhoneNumber(phone) {
  if (!phone) return '+62 812-****-0001';
  const clean = String(phone).trim();
  if (clean.length < 7) return clean;
  const start = clean.slice(0, 4);
  const end = clean.slice(-4);
  const formattedStart = start.startsWith('0') ? `+62 ${start.slice(1)}` : start;
  return `${formattedStart}-****-${end}`;
}

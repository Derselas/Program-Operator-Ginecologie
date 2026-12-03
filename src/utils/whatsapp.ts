const ROMANIAN_MONTHS = [
  'ianuarie',
  'februarie',
  'martie',
  'aprilie',
  'mai',
  'iunie',
  'iulie',
  'august',
  'septembrie',
  'octombrie',
  'noiembrie',
  'decembrie',
];

/**
 * Normalizează un număr de telefon românesc sau internațional pentru linkul wa.me (doar cifre, cu prefix 40).
 */
export function normalizeWhatsAppPhone(rawPhone?: string): string | null {
  if (!rawPhone) return null;
  let digits = rawPhone.replace(/[^\d+]/g, '');
  if (!digits) return null;

  if (digits.startsWith('+')) {
    digits = digits.slice(1);
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 10) {
    digits = `4${digits}`; // 07XXXXXXXX -> 407XXXXXXXX
  }

  return digits.length >= 10 ? digits : null;
}

export function buildWhatsAppMessage(params: {
  doctorDisplayTitle: string;
  targetDate: string;
  count: number;
}): string {
  const [, m, d] = params.targetDate.split('-').map(Number);
  const dayMonth = `${d} ${ROMANIAN_MONTHS[(m || 1) - 1] ?? ''}`;
  const countText =
    params.count === 1
      ? '1 intervenție programată'
      : `${params.count} intervenții programate`;

  return `Bună ziua, ${params.doctorDisplayTitle}! Pentru data de ${dayMonth}, aveți ${countText} în Blocul Operator Obstetrică-Ginecologie. Detaliile programului sunt disponibile în aplicație.`;
}

export function buildWhatsAppUrl(params: {
  phone?: string;
  doctorDisplayTitle: string;
  targetDate: string;
  count: number;
}): string | null {
  const normalized = normalizeWhatsAppPhone(params.phone);
  if (!normalized) return null;
  const text = buildWhatsAppMessage(params);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

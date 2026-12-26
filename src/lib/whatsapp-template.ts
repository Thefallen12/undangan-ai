export function formatGuestDisplayName(name: string, suffix = "Partner"): string {
  const cleanName = name.trim();
  const cleanSuffix = suffix.trim();
  if (!cleanSuffix || /\b(dan|&)\s+.+$/i.test(cleanName)) return cleanName;
  return `${cleanName} dan ${cleanSuffix}`;
}

export function buildWhatsAppInvitationMessage({
  name,
  suffix = "Partner",
  inviteUrl,
  sender = "201",
}: {
  name: string;
  suffix?: string;
  inviteUrl: string;
  sender?: "201" | "202" | null;
}): string {
  const displayName = formatGuestDisplayName(name, suffix);
  const coupleLine =
    sender === "202"
      ? "Isra Raini dan Angga Okta Pratama"
      : "Angga Okta Pratama dan Isra Raini";

  return (
    `Kepada Yth.\n` +
    `Bapak/Ibu/Saudara/i\n` +
    `*${displayName}*\n` +
    `----------\n\n` +
    `*Assalamualaikum Warahmatullahi Wabarakatuh*\n\n` +
    `Tanpa mengurangi rasa hormat, perkenankan kami mengundang Bapak/Ibu/Saudara/i, teman sekaligus sahabat, untuk menghadiri acara pernikahan kami.\n\n` +
    `*Berikut link undangan kami*, untuk info lengkap dari acara, bisa kunjungi :\n\n` +
    `${inviteUrl}\n\n` +
    `Merupakan suatu kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan untuk hadir dan memberikan doa restu.\n\n` +
    `*Wassalamualaikum Warahmatullahi Wabarakatuh*\n\n` +
    `Terima Kasih\n\n` +
    `Hormat kami,\n` +
    `${coupleLine}\n` +
    `----------`
  );
}

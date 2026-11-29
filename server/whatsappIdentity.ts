export function userJid(value?: string | null): string | undefined {
  const match = /^(\d+)(?::\d+)?@(s\.whatsapp\.net|lid)$/.exec(value || '');
  return match ? `${match[1]}@${match[2]}` : undefined;
}

type Participant = { id: string; lid?: string | null; phoneNumber?: string | null };

export function identityJids(value?: string | null, alternate?: string | null, participants: Participant[] = []): string[] {
  const id = userJid(value) || userJid(alternate);
  if (!id) return [];
  const kind = id.split('@')[1];
  const candidates = new Set<string>();
  const add = (candidate?: string | null) => {
    const jid = userJid(candidate);
    if (jid && jid.split('@')[1] !== kind) candidates.add(jid);
  };
  add(alternate);
  for (const row of participants) {
    const rowIds = [row.id, row.lid, row.phoneNumber].map(userJid);
    if (rowIds.includes(id)) rowIds.forEach(add);
  }
  return candidates.size === 1 ? [id, ...candidates] : [id];
}

export function accountIds(jids: string[], ownerNumber: string): string[] {
  const phone = jids.find(jid => jid.endsWith('@s.whatsapp.net'))?.split('@')[0];
  const lid = jids.find(jid => jid.endsWith('@lid'))?.split('@')[0];
  if (phone && phone === ownerNumber.replace(/\D/g, '')) return ['owner-kuro'];
  return [...(phone ? [`wa-${phone}`] : []), ...(lid ? [`wa-lid-${lid}`] : [])];
}

export function selectTarget(mentions: string[], quoted: boolean, quotedJid?: string | null): string | null | undefined {
  const targets = [...new Set(mentions.map(userJid))];
  if (mentions.length) return targets.length === 1 ? targets[0] ?? null : null;
  return quoted ? userJid(quotedJid) ?? null : undefined;
}

// Only use verified phone/LID pairs reported by WhatsApp, never infer a phone from a LID.
const lidPhones = new Map<string, string>();
const ambiguousLids = new Set<string>();
export function rememberIdentity(jids: string[]): void {
  const lid = jids.find(jid => jid.endsWith('@lid'));
  const phone = jids.find(jid => jid.endsWith('@s.whatsapp.net'));
  if (!lid || !phone || ambiguousLids.has(lid)) return;
  const old = lidPhones.get(lid);
  if (old && old !== phone) { lidPhones.delete(lid); ambiguousLids.add(lid); return; }
  lidPhones.set(lid, phone);
  if (lidPhones.size > 20000) lidPhones.delete(lidPhones.keys().next().value!);
}
export function knownIdentity(jid: string): string[] {
  const id = userJid(jid);
  if (!id) return [];
  const phone = lidPhones.get(id);
  return phone ? [id, phone] : [id];
}
export function normalizeMentions(text: string, mentions: string[] = []): {text: string; mentions: string[]} {
  const targets = new Set<string>();
  const labels = new Map<string, string>();
  for (const raw of mentions) {
    const jid = userJid(raw);
    if (!jid) continue;
    const number = jid.split('@')[0];
    const phone = jid.endsWith('@lid') ? lidPhones.get(jid) : jid;
    if (phone) {
      targets.add(phone);
      labels.set(number, `@${phone.split('@')[0]}`);
    } else {
      // Keep the real mention metadata even if the client cannot render a short label.
      targets.add(jid);
      labels.set(number, `@member-${number.slice(-4)}`);
    }
  }
  return { text: text.replace(/@(\d+)(?!\d)/g, (match, number: string) => labels.get(number) || match), mentions: [...targets] };
}

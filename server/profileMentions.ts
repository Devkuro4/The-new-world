import { tag, type Community, type Member } from './community.ts';
import { userJid } from './whatsappIdentity.ts';

/** Resolve stored account IDs to actual WhatsApp addresses, preferring the current group. */
export function profileIdentity(state: Community, id: string, ownerNumber: string, group?: string, members?: Member[], explicit?: string) {
  const activity = group ? state.groups[group]?.activity[id]?.jid : undefined;
  const historical = Object.values(state.groups).map(g=>g.activity[id]).filter(Boolean).sort((a,b)=>b.last-a.last)[0]?.jid;
  const owner = id === 'owner-kuro' ? ownerNumber.replace(/\D/g,'') : '';
  const jid = userJid(members?.find(m=>m.id===id)?.jid) || userJid(explicit) || userJid(activity) || userJid(historical) || (owner ? `${owner}@s.whatsapp.net` : undefined);
  return tag(id, jid);
}

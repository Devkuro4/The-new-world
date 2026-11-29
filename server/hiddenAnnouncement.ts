/** The announcement has hidden mention metadata, not a visible list of @numbers. */
export const hiddenAnnouncementText = (message: string) => `*「 📢 ANNOUNCEMENT 」*\n\n─────────────\n\n${message.trim()}`;
export async function broadcastHiddenAnnouncement(
  message: string, memberJids: string[],
  deleteOriginal: () => Promise<void>,
  sendAnnouncement: (content: {text: string; mentions: string[]}) => Promise<void>,
): Promise<void> {
  const text = hiddenAnnouncementText(message);
  const mentions = [...new Set(memberJids.filter(Boolean))];
  if (!message.trim() || !mentions.length || text.length > 4096) throw new Error('Invalid hidden announcement');
  await deleteOriginal();
  await sendAnnouncement({text, mentions});
}

// Nothing is deleted directly. Archiving moves an item out of every list and report; it can be restored for 30 days,
// then the server deletes it for good. Pure date logic, shared by the server and the screens.
export const ARCHIVE_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export const deleteAt = (archivedAt) => new Date(new Date(archivedAt).getTime() + ARCHIVE_DAYS * DAY).toISOString();
export const isExpired = (archivedAt, now = Date.now()) => new Date(deleteAt(archivedAt)).getTime() <= now;
export const daysLeft = (archivedAt, now = Date.now()) => Math.max(0, Math.ceil((new Date(deleteAt(archivedAt)).getTime() - now) / DAY));
export const ARCHIVE_NOTE = `You can restore it from Archive within ${ARCHIVE_DAYS} days. After that, it is deleted automatically.`;

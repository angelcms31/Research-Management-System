// Pictures are never stored in the database. The file goes to a storage bucket (for example Supabase Storage) and only its link,
// plain text, is saved and sent to the screens. A picture pasted in as data ("data:image/png;base64,…") is refused.
export const IMAGE_LINK_ERROR = 'Save the picture in the storage bucket and use its https:// link.';
export function isImageLink(value) {
  if (typeof value !== 'string' || value.length > 2000) return false;
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}

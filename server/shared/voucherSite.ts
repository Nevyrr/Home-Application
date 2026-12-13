// An empty string clears the site when editing a voucher.
export function voucherSite(input: string): string | null {
  const value = input.trim();
  if (!value) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
    if (!url.hostname.includes(".") || url.username || url.password || /\s/.test(value)) return null;
    return url.href;
  } catch {
    return null;
  }
}

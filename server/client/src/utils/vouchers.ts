import { daysLeft, voucherPriority } from "../../../shared/priority.ts";

export type VoucherSummary = { _id: string; store: string; cents: number; expiry: string };
export type Voucher = VoucherSummary & { site?: string; used: boolean; __v: number };
export type VoucherDetails = { code: string; notes?: string; __v: number };
export type VoucherList<T = Voucher> = { today: string; items: T[] };

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
export const amount = (cents: number) => euro.format(cents / 100);
export const expiryDate = (expiry: string) => expiry.split("-").reverse().join("/");

export function voucherStatus(item: VoucherSummary & { used?: boolean }, today: string) {
  const days = daysLeft(item.expiry, today);
  return {
    priorityColor: voucherPriority(days, !!item.used),
    archived: !!item.used || days < 0,
    label: item.used ? "Utilisé" : days < 0 ? "Expiré" : "",
  };
}

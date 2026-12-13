import ActionButton from "../components/ActionButton.tsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../contexts/AppContext.tsx";
import { houseRequest, useHouseData } from "../hooks/useHouseData.ts";
import { isUserAdmin } from "../utils/permissions.ts";
import { amount, expiryDate, voucherStatus, type Voucher, type VoucherDetails, type VoucherList } from "../utils/vouchers.ts";
import { voucherSite } from "../../../shared/voucherSite.ts";
import { voucherReminderDays } from "../../../shared/priority.ts";

export default function Vouchers() {
  const { user } = useApp();
  if (!isUserAdmin(user)) return <section className="card hub"><Link to="/house">← Maison</Link>Accès réservé aux administrateurs.</section>;
  return <AdminVouchers key={user.id} />;
}

type FullVoucher = Voucher & VoucherDetails;

function AdminVouchers() {
  const { data, error, refresh } = useHouseData<VoucherList>("vouchers");
  const [editing, setEditing] = useState<FullVoucher | "new" | null>(null);
  const [revealed, setRevealed] = useState<FullVoucher | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const draft = editing === "new" ? null : editing;

  useEffect(() => {
    const hide = () => { if (document.hidden) setRevealed(null); };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);

  async function open(item: Voucher, edit: boolean) {
    setBusy(true);
    setMessage("");
    setRevealed(null);
    try {
      const details = await houseRequest<VoucherDetails>("vouchers/" + item._id);
      if (details.__v !== item.__v) {
        await refresh();
        setMessage("Ce bon a changé. Rouvrez-le pour consulter la dernière version.");
        return;
      }
      if (document.hidden) return;
      if (edit) setEditing({ ...item, ...details });
      else setRevealed({ ...item, ...details });
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save(item: Voucher | null, fields?: object) {
    setBusy(true);
    setMessage("");
    try {
      if (item) await houseRequest("vouchers/" + item._id, fields ? "PATCH" : "DELETE", { revision: item.__v, ...fields });
      else await houseRequest("vouchers", "POST", fields);
      setEditing(null);
      setRevealed(null);
      await refresh();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const rows = data?.items.map(item => ({ item, ...voucherStatus(item, data.today) })) ?? [];
  const active = rows.filter(row => !row.archived);
  const archive = rows.filter(row => row.archived);
  function cards(list: typeof rows) {
    return <div className="hub-grid">{list.map(({ item, label, priorityColor }) =>
      <article className="hub-panel stack voucher" key={item._id}>
        <div className="hub-head"><h2>{item.store}</h2><strong>{amount(item.cents)}</strong></div>
        {item.site && <a className="hub-link" href={item.site} target="_blank" rel="noopener noreferrer">
          {new URL(item.site).hostname} <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden />
        </a>}
        <div className="task-priority" data-level={priorityColor}>
          {label && <b>{label} · </b>}Fin de validité le {expiryDate(item.expiry)}
        </div>
        {revealed?._id === item._id && revealed.__v === item.__v ? <>
          <div className="hub-head">
            <button type="button" className="hub-link" onClick={() => setRevealed(null)}>Masquer les détails</button>
            {revealed.code && <button type="button" className="hub-chip" onClick={async () => {
              try { await navigator.clipboard.writeText(revealed.code); setMessage("Code copié."); }
              catch { setMessage("Sélectionnez le code pour le copier manuellement."); }
            }}>Copier</button>}
          </div>
          {revealed.code ? <code>{revealed.code}</code> : <small>Aucun code renseigné.</small>}
          {revealed.notes && <p>{revealed.notes}</p>}
        </> : <button disabled={busy} className="hub-chip" onClick={() => open(item, false)}>Afficher les détails</button>}
        <div className="hub-head">
          <button disabled={busy} className="hub-chip" onClick={() => save(item, { used: !item.used })}>
            {item.used ? "Annuler l’utilisation" : "Marquer utilisé"}
          </button>
          <div className="hub-row">
            <ActionButton action="edit" label={"Modifier le bon " + item.store} disabled={busy} onClick={() => open(item, true)} />
            <ActionButton action="delete" label={"Supprimer le bon " + item.store} disabled={busy} onClick={() => {
              if (confirm("Supprimer définitivement le bon " + item.store + " ?")) void save(item);
            }} />
          </div>
        </div>
      </article>
    )}</div>;
  }

  if (error) return <section className="card hub"><Link to="/house">← Maison</Link><button className="ghost-button" onClick={refresh}>{error}</button></section>;
  return <section className="card hub">
    <div className="hub-head">
      <div><Link className="hub-link" to="/house">← Maison</Link><h1>Bons d’achat</h1></div>
      {!editing && <button className="btn" disabled={busy} onClick={() => {
        setRevealed(null); setEditing("new"); setMessage("");
      }}>＋ Ajouter un bon</button>}
    </div>
    {message && <p role="status">{message}</p>}
    {editing ? <form className="hub-panel stack" autoComplete="off" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const site = voucherSite(String(fields.get("site") ?? ""));
      if (site === null) {
        setMessage("Vérifiez l’adresse du site, par exemple boutique.fr.");
        return;
      }
      void save(draft, { site, store: fields.get("store"), code: fields.get("code"), notes: fields.get("notes"),
        cents: Math.round(Number(fields.get("amount")) * 100), expiry: fields.get("expiry") });
    }}>
      <h2>{draft ? "Modifier le bon" : "Nouveau bon"}</h2>
      <div className="hub-grid">
        <label>Enseigne<input name="store" className="input" required maxLength={100} defaultValue={draft?.store} /></label>
        <label>Site (facultatif)<input name="site" className="input" inputMode="url" maxLength={2048}
          placeholder="boutique.fr" autoCapitalize="none" spellCheck={false} defaultValue={draft?.site} /></label>
        <label>Code (facultatif)<input name="code" className="input" maxLength={300} spellCheck={false} defaultValue={draft?.code} /></label>
        <label>Montant (€)<input name="amount" className="input" type="number" step="0.01" min="0.01" max="999999.99"
          required defaultValue={draft ? draft.cents / 100 : undefined} /></label>
        <label>Valable jusqu’au<input name="expiry" className="input" type="date" required defaultValue={draft?.expiry} /></label>
      </div>
      <label>Conditions ou notes (facultatif)<textarea name="notes" className="input" maxLength={500}
        placeholder="Minimum d’achat, utilisation en magasin…" defaultValue={draft?.notes} /></label>
      <small>Seuls les administrateurs peuvent consulter et gérer les bons. À J−{voucherReminderDays}, le créateur, s’il est toujours administrateur, reçoit une notification sur ses appareils activés et un email, indépendamment des rappels généraux.</small>
      <div className="hub-row">
        <button className="btn" disabled={busy}>Enregistrer</button>
        <button type="button" className="hub-chip" disabled={busy} onClick={() => { setEditing(null); setMessage(""); }}>Annuler</button>
      </div>
    </form> : <>
      {!data && !error && <p role="status">Chargement des bons…</p>}
      {data && (active.length ? <>
        <h2>{amount(active.reduce((sum, row) => sum + row.item.cents, 0))} à utiliser</h2>
        {cards(active)}
      </> : <p className="hub-empty">Aucun bon en cours de validité.</p>)}
      {!!archive.length && <details><summary>Bons utilisés ou expirés ({archive.length})</summary>{cards(archive)}</details>}
    </>}
  </section>;
}

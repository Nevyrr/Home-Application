import ActionButton from "../components/ActionButton.tsx";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../contexts/AppContext.tsx";
import { isUserAdmin } from "../utils/permissions.ts";
import { houseRequest, useHouseData } from "../hooks/useHouseData.ts";

const actions = { meal: "Repas Taco", antipuce: "Anti-puce", vermifuge: "Vermifuge" };
type Action = keyof typeof actions;
type Tag = {
  _id: string;
  config: { name: string; enabled: boolean; action?: Action };
  history: { by: string; at: string }[];
};

export default function Tags() {
  const { user } = useApp();
  const admin = isUserAdmin(user);
  const { data, error, refresh } = useHouseData<{ tags: Tag[] }>(admin ? "tags" : "");
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<Tag>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function change(operation: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await operation();
      await refresh();
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Opération indisponible.");
    } finally { setBusy(false); }
  }

  function link(tag: Tag) {
    const url = "https://home-application.onrender.com/nfc/" + tag._id;
    return <div className="hub-row">
      <input className="input" readOnly aria-label="URL NFC" value={url} onFocus={event => event.target.select()} />
      <button className="hub-chip" onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setMessage("Lien copié pour " + tag.config.name);
        } catch { setMessage("Sélectionnez le lien pour le copier manuellement."); }
      }}>Copier</button>
    </div>;
  }

  if (!admin) return <section className="card hub"><Link to="/house">← Maison</Link>La gestion des puces est réservée aux administrateurs.</section>;
  return <section className="card hub">
    <div className="hub-head">
      <div><Link className="hub-link" to="/house">← Maison</Link><h1>Puces NFC</h1></div>
      <button className="btn" disabled={busy} onClick={() => {
        setCreating(!creating);
        setSelected(undefined);
        setMessage("");
      }}>{creating ? "Fermer" : "＋ Nouvelle puce"}</button>
    </div>
    {error && <button className="ghost-button" onClick={refresh}>{error}</button>}
    {message && <p role="status">{message}</p>}
    {creating ? <section className="hub-panel stack">
      <label>Action au scan
        <select className="input" disabled={busy} value={selected?.config.action ?? ""} onChange={event => {
          const action = event.target.value as Action;
          setSelected(undefined);
          void change(async () => {
            const existing = data?.tags.find(tag => tag.config.action === action && tag.config.enabled);
            setSelected(existing ?? await houseRequest<Tag>("tags", "POST", { action }));
          });
        }}>
          <option value="" disabled>Choisir une action</option>
          {Object.entries(actions).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
      </label>
      {selected && <>
        {link(selected)}
        <small>{selected.config.action === "meal"
          ? "Le scan valide le repas du matin de 6 h à 12 h ou du soir de 18 h à 22 h."
          : "Le scan enregistre le soin à la date du jour et actualise le prochain rappel."}</small>
      </>}
    </section> : <div className="hub-grid">
      {data?.tags.map(tag => <article className="hub-panel stack" key={tag._id}>
        <div className="hub-head">
          <h2>{tag.config.name}</h2>
          <button className="hub-chip" disabled={busy} aria-pressed={tag.config.enabled} onClick={() => change(async () => {
            await houseRequest("tags/" + tag._id, "PUT", { ...tag.config, enabled: !tag.config.enabled });
          })}>{tag.config.enabled ? "Active" : "Désactivée"}</button>
        </div>
        {link(tag)}
        <details><summary>Derniers scans ({tag.history.length})</summary>
          {tag.history.slice().reverse().map(entry => <small key={entry.at}>{entry.by} · {new Date(entry.at).toLocaleString("fr-FR")}</small>)}
        </details>
        <ActionButton action="delete" label={"Supprimer la puce " + tag.config.name} disabled={busy} onClick={() => {
          if (confirm("Supprimer définitivement la puce " + tag.config.name + " ?")) {
            void change(async () => { await houseRequest("tags/" + tag._id, "DELETE"); });
          }
        }} />
      </article>)}
      {data && !data.tags.length && <p className="hub-empty">Aucune puce configurée.</p>}
    </div>}
  </section>;
}

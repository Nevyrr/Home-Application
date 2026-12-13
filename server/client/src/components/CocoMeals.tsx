import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { fetchWithAuth } from "../utils/authClient.ts";

type Slot = "morning" | "evening";
type Snapshot = { day: string; meals: {
  slot: Slot; start: number; end: number; available: boolean; name?: string; time?: string;
}[] };
const endpoint = "/api/taco/meals";
const messages = {
  saved: "Repas de Taco confirmé.",
  already: "Ce repas a déjà été donné.",
  outside: "Hors créneau. Scannez entre 6 h et 12 h ou entre 18 h et 22 h.",
  stale: "Le jour a changé. Vérifiez le repas avant de confirmer.",
  early: "Ce créneau n’a pas encore commencé.",
};

export default function CocoMeals({ canWrite, display = false }: { canWrite: boolean; display?: boolean }) {
  const [data, setData] = useState<Snapshot>();
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const handled = useRef(0);
  const navigate = useNavigate();
  const scan = useLocation().state?.scan;

  const refresh = useCallback(async () => {
    const id = ++request.current;
    try {
      const response = await fetchWithAuth(endpoint);
      if (!response.ok) throw Error();
      const snapshot = await response.json();
      if (request.current === id) { setData(snapshot); setFailed(false); }
    } catch {
      if (request.current === id) { setData(undefined); setFailed(true); }
    }
  }, []);

  useEffect(() => {
    void refresh();
    const update = () => { if (!document.hidden) void refresh(); };
    const timer = setInterval(update, 30_000);
    window.addEventListener("meals-refresh", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("meals-refresh", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [refresh]);

  const confirm = useCallback(async (slot: Slot | "nfc", day?: string) => {
    if (!canWrite) return setMessage("Compte en lecture seule. Repas non validé.");
    setBusy(true);
    try {
      const response = await fetchWithAuth(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slot, day }),
      });
      if (!response.ok) throw Error();
      const { status }: { status: keyof typeof messages } = await response.json();
      setMessage(messages[status]);
    } catch {
      setMessage("Confirmation impossible à vérifier. Consultez le statut avant de réessayer.");
    } finally {
      await refresh();
      setBusy(false);
    }
  }, [canWrite, refresh]);

  useEffect(() => {
    if (!display || !message) return;
    const timeout = setTimeout(() => setMessage(""), 6000);
    return () => clearTimeout(timeout);
  }, [display, message]);

  useEffect(() => {
    if (display || !scan || handled.current === scan) return;
    handled.current = scan;
    navigate("/taco", { replace: true });
    if (Date.now() - scan > 120_000) setMessage("Scan expiré. Scannez à nouveau le tag.");
    else void confirm("nfc");
  }, [scan, confirm, navigate, display]);

  if (display) return <section className="display-meals">
    <h2><i className="fa-solid fa-paw" aria-hidden /> Repas de Taco</h2>
    {!data && <p>{failed ? "Repas indisponibles · nouvel essai automatique" : "Chargement…"}</p>}
    {data?.meals.map(meal => <article key={meal.slot}>
      <div>
        <h3>{meal.slot === "morning" ? "Matin" : "Soir"} <small>{meal.start} h – {meal.end} h</small></h3>
        {meal.time ? <p className="given">✓ {meal.name} à {meal.time}</p>
          : <p>{meal.available ? "À donner" : "À venir"}</p>}
      </div>
      {canWrite && !meal.time && meal.available && <button className="btn" disabled={busy}
        aria-label={meal.slot === "morning" ? "Confirmer le repas du matin" : "Confirmer le repas du soir"}
        onClick={() => confirm(meal.slot, data.day)}>Confirmer</button>}
    </article>)}
    {(busy || message) && <p role="status">{busy ? "Confirmation…" : message}</p>}
  </section>;

  return <section className="nono-panel">
    <div className="nono-panel-head"><h2>Repas du jour</h2></div>
    <p role="status" hidden={!busy && !message}>{busy ? "Confirmation en cours…" : message}</p>
    {!data && !failed && <p>Chargement des repas…</p>}
    {failed && <button className="ghost-button" onClick={refresh}>Actualiser les repas</button>}
    <div className="nono-card-grid coco-meals">
      {data?.meals.map(meal => <article className="nono-schedule-card" key={meal.slot}>
        <h3><i aria-hidden className={meal.slot === "morning" ? "fa-solid fa-sun" : "fa-solid fa-moon"} /> {meal.slot === "morning" ? "Matin" : "Soir"} · {meal.start} h – {meal.end} h</h3>
        <p>{meal.time ? <strong>✓ Donné par {meal.name} à {meal.time}</strong> : "À donner"}</p>
        <button className="btn nono-submit" disabled={!canWrite || busy || !!meal.time || !meal.available}
          onClick={() => confirm(meal.slot, data.day)}>{meal.time ? "Repas donné" : "Donner le repas"}</button>
      </article>)}
    </div>
  </section>;
}

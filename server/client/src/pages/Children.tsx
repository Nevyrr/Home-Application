import ActionButton from "../components/ActionButton.tsx";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../contexts/AppContext.tsx";
import { readBoard, updateBoard, type Board, type Plan } from "../controllers/ChoresController.ts";
import "../style/home.css";
import "../style/family.css";
import "../style/children.css";

const ChoreEditor = lazy(() => import("../components/ChoreEditor.tsx"));

const format = (day: string) => new Date(day).toLocaleDateString("fr-FR", {
  weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
});

export default function Children() {
  const { user } = useApp();
  const [board, setBoard] = useState<Board>();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let request: AbortController | undefined;
    const load = async () => {
      if (document.hidden) return;
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const data = await readBoard(controller.signal);
        if (!controller.signal.aborted) {
          setBoard(data);
          setOffline(false);
          if (!data.manage) setEditing(false);
        }
      } catch {
        if (!controller.signal.aborted) setOffline(true);
      }
    };
    void load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener("chores-refresh", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      request?.abort();
      clearInterval(timer);
      window.removeEventListener("chores-refresh", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [refresh, user.id]);

  const save = async (revision: number, plan: Plan) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await updateBoard(revision, plan);
      setEditing(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Modification impossible.");
    } finally {
      setBusy(false);
      setRefresh(value => value + 1);
    }
  };

  const period = board?.period;
  const rows = period?.rows ?? [];
  const changeMode = (edit: boolean) => {
    setError("");
    setEditing(edit);
    window.scrollTo({ top: 0 });
  };

  return <section className="card home-shell children">
    <header className="chore-header">
      <div>
        <Link className="family-back" to="/house"><i aria-hidden="true" className="fa-solid fa-arrow-left" /> Maison</Link>
        <h1 className="title">Les corvées</h1>
        {board && <p><i className="fa-solid fa-repeat" aria-hidden="true" /> Rotation {board.days === 7 ? "chaque semaine" : board.days === 1 ? "chaque jour" : `tous les ${board.days} jours`}</p>}
      </div>
      {board?.manage && !editing && (board.chores.length
        ? <ActionButton action="edit" label="Modifier le planning" disabled={busy || offline} onClick={() => changeMode(true)} />
        : <button className="btn" disabled={busy || offline} onClick={() => changeMode(true)}>Créer le planning</button>)}
    </header>
    {offline && <div role="alert">Planning indisponible ou ancien. <button className="ghost-button" onClick={() => setRefresh(value => value + 1)}>Réessayer</button></div>}
    {!board && !offline && <p role="status">Chargement du planning…</p>}
    {error && <p className="quick-add-error" role="alert">{error}</p>}
    {board?.needsOwner && <p className="home-panel">Le responsable doit être désigné sur le serveur avec <code>CHORES_ADMIN_ID</code>. Ton identifiant admin est <code>{user.id}</code>.</p>}
    {board?.manage && editing && <Suspense fallback={<p role="status">Ouverture…</p>}>
      <ChoreEditor board={board} busy={busy || offline} cancel={() => changeMode(false)} save={save} />
    </Suspense>}
    {board && period && !editing && (rows.length && board.chores.length ?
      <div className="chore-board">
        <div className="chore-dates">
          <strong>{period.upcoming ? "Début" : "En cours depuis le"} {format(period.start)}</strong>
          <span>Relais le {format(period.nextStart)}</span>
        </div>
        <table>
          <caption className="sr-only">Répartition des corvées par personne pour deux périodes consécutives</caption>
          <thead><tr>
            <th scope="col">Participant</th>
            <th scope="col">{period.upcoming ? "Premier tour" : "Ce tour"}</th>
            <th scope="col">Poids total</th>
            <th scope="col">Tour suivant</th>
          </tr></thead>
          <tbody>{rows.map((row) => {
            const mine = row.id === user.id;
            return <tr key={row.id} className={mine ? "my-chores" : undefined}>
              <th scope="row"><div className="chore-person">
                <span className="chore-avatar" aria-hidden="true">{row.name.slice(0,1).toUpperCase()}</span>
                <span>{row.name}{mine && <small>Moi</small>}</span>
              </div></th>
              <td className="chore-list">
                {row.current.length ? <ul>{row.current.map(index =>
                  <li key={index}>{board.chores[index].title}
                    <span aria-label={`Poids ${board.chores[index].weight}`}>{board.chores[index].weight}</span>
                  </li>)}</ul> : "Repos"}
              </td>
              <td className="chore-load"><strong>{row.load}</strong> {row.load > 1 ? "pts" : "pt"}</td>
              <td className="chore-next">
                <span>Ensuite · </span>{row.next.map(index => board.chores[index].title).join(" · ") || "Repos"}
              </td>
            </tr>;
          })}</tbody>
        </table>
        <p className="chore-key">Le chiffre à côté de chaque corvée indique son poids, de 1 à 5.</p>
      </div> :
      <div className="home-panel home-empty">
        <i className="fa-solid fa-people-roof" aria-hidden="true" />
        <p>{board.manage ? "Choisis les participants et ajoute les corvées de la famille." : "Aucune rotation prévue pour le moment."}</p>
      </div>)}
  </section>;
}

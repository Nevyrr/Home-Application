import { useState } from "react";
import type { Board, Plan, Chore } from "../controllers/ChoresController.ts";

interface Props {
  board: Board;
  busy: boolean;
  cancel: () => void;
  save: (revision: number, plan: Plan) => void;
}

export default function ChoreEditor({ board, busy, cancel, save }: Props) {
  const [revision] = useState(board.revision);
  const [start, setStart] = useState(board.start ?? board.period.start);
  const [days, setDays] = useState(String(board.days));
  const [members, setMembers] = useState(board.members ?? []);
  const [chores, setChores] = useState(board.chores);
  const [batch, setBatch] = useState("");
  const names = new Map(board.accounts?.map(person => [person.id, person.name]));
  const stale = revision !== board.revision;
  const additions = batch.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(title => ({ title, weight: 1 }));
  const items = [...chores, ...additions];
  const invalid = items.length > 200 || items.some(item => item.title.length > 80 || !item.title.trim());
  const needsPeople = !!items.length && (!members.length || members.some(id => !names.has(id)));
  const disabled = invalid || needsPeople || stale || busy;
  const update = (index: number, change: Partial<Chore>) =>
    setChores(chores.map((item, i) => i === index ? { ...item, ...change } : item));

  return <form className="home-panel chore-editor" onSubmit={event => {
    event.preventDefault();
    if (disabled) return;
    if (!items.length && board.chores.length && !window.confirm("Vider la liste de toutes ses corvées ?")) return;
    save(revision, { start, days: Number(days), members, chores: items });
  }}>
    <fieldset disabled={busy || stale}>
      <div className="chore-settings">
        <section>
          <h2>Rotation commune</h2>
          <div className="chore-fields">
            <label>Premier jour
              <input className="input" type="date" min="1900-01-01" max="9998-12-31" required value={start}
                onChange={event => setStart(event.target.value)} />
            </label>
            <label>Tous les combien de jours ?
              <input className="input" type="number" min={1} max={365} required value={days}
                onChange={event => setDays(event.target.value)} />
            </label>
          </div>
          <h2>Participants ({members.length})</h2>
          <label>Ajouter un compte
            <select className="input" value="" disabled={members.length >= 50} onChange={event => {
              if (event.target.value) setMembers([...members, event.target.value]);
            }}>
              <option value="">Choisir un compte…</option>
              {board.accounts?.filter(person => !members.includes(person.id)).map(person =>
                <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </label>
          <ol>
            {members.map((id, index) => <li key={id}>
              <span>{index + 1}. {names.get(id) ?? "Compte supprimé"}</span>
              <button type="button" className="ghost-button" disabled={!index} aria-label={`Monter ${names.get(id)}`} onClick={() => {
                const order = [...members];
                [order[index-1], order[index]] = [order[index], order[index-1]];
                setMembers(order);
              }}>↑</button>
              <button type="button" className="ghost-button" aria-label={`Retirer ${names.get(id)}`} onClick={() => setMembers(members.filter(value => value !== id))}>Retirer</button>
            </li>)}
          </ol>
          <p>À chaque rotation, chacun passe ses corvées à la personne suivante. La dernière les passe à la première.</p>
          {board.missing && <p>Les comptes supprimés seront retirés à l’enregistrement.</p>}
        </section>
        <section>
          <h2>Corvées ({items.length})</h2>
          <p>Le poids représente l’effort sur toute la période, de 1 (léger) à 5 (très prenant).</p>
          <label>Ajouter plusieurs corvées, une par ligne
            <textarea className="input" rows={3} value={batch} placeholder={"Mettre la table\nTrier les chaussettes"}
              onChange={event => setBatch(event.target.value)} />
          </label>
          {additions.length > 0 && <button className="ghost-button" type="button" disabled={invalid}
            onClick={() => { setChores(items); setBatch(""); }}>Ajouter et régler les poids</button>}
          {!!chores.length && <div className="chore-inputs"><span>Corvée</span><span>Poids</span></div>}
          {chores.map((item,i) => <div className="chore-inputs" key={i}>
            <input className="input" aria-label={`Corvée ${i+1}`} required maxLength={80} value={item.title}
              onChange={event => update(i, { title: event.target.value })} />
            <select className="input" aria-label={`Poids de ${item.title}`} value={item.weight}
              onChange={event => update(i, { weight: Number(event.target.value) })}>
              {[1,2,3,4,5].map(weight => <option key={weight}>{weight}</option>)}
            </select>
            <button type="button" className="ghost-button" aria-label={`Supprimer ${item.title}`}
              onClick={() => setChores(chores.filter((_,index) => index !== i))}><i className="fa-solid fa-trash" /></button>
          </div>)}
        </section>
      </div>
    </fieldset>
    {needsPeople && <p>Ajoute au moins un compte actif pour répartir les corvées.</p>}
    {invalid && <p role="alert">Prévois au maximum 200 corvées de 1 à 80 caractères chacune.</p>}
    {stale && <p role="alert">Le planning a changé. Ferme ce formulaire puis rouvre-le pour récupérer les modifications.</p>}
    <div className="chore-actions">
      <button className="btn" disabled={disabled}>Enregistrer le planning</button>
      <button className="ghost-button" type="button" onClick={cancel}>Annuler</button>
    </div>
  </form>;
}

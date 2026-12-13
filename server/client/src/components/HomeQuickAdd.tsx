import { FormEvent, useState } from "react";
import { useApp } from "../contexts/AppContext.tsx";
import { createPost as createTask, getPosts as getTasks } from "../controllers/ReminderPostsController.ts";
import { createPost as createItem, getPosts as getShopping, createShoppingList } from "../controllers/ShoppingPostsController.ts";
import { addBottleEntry, getNonoData } from "../controllers/NonoController.ts";
import { canUserWrite } from "../utils/permissions.ts";

const todayValue = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export default function HomeQuickAdd() {
  const { user, shoppingItems, setShoppingItems, setReminderPosts, setNono } = useApp();
  const [kind, setKind] = useState("task");
  const [title, setTitle] = useState("");
  const [listId, setListId] = useState("");
  const [dueDate, setDueDate] = useState(todayValue);
  const [amount, setAmount] = useState("180");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  if (!canUserWrite(user)) return null;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage(""); setError("");
    try {
      if (kind === "task") {
        await createTask({ title: title.trim(), body: "", status: "todo", dueDate });
        setReminderPosts((await getTasks()).posts);
        setMessage("Tâche ajoutée");
      } else if (kind === "shopping") {
        let target: string | undefined = shoppingItems.find((list) => list._id === listId)?._id || shoppingItems[0]?._id;
        if (!target) {
          await createShoppingList("Courses de la maison");
          const lists = (await getShopping()).posts;
          setShoppingItems(lists);
          target = lists.find((list) => list.name === "Courses de la maison")?._id;
        }
        if (!target) throw new Error("Choisis une liste dans les courses puis réessaie.");
        await createItem(target, title.trim(), 1, "", 0);
        setShoppingItems((await getShopping()).posts);
        setMessage("Article ajouté aux courses");
      } else {
        await addBottleEntry(Number(amount), todayValue());
        setNono(await getNonoData());
        setMessage(`Biberon de ${amount} ml enregistré`);
      }
      setTitle("");
    } catch (error) { setError(error instanceof Error ? error.message : "Ajout impossible"); }
    finally { setBusy(false); }
  };
  return <section className="home-panel home-quick-add">
    <div className="home-panel-head"><div><p className="eyebrow">En un geste</p><h2>Ajouter au quotidien</h2></div></div>
    <form onSubmit={submit} className="quick-add-form">
      <label><span>Type</span><select className="input" value={kind} disabled={busy} onChange={(event) => { setKind(event.target.value); setMessage(""); setError(""); }}>
        <option value="task">Une tâche</option><option value="shopping">Un article</option><option value="bottle">Un biberon pour Nono</option>
      </select></label>
      {kind !== "bottle" ? <label className="quick-add-title"><span>{kind === "task" ? "À faire" : "À acheter"}</span><input className="input" required maxLength={200} disabled={busy} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={kind === "task" ? "Sortir les poubelles" : "Lait"} /></label>
        : <label><span>Quantité (ml)</span><input className="input" type="number" min="1" max="1000" required disabled={busy} value={amount} onChange={(event) => setAmount(event.target.value)} /></label>}
      {kind === "task" && <label><span>Échéance</span><input className="input" type="date" disabled={busy} value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>}
      {kind === "shopping" && shoppingItems.length > 0 && <label><span>Liste</span><select className="input" disabled={busy} value={shoppingItems.some((list) => list._id === listId) ? listId : shoppingItems[0]._id} onChange={(event) => setListId(event.target.value)}>{shoppingItems.map((list) => <option key={list._id} value={list._id}>{list.name}</option>)}</select></label>}
      <button className="btn" disabled={busy}>{busy ? "Enregistrement…" : "Ajouter"}</button>
    </form>
    {message && <p role="status" className="quick-add-success">{message}</p>}
    {error && <p role="alert" className="quick-add-error">{error}</p>}
  </section>;
}

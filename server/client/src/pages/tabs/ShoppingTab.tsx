import ActionButton from "../../components/ActionButton.tsx";
import { Priority, priorityLabels, priorityOrder } from "../../../../shared/priority.ts";
import { useRef, useState } from "react";
import { Alert, QuantityInput, ShoppingPost } from "../../components/index.ts";
import ItemDialog from "../../components/ItemDialog.tsx";
import {
  clearCheckedPosts, createPost, deletePost, generateAiShoppingList, getPosts, toggleCheckedPost, updatePost, type AiShoppingItem,
} from "../../controllers/ShoppingPostsController.ts";
import { useApp } from "../../contexts/AppContext.tsx";
import { useHouseholdSnapshot } from "../../hooks/useHouseholdSync.ts";
import { SHOPPING_UNITS } from "../../constants/index.ts";
import type { ShoppingPost as Item } from "../../types/index.ts";
import { compareGroceries } from "../../utils/groceries.ts";
import { canUserWrite } from "../../utils/permissions.ts";
import "../../style/shopping-board.css";

type Suggestion = AiShoppingItem & { selected: boolean };

export default function ShoppingTab() {
  const { user, shoppingItems, setShoppingItems } = useApp();
  const { shoppingReady } = useHouseholdSnapshot();
  const canWrite = canUserWrite(user);
  const [draft, setDraft] = useState<(AiShoppingItem & { post?: Item; priority: Priority }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiDescription, setAiDescription] = useState("");
  const [aiProposedItems, setAiProposedItems] = useState<Suggestion[]>([]);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isAddingAiItems, setIsAddingAiItems] = useState(false);
  const panel = useRef<HTMLDetailsElement>(null);
  const [checking, setChecking] = useState<Record<string, boolean>>({});
  const items = shoppingItems.flatMap(list => list.shoppingList)
    .map(item => item._id in checking ? { ...item, checked: checking[item._id] } : item)
    .sort(compareGroceries);
  const pending = items.filter(item => !item.checked).length;
  const purchased = items.length - pending;

  async function toggle(item: Item) {
    const id = item._id;
    const checked = !item.checked;
    setChecking(current => ({ ...current, [id]: checked }));
    try {
      await toggleCheckedPost(id, checked);
      setShoppingItems(lists => lists.map(list => ({
        ...list, shoppingList: list.shoppingList.map(row => row._id === id ? { ...row, checked } : row),
      })));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Achat non enregistré.");
    } finally {
      setChecking(current => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    }
  }

  async function change(action: () => Promise<unknown>) {
    if (!canWrite || busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      setDraft(null);
      setShoppingItems((await getPosts()).posts);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Modification impossible.");
    } finally { setBusy(false); }
  }

  function edit(post?: Item) {
    setError(null);
    setDraft({ post, priority: post?.priorityColor ?? Priority.Normal, title: post?.title ?? "", count: post?.count ?? 1, unit: post?.unit ?? "" });
  }

  const handleGenerateAiList = async () => {
    setIsGeneratingAi(true);
    setError(null);
    try {
      const result = await generateAiShoppingList(aiDescription);
      setAiProposedItems(result.items.map(item => ({ ...item, selected: true })));
      if (!result.items.length) setError("Aucun article proposé.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Génération impossible.");
    } finally { setIsGeneratingAi(false); }
  };

  const updateAiItemField = (index: number, field: keyof Suggestion, value: string | number | boolean) =>
    setAiProposedItems(rows => rows.map((row, i) => i === index ? { ...row, [field]: value } : row));
  const toggleAiItemSelection = (index: number) => updateAiItemField(index, "selected", !aiProposedItems[index].selected);

  const handleAddAiItems = () => change(async () => {
    setIsAddingAiItems(true);
    try {
      for (const item of aiProposedItems.filter(row => row.selected)) {
        await createPost(item.title.trim(), item.count, item.unit, 0);
        setAiProposedItems(rows => rows.filter(row => row !== item));
      }
      setAiProposedItems([]);
      setAiDescription("");
      if (panel.current) panel.current.open = false;
    } finally { setIsAddingAiItems(false); }
  });

  return (
    <section className="card shopping-board-shell">
      {!draft && error && <Alert msg={error} setMsg={setError} />}
      <header className="board-heading">
        <h1 className="title"><i className="fa-solid fa-basket-shopping" aria-hidden /> Courses</h1>
        {canWrite && <ActionButton action="delete" label={`Vider les achats (${purchased})`} disabled={!purchased || busy || !!Object.keys(checking).length}
          onClick={() => {
            if (confirm("Retirer tous les articles achetés de la liste commune ?")) void change(clearCheckedPosts);
          }} />}
      </header>
      {shoppingReady && items.length > 0 && <div className="grocery-progress">
        <span>{pending} à acheter</span>
        <progress value={purchased} max={items.length} aria-label="Progression des achats" />
        <span>{purchased} / {items.length}</span>
      </div>}
      <ul className="grocery-list">
        {!shoppingReady ? <li role="status">Chargement…</li> : !items.length ? <li>La liste est vide.</li> :
          items.map(post => <ShoppingPost key={post._id} post={post} busy={busy || post._id in checking} onUpdate={edit}
            onToggleChecked={toggle}
            onDelete={id => {
              if (confirm("Supprimer cet article ?")) void change(() => deletePost(id));
            }} />)}
      </ul>
      {canWrite && <button className="btn shopping-add" disabled={busy} onClick={() => edit()}>
        <i className="fa-solid fa-plus" aria-hidden /> Ajouter un article
      </button>}
      {canWrite && (
      <details ref={panel} className="ai-assistant">
        <summary><i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" /> Suggestions avec l’IA</summary>
        <div className="ai-assistant-form">
          <textarea
            aria-label="Décris ton repas"
            className="input ai-textarea"
            disabled={!canWrite}
            value={aiDescription}
            onChange={(event) => setAiDescription(event.target.value)}
            placeholder="Ex. Ce soir je fais des pâtes carbonara pour 4 personnes et une salade verte"
            rows={2}
          />
          <button
            type="button"
            className="ghost-button ai-generate-button"
            disabled={busy || !aiDescription.trim() || isGeneratingAi}
            onClick={() => void handleGenerateAiList()}
          >
            <i className="fa-solid fa-wand-magic-sparkles"></i>
            {isGeneratingAi ? "Génération…" : "Générer avec l'IA"}
          </button>
        </div>

        {aiProposedItems.length > 0 && (
          <div className="ai-proposed">
            <div className="ai-proposed-list">
              {aiProposedItems.map((item, index) => (
                <div key={index} className="ai-proposed-item">
                  <input
                    type="checkbox" aria-label={"Inclure " + item.title}
                    className="checkbox-theme"
                    checked={item.selected}
                    onChange={() => toggleAiItemSelection(index)}
                  />
                  <input
                    type="text"
                    aria-label="Article" className="input ai-item-title"
                    value={item.title}
                    onChange={(event) => updateAiItemField(index, "title", event.target.value)}
                  />
                  <input
                    type="number"
                    aria-label="Quantité" className="input ai-item-field-a"
                    min="0"
                    step="0.1"
                    value={item.count}
                    onChange={(event) => updateAiItemField(index, "count", Number(event.target.value))}
                  />
                  <select
                    aria-label="Unité" className="input ai-item-field-b"
                    value={item.unit}
                    onChange={(event) => updateAiItemField(index, "unit", event.target.value)}
                  >
                    {SHOPPING_UNITS.map((unitOption) => (
                      <option key={unitOption} value={unitOption}>
                        {unitOption || "u"}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="ai-proposed-actions">
              <button
                type="button"
                className="btn ai-add-button"
                disabled={
                  busy || isGeneratingAi || isAddingAiItems || !aiProposedItems.some(item => item.selected) ||
                  aiProposedItems.some(item => item.selected && (!item.title.trim() || item.count <= 0))
                }
                onClick={() => void handleAddAiItems()}
              >
                {isAddingAiItems
                  ? "Ajout..."
                  : `Ajouter (${aiProposedItems.filter((item) => item.selected).length})`}
              </button>
              <button type="button" className="ghost-button" onClick={() => setAiProposedItems([])}>
                Annuler
              </button>
            </div>
          </div>
        )}
      </details>
      )}
      {draft && <ItemDialog section="Courses" busy={busy} onClose={() => { setDraft(null); setError(null); }}>
        <form className="reminder-editor" onSubmit={event => {
          event.preventDefault();
          const { post, title, count, unit } = draft;
          if (!title.trim() || count <= 0) return;
          void change(() => post ? updatePost(post._id, title.trim(), count, unit, draft.priority)
            : createPost(title.trim(), count, unit, draft.priority));
        }}>
          <h2 id="item-heading">{draft.post ? "Modifier l’article" : "Nouvel article"}</h2>
          <label>Nom de l’article
            <input autoFocus required className="input" value={draft.title} disabled={busy}
              onChange={event => setDraft({ ...draft, title: event.target.value })} />
          </label>
          <fieldset>
            <legend>Quantité et unité</legend>
            <QuantityInput count={draft.count} unit={draft.unit} disabled={busy}
              onChange={quantity => setDraft({ ...draft, ...quantity })} />
          </fieldset>
          <label>Priorité
            <select className="input task-priority" data-level={draft.priority} disabled={busy} value={draft.priority}
              onChange={event => setDraft({ ...draft, priority: Number(event.target.value) as Priority })}>
              {priorityOrder.map(value => <option key={value} value={value}>{priorityLabels[value]}</option>)}
            </select>
          </label>
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" className="ghost-button" disabled={busy} onClick={() => { setDraft(null); setError(null); }}>Annuler</button>
            <button type="submit" className="btn" disabled={busy || !draft.title.trim() || draft.count <= 0}>
              {draft.post ? "Enregistrer" : "Ajouter"}
            </button>
          </footer>
        </form>
      </ItemDialog>}
    </section>
  );
}

import ActionButton from "./ActionButton.tsx";
import { Priority, priorityLabels, priorityOrder } from "../../../shared/priority.ts";
import { useEffect, useRef, useState } from "react";
import ItemDialog from "./ItemDialog.tsx";
import type { ReminderPost, TaskAccount } from "../types/index.ts";

const formatAmount = (amount?: number | null): string | null => {
  if (typeof amount !== "number" || Number.isNaN(amount)) {
    return null;
  }

  return amount.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
};

const RECURRENCE_LABELS = { none: "Une seule fois", daily: "Chaque jour", weekly: "Chaque semaine", monthly: "Chaque mois" };

const formatDueDate = (dueDate?: string | Date | null, dueTime?: string | null): string => {
  if (!dueDate) {
    return "Sans échéance";
  }

  const parsedDate = dueDate instanceof Date ? dueDate : new Date(dueDate);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Sans échéance";
  }

  const dateLabel = parsedDate.toLocaleDateString("fr-FR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return dueTime ? `${dateLabel} à ${dueTime}` : dateLabel;
};

interface ReminderDialogProps {
  post?: ReminderPost;
  column?: string;
  accounts: TaskAccount[];
  initialAssignee?: string;
  canManage: boolean;
  onClose: () => void;
  onSave: (fields: { priorityColor: Priority; title: string; body: string; assignee: string | null; dueDate: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function ReminderDialog({ post, accounts, initialAssignee, column, canManage, onClose, onSave, onDelete }: ReminderDialogProps) {
  const initialDate = post?.dueDate ? new Date(post.dueDate).toISOString().slice(0, 10) : "";
  const [priorityColor, setPriority] = useState(post?.priorityColor ?? Priority.Normal);
  const [dueDate, setDueDate] = useState(initialDate);
  const [assignee, setAssignee] = useState(post ? post.assignee ?? "" : initialAssignee ?? "");
  const titleInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (canManage) titleInput.current?.focus();
  }, [canManage]);

  const run = async (action: () => Promise<void>) => {
    if (busy || !canManage) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de modifier la tâche.");
      setBusy(false);
    }
  };

  return (
    <ItemDialog section={column ?? "Tâches"} busy={busy} onClose={onClose}>
      {canManage ? (
        <form className="reminder-editor" onSubmit={(event) => {
          event.preventDefault();
          if (title.trim()) void run(() => onSave({ priorityColor, title: title.trim(), body, assignee: assignee || null, dueDate }));
        }}>
          <h2 id="item-heading">{post ? "Modifier la tâche" : "Nouvelle tâche"}</h2>
          <label>
            Titre
            <input ref={titleInput} className="input" required maxLength={200} value={title} disabled={busy}
              onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label>
            Description
            <textarea className="input reminder-textarea" rows={3} value={body} disabled={busy}
              placeholder="Facultative" onChange={(event) => setBody(event.target.value)} />
          </label>
          <label>Priorité
            <select className="input task-priority" data-level={priorityColor} value={priorityColor} disabled={busy}
              onChange={event => setPriority(Number(event.target.value) as Priority)}>
              {priorityOrder.map(i => <option key={i} value={i}>{priorityLabels[i]}</option>)}
            </select>
          </label>
          <div className="task-options">
            <label>Assigner à
              <select className="input" value={assignee} disabled={busy} onChange={event => setAssignee(event.target.value)}>
                <option value="">Non assignée</option>
                {accounts.map(account => <option key={account._id} value={account._id}>{account.name}</option>)}
                {assignee && !accounts.some(account => account._id === assignee) && <option value={assignee}>Compte indisponible</option>}
              </select>
            </label>
            <label>Échéance
              <input className="input" type="date" disabled={busy} value={dueDate}
                required={!!post?.recurrence && post.recurrence !== "none"} onChange={event => setDueDate(event.target.value)} />
            </label>
          </div>
          <footer>
            {post ? (
              <ActionButton action="delete" label="Supprimer la tâche" disabled={busy} onClick={() => {
                if (confirm("Supprimer cette tâche ?")) void run(() => onDelete(post._id));
              }} />
            ) : (
              <button type="button" className="ghost-button" onClick={onClose} disabled={busy}>Annuler</button>
            )}
            <button type="submit" className="btn" disabled={busy || !title.trim()}>
              {post ? "Enregistrer" : "Ajouter"}
            </button>
          </footer>
        </form>
      ) : post && (
        <>
          <h2 id="item-heading">{post.title}</h2>
          <h3>Description</h3>
          <p className="reminder-task-body">{post.body || "Aucune description"}</p>
          <div className="reminder-task-meta">
            <span className="task-priority" data-level={post.priorityColor}>{priorityLabels[post.priorityColor]}</span>
            <span>Créée par {post.username}</span>
            {post.assignee && <span>Assignée à {accounts.find(a => a._id === post.assignee)?.name ?? "un compte indisponible"}</span>}
            {post.dueDate && <span>{formatDueDate(post.dueDate, post.dueTime)}</span>}
            {post.amount != null && <span className="reminder-amount-badge">{formatAmount(post.amount)}</span>}
          </div>
        </>
      )}
      {post && <>
          {post.recurrence && post.recurrence !== "none" && <p className="muted-copy"><i className="fa-solid fa-repeat" aria-hidden="true" /> {RECURRENCE_LABELS[post.recurrence]}</p>}
          {!!post.completionHistory?.length && <details className="task-history">
            <summary>{post.completionHistory.length} passage(s) enregistré(s)</summary>
            <ul>{post.completionHistory.slice(-5).reverse().map((entry, index) => <li key={`${entry.completedAt}-${index}`}>
              Fait le {new Date(entry.completedAt).toLocaleString("fr-FR")}
              {entry.dueDate ? ` · prévu le ${formatDueDate(entry.dueDate)}` : ""}
            </li>)}</ul>
          </details>}
      </>}
      {error && <p role="alert">{error}</p>}
    </ItemDialog>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, OverviewHero, Success } from "../components/index.ts";
import HomeQuickAdd from "../components/HomeQuickAdd.tsx";
import { getNonoData } from "../controllers/NonoController.ts";
import { getPosts as getReminderPosts, actOnPost } from "../controllers/ReminderPostsController.ts";
import { getPosts as getShoppingPosts } from "../controllers/ShoppingPostsController.ts";
import { getTacoData } from "../controllers/TacoController.ts";
import { useApp } from "../contexts/AppContext.tsx";
import type { ReminderPost } from "../types/index.ts";
import { parseStoredDate, startOfDay } from "../utils/dateUtils.ts";
import "../style/home.css";
import { canUserWrite, isUserAdmin } from "../utils/permissions.ts";

const DEFAULT_PANELS = ["tasks", "care", "shopping", "house"] as const;
const PANEL_LABELS = { tasks: "À faire", care: "Échéances de la famille", shopping: "Courses", house: "Maison" };
type PanelId = typeof DEFAULT_PANELS[number];
const loadPanels = (userId: string | null): Array<{ id: PanelId; visible: boolean }> => {
  try {
    const stored = JSON.parse(localStorage.getItem(`home-panels:${userId}`) || "null");
    if (Array.isArray(stored) && stored.length === DEFAULT_PANELS.length && new Set(stored.map((item) => item?.id)).size === DEFAULT_PANELS.length && stored.every((item) => DEFAULT_PANELS.includes(item?.id) && typeof item.visible === "boolean")) return stored;
  } catch { /* Use defaults if this device's preferences are unavailable. */ }
  return DEFAULT_PANELS.map((id) => ({ id, visible: true }));
};

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const parseTaskDate = (value?: string | Date | null): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : startOfDay(date);
};

const formatLongDate = (date: Date): string =>
  new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);

const formatDate = (date: Date): string =>
  new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);

const formatRelativeDate = (date: Date): string => {
  const today = startOfDay(new Date());
  const days = Math.round((startOfDay(date).getTime() - today.getTime()) / DAY_IN_MS);

  if (days < -1) return `En retard de ${Math.abs(days)} jours`;
  if (days === -1) return "En retard d’un jour";
  if (days === 0) return "Aujourd’hui";
  if (days === 1) return "Demain";
  return `Dans ${days} jours`;
};

const priorityLabels = ["Normale", "À surveiller", "Importante", "Urgente"];

const Home = () => {
  const {
    user,
    shoppingItems,
    setShoppingItems,
    reminderPosts,
    setReminderPosts,
    taco,
    setTaco,
    nono,
    setNono,
  } = useApp();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyTask, setBusyTask] = useState<string | null>(null);
  const [panels, setPanels] = useState(() => loadPanels(user.id));
  useEffect(() => {
    try { localStorage.setItem(`home-panels:${user.id}`, JSON.stringify(panels)); } catch { /* Optional device preference. */ }
  }, [panels, user.id]);
  const panelStyle = (id: PanelId) => ({ order: panels.findIndex((panel) => panel.id === id), display: panels.find((panel) => panel.id === id)?.visible ? undefined : "none" });
  const taskAction = async (post: ReminderPost, action: "complete" | "postpone") => {
    if (busyTask) return;
    setBusyTask(post._id);
    try {
      const updated = await actOnPost(post, action);
      setReminderPosts((posts) => posts.map((item) => item._id === updated._id ? updated : item));
      setSuccess(action === "postpone" ? "Tâche reportée à demain" : updated.status === "todo" ? "Passage enregistré, prochaine échéance planifiée" : "Tâche terminée");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Modification impossible");
    } finally { setBusyTask(null); }
  };

  useEffect(() => {
    let active = true;

    const loadOverview = async () => {
      setLoading(true);
      const results = await Promise.allSettled([
        getShoppingPosts(),
        getReminderPosts(),
        getTacoData(),
        getNonoData(),
      ]);

      if (!active) return;

      const [shoppingResult, reminderResult, tacoResult, nonoResult] = results;
      if (shoppingResult.status === "fulfilled") setShoppingItems(shoppingResult.value.posts);
      if (reminderResult.status === "fulfilled") setReminderPosts(reminderResult.value.posts);
      if (tacoResult.status === "fulfilled") setTaco(tacoResult.value);
      if (nonoResult.status === "fulfilled") setNono(nonoResult.value);

      if (results.some((result) => result.status === "rejected")) {
        setError("Certaines informations n’ont pas pu être chargées. Réessaie dans un instant.");
      } else {
        setError(null);
      }
      setLoading(false);
    };

    void loadOverview();
    return () => {
      active = false;
    };
  }, [setNono, setReminderPosts, setShoppingItems, setTaco]);

  const today = startOfDay(new Date());
  const actionableTasks = useMemo(
    () => reminderPosts
      .filter((post) => {
        const dueDate = parseTaskDate(post.dueDate);
        return post.status !== "done" && dueDate && dueDate.getTime() <= today.getTime();
      })
      .sort((left, right) => {
        const dateDifference = (parseTaskDate(left.dueDate)?.getTime() || 0) - (parseTaskDate(right.dueDate)?.getTime() || 0);
        return dateDifference || right.priorityColor - left.priorityColor;
      }),
    [reminderPosts, today.getTime()]
  );

  const shoppingSummary = useMemo(() => shoppingItems
    .map((list) => ({
      id: list._id,
      name: list.name,
      items: list.shoppingList.filter((item) => !item.checked),
    }))
    .filter((list) => list.items.length > 0), [shoppingItems]);
  const shoppingCount = shoppingSummary.reduce((total, list) => total + list.items.length, 0);

  const careItems = useMemo(() => [
    { id: "taco-vermifuge", owner: "Coco", label: "Vermifuge", date: taco.vermifugeReminder, icon: "fa-capsules", path: "/taco" },
    { id: "taco-antipuce", owner: "Coco", label: "Anti-puces", date: taco.antiPuceReminder, icon: "fa-shield-dog", path: "/taco" },
    { id: "taco-vaccine", owner: "Coco", label: "Vaccin annuel", date: taco.annualVaccineReminder, icon: "fa-syringe", path: "/taco" },
    { id: "nono-checkup", owner: "Nono", label: "RDV pédiatre", date: nono.checkupDate, icon: "fa-user-doctor", path: "/nono" },
    { id: "nono-vaccine", owner: "Nono", label: "Vaccin", date: nono.vaccineReminder, icon: "fa-syringe", path: "/nono" },
  ]
    .map((item) => ({ ...item, parsedDate: parseStoredDate(item.date) }))
    .filter((item): item is typeof item & { parsedDate: Date } => Boolean(item.parsedDate))
    .sort((left, right) => left.parsedDate.getTime() - right.parsedDate.getTime()), [nono, taco]);

  const nextCare = careItems[0];
  const overdueTasks = actionableTasks.filter((post) => {
    const date = parseTaskDate(post.dueDate);
    return date && date.getTime() < today.getTime();
  }).length;

  const heroStats = [
    {
      label: "À faire",
      value: actionableTasks.length,
      note: overdueTasks > 0 ? `${overdueTasks} en retard` : "Pour aujourd’hui",
      valueClassName: overdueTasks > 0 ? "is-overdue" : undefined,
    },
    {
      label: "Courses",
      value: shoppingCount,
      note: shoppingCount === 1 ? "Article à acheter" : "Articles à acheter",
    },
    {
      label: "Prochain soin",
      value: nextCare?.label || "Aucun",
      note: nextCare ? `${nextCare.owner} · ${formatRelativeDate(nextCare.parsedDate)}` : "Tout est à jour",
      valueClassName: nextCare && nextCare.parsedDate.getTime() < today.getTime() ? "is-overdue" : undefined,
    },
  ];

  return (
    <section className="card home-shell">
      {error && <Alert msg={error} setMsg={setError} />}
      {success && <Success msg={success} setMsg={setSuccess} />}

      <OverviewHero
        eyebrow={formatLongDate(today)}
        title={`Bonjour${user.name ? ` ${user.name}` : ""}`}
        subtitle="Voici ce qui mérite ton attention aujourd’hui."
        badgeIcon="fa-house"
        stats={heroStats}
        className="home-hero"
      />
      <HomeQuickAdd />
      <details className="home-personalize">
        <summary>Personnaliser mon accueil</summary>
        <p>Choisis les cartes et leur ordre sur cet appareil.</p>
        {panels.map((panel, index) => <div key={panel.id} className="home-preference-row">
          <label><input type="checkbox" checked={panel.visible} onChange={(event) => setPanels((items) => items.map((item) => item.id === panel.id ? { ...item, visible: event.target.checked } : item))} /> {PANEL_LABELS[panel.id]}</label>
          <button type="button" className="ghost-button" disabled={index === 0} aria-label={`Monter ${PANEL_LABELS[panel.id]}`} onClick={() => setPanels((items) => { const next = [...items]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next; })}>↑ Monter</button>
        </div>)}
      </details>

      {loading ? (
        <div className="home-loading" role="status">
          <i className="fa-solid fa-spinner fa-spin"></i>
          <span>Chargement de la journée…</span>
        </div>
      ) : (
        <div className="home-grid">
          <section className="home-panel home-panel-tasks" style={panelStyle("tasks")}>
            <div className="home-panel-head">
              <div>
                <p className="eyebrow">Aujourd’hui</p>
                <h2>À faire</h2>
              </div>
              <Link to="/reminders" className="home-panel-link">Voir les tâches</Link>
            </div>

            {actionableTasks.length > 0 ? (
              <ul className="home-list">
                {actionableTasks.slice(0, 5).map((post: ReminderPost) => {
                  const dueDate = parseTaskDate(post.dueDate)!;
                  return (
                    <li key={post._id} className="home-list-item">
                      <span className={`home-item-icon priority-${post.priorityColor}`}><i className="fa-solid fa-check"></i></span>
                      <div className="home-item-copy">
                        <strong>{post.title}</strong>
                        <span>{formatRelativeDate(dueDate)}{post.dueTime ? ` · ${post.dueTime}` : ""}</span>
                      </div>
                      <span className="home-item-meta">{priorityLabels[post.priorityColor] || priorityLabels[0]}</span>
                      {canUserWrite(user) && (post.user === user.id || isUserAdmin(user)) && <div className="home-task-actions">
                        <button className="ghost-button" disabled={!!busyTask} aria-label={`Terminer ${post.title}`} onClick={() => void taskAction(post, "complete")}><i className="fa-solid fa-check" aria-hidden="true" /> Fait</button>
                        <button className="ghost-button" disabled={!!busyTask} aria-label={`Reporter ${post.title} à demain`} onClick={() => void taskAction(post, "postpone")}>Demain</button>
                      </div>}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="home-empty"><i className="fa-solid fa-mug-hot"></i><p>Rien d’urgent aujourd’hui.</p></div>
            )}
          </section>

          <section className="home-panel" style={panelStyle("care")}>
            <div className="home-panel-head">
              <div>
                <p className="eyebrow">Santé</p>
                <h2>Prochaines échéances</h2>
              </div>
            </div>

            {careItems.length > 0 ? (
              <ul className="home-list">
                {careItems.slice(0, 4).map((item) => (
                  <li key={item.id}>
                    <Link to={item.path} className="home-list-item home-list-link">
                      <span className="home-item-icon care"><i className={`fa-solid ${item.icon}`}></i></span>
                      <div className="home-item-copy">
                        <strong>{item.label}</strong>
                        <span>{item.owner} · {formatDate(item.parsedDate)}</span>
                      </div>
                      <span className={`home-date-pill ${item.parsedDate.getTime() < today.getTime() ? "is-overdue" : ""}`}>
                        {formatRelativeDate(item.parsedDate)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="home-empty"><i className="fa-solid fa-heart-circle-check"></i><p>Aucune échéance renseignée.</p></div>
            )}
          </section>

          <section className="home-panel home-panel-shopping" style={panelStyle("shopping")}>
            <div className="home-panel-head">
              <div>
                <p className="eyebrow">À acheter</p>
                <h2>Courses</h2>
              </div>
              <Link to="/shopping" className="home-panel-link">Ouvrir les courses</Link>
            </div>

            {shoppingCount > 0 ? (
              <div className="home-shopping-lists">
                {shoppingSummary.slice(0, 4).map((list) => (
                  <div key={list.id} className="home-shopping-list">
                    <div>
                      <strong>{list.name}</strong>
                      <span>{list.items.length} article{list.items.length > 1 ? "s" : ""}</span>
                    </div>
                    <p>{list.items.slice(0, 3).map((item) => item.title).join(", ")}{list.items.length > 3 ? "…" : ""}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="home-empty"><i className="fa-solid fa-basket-shopping"></i><p>La liste de courses est vide.</p></div>
            )}
          </section>
          <section className="home-panel home-house-preview" style={panelStyle("house")}>
            <div className="home-panel-head"><div><p className="eyebrow">Chez nous</p><h2>Maison</h2></div><Link to="/house" className="home-panel-link">Ouvrir la maison</Link></div>
            <p>Retrouve les tâches d’entretien et prépare tes futurs objets connectés.</p>
            <span className="home-date-pill">Aucun objet connecté configuré</span>
          </section>
        </div>
      )}
    </section>
  );
};

export default Home;

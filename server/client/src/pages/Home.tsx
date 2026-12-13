import { useHouseData } from "../hooks/useHouseData.ts";
import type { Board } from "../controllers/ChoresController.ts";
import Weather from "../components/Weather.tsx";
import { urgentGroceries } from "../utils/groceries.ts";
import { useMemo, useState } from "react";
import HomeDisplay from "../components/HomeDisplay.tsx";
import { Link, useSearchParams } from "react-router-dom";
import { OverviewHero } from "../components/index.ts";
import CocoMeals from "../components/CocoMeals.tsx";
import { useHouseholdSnapshot } from "../hooks/useHouseholdSync.ts";
import { useApp } from "../contexts/AppContext.tsx";
import type { ReminderPost } from "../types/index.ts";
import { parseStoredDate, startOfDay } from "../utils/dateUtils.ts";
import { dashboardTasks, parseTaskDate, taskAgenda, taskPriorities } from "../utils/taskAgenda.ts";
import "../style/home.css";
import { canUserWrite } from "../utils/permissions.ts";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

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

function ChoreSummary() {
  const { data, error } = useHouseData<{ data: Board }>("chores");
  const board = data?.data;
  return <section className="home-panel">
    <div className="home-panel-head"><h2>Corvées</h2><Link className="home-panel-link" to="/children">Voir le planning →</Link></div>
    {!board ? <p>{error || "Chargement…"}</p> : !board.period.rows.length ? <p>Aucune rotation prévue.</p> : <>
      {board.period.upcoming && <p>Premier tour le {formatDate(parseTaskDate(board.period.start)!)}</p>}
      <ul className="home-groceries">{board.period.rows.map(row => <li key={row.id}>
        <b>{row.name}</b><span>{row.current.map(i => board.chores[i].title).join(" · ") || "Repos"}</span>
      </li>)}</ul>
    </>}
  </section>;
}

const Home = () => {
  const [params, setParams] = useSearchParams();
  const enterDisplay = () => {
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
    setParams({ salon: "1" }, { replace: true });
  };
  const {
    user,
    shoppingItems,
    reminderPosts,
    taco,
    nono,
  } = useApp();
  const { loading, ready, tasksReady, shoppingReady, careReady } = useHouseholdSnapshot();
  const today = startOfDay(new Date());
  const [expanded, setExpanded] = useState(false);
  const agenda = useMemo(() => taskAgenda(reminderPosts, today), [reminderPosts, today.getTime()]);
  const tasks = dashboardTasks(reminderPosts, agenda.today);
  const limit = Math.max(5, tasks.filter(task => task.priorityColor === 3).length);

  const shopping = urgentGroceries(shoppingItems);
  const shoppingCount = shopping.length;
  const careItems = useMemo(() => [
    { id: "taco-vermifuge", owner: "Taco", label: "Vermifuge", date: taco.vermifugeReminder, icon: "fa-capsules", path: "/taco" },
    { id: "taco-antipuce", owner: "Taco", label: "Anti-puces", date: taco.antiPuceReminder, icon: "fa-shield-dog", path: "/taco" },
    { id: "taco-grooming", owner: "Taco", label: "Toiletteur", date: taco.groomingDate, time: taco.groomingTime, icon: "fa-scissors", path: "/taco" },
    { id: "taco-vaccine", owner: "Taco", label: "Vaccin annuel", date: taco.annualVaccineReminder, icon: "fa-syringe", path: "/taco" },
    { id: "nono-checkup", owner: "Nono", label: "RDV pédiatre", date: nono.checkupDate, time: nono.checkupTime, icon: "fa-user-doctor", path: "/nono" },
    { id: "nono-vaccine", owner: "Nono", label: "Vaccin", date: nono.vaccineReminder, icon: "fa-syringe", path: "/nono" },
  ]
    .map((item) => ({ ...item, parsedDate: parseStoredDate(item.date) }))
    .filter((item): item is typeof item & { parsedDate: Date } => Boolean(item.parsedDate))
    .sort((left, right) => left.parsedDate.getTime() - right.parsedDate.getTime() || (left.time || "24:00").localeCompare(right.time || "24:00")), [nono, taco]);

  if (params.get("salon") === "1") {
    return <HomeDisplay care={careItems} onExit={() => setParams({}, { replace: true })} />;
  }

  const nextCare = careItems[0];
  const overdueTasks = agenda.overdue;

  const heroStats = [
    {
      label: "À faire",
      value: tasks.length,
      note: overdueTasks > 0 ? `${overdueTasks} en retard` : "Urgences incluses",
      valueClassName: overdueTasks > 0 ? "is-overdue" : undefined,
    },
    {
      label: "Courses urgentes",
      value: shoppingCount,
      note: shoppingCount === 1 ? "Article à acheter" : "Articles à acheter",
    },
    {
      label: "Prochain soin",
      value: nextCare?.label || "Aucun",
      note: nextCare ? `${nextCare.owner} · ${formatRelativeDate(nextCare.parsedDate)}${nextCare.time ? " à " + nextCare.time : ""}` : "Tout est à jour",
      valueClassName: nextCare && nextCare.parsedDate.getTime() < today.getTime() ? "is-overdue" : undefined,
    },
  ];

  return (
    <section className="card home-shell">
      <OverviewHero
        eyebrow={formatLongDate(today)}
        title={`Bonjour${user.name ? ` ${user.name}` : ""}`}
        action={<button className="ghost-button home-display-trigger" onClick={enterDisplay}>
          <i className="fa-solid fa-expand" aria-hidden /> Plein écran
        </button>}
        extraStat={<section className="nono-stat weather-tile">
          <span className="nono-stat-label">Météo</span>
          <Weather />
        </section>}
        badgeIcon="fa-house"
        stats={ready ? heroStats : []}
        className="home-hero"
      />
      {!loading && !ready && <p role="status">Certaines informations sont indisponibles. Nouvelle tentative automatique…</p>}
      {loading ? (
        <div className="home-loading" role="status">
          <i className="fa-solid fa-spinner fa-spin"></i>
          <span>Chargement de la journée…</span>
        </div>
      ) : (
        <div className="home-grid">
          <div className="home-stack">
            <section className="home-panel home-panel-tasks" hidden={!tasksReady}>
              <div className="home-panel-head">
                <div>
                  <p className="eyebrow">Tâches du foyer</p>
                  <h2>Urgences et tâches du jour</h2>
                </div>
                <Link to="/reminders" className="home-panel-link">Voir les tâches</Link>
              </div>

              {tasks.length > 0 ? (
                <ul className="home-list">
                  {(expanded ? tasks : tasks.slice(0, limit)).map((post: ReminderPost) => {
                    const dueDate = parseTaskDate(post.dueDate);
                    return (
                      <li key={post._id} className="home-list-item">
                        <span className={`home-item-icon priority-${post.priorityColor}`}><i className="fa-solid fa-check"></i></span>
                        <div className="home-item-copy">
                          <strong>{post.priorityColor === 3 && <span className="task-priority" data-level="3">Urgente · </span>}{post.title}</strong>
                          <span>{post.assigneeName && post.assigneeName + " · "}{dueDate ? formatRelativeDate(dueDate) : "Sans date"}{post.dueTime ? ` · ${post.dueTime}` : ""}</span>
                        </div>
                        {post.priorityColor !== 3 && <span className="home-item-meta">{taskPriorities[post.priorityColor] || taskPriorities[0]}</span>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="home-empty"><i className="fa-solid fa-mug-hot"></i>
                  <p>Rien d’urgent aujourd’hui.</p>
                </div>
              )}
              {tasks.length > limit && (
                <button type="button" className="ghost-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                  {expanded ? "Voir moins" : `Voir les ${tasks.length} tâches`}
                </button>
              )}
            </section>

            {tasksReady && agenda.upcoming.length > 0 && <section className="home-panel">
              <div className="home-panel-head"><h2>Échéances des 7 prochains jours</h2></div>
              <ul className="home-groceries">{agenda.upcoming.map(task => <li key={task._id}>
                <span>{task.title}</span><b>{formatRelativeDate(parseTaskDate(task.dueDate)!)}</b>
              </li>)}</ul>
            </section>}
            <ChoreSummary />
          </div>
          <div className="home-stack">
            <section className="home-panel" hidden={!careReady}>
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
                          <span>{item.owner} · {formatDate(item.parsedDate)}{item.time && " à " + item.time}</span>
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

            <section className="home-panel home-panel-shopping" hidden={!shoppingReady}>
              <div className="home-panel-head">
                <div>
                  <p className="eyebrow">À acheter</p>
                  <h2>Courses urgentes</h2>
                </div>
                <Link to="/shopping" className="home-panel-link">Ouvrir les courses</Link>
              </div>

              {shoppingCount > 0 ? (
                <ul className="home-groceries">
                  {shopping.slice(0, 8).map(item => <li key={item._id}>
                    <span>{item.title}</span><b>{item.count} {item.unit === "u" ? "" : item.unit}</b>
                  </li>)}
                  {shopping.length > 8 && <li>+ {shopping.length - 8} autres articles</li>}
                </ul>
              ) : (
                <div className="home-empty"><i className="fa-solid fa-basket-shopping"></i><p>Aucun achat urgent.</p></div>
              )}
            </section>
            <div className="home-panel"><CocoMeals display canWrite={canUserWrite(user)} /></div>
          </div>
        </div>
      )}
    </section>
  );
};

export default Home;

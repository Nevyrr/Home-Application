import { useHouseData } from "../hooks/useHouseData.ts";
import type { Board } from "../controllers/ChoresController.ts";
import Weather from "../components/Weather.tsx";
import { dashboard } from "../utils/dashboard.ts";
import { isUrgent, priorityLabels } from "../../../shared/priority.ts";
import type { VoucherList, VoucherSummary } from "../utils/vouchers.ts";
import { useMemo, useState } from "react";
import HomeDisplay from "../components/HomeDisplay.tsx";
import { Link, useSearchParams } from "react-router-dom";
import { OverviewHero } from "../components/index.ts";
import CocoMeals from "../components/CocoMeals.tsx";
import { useHouseholdSnapshot } from "../hooks/useHouseholdSync.ts";
import { useApp } from "../contexts/AppContext.tsx";
import { parseStoredDate, startOfDay } from "../utils/dateUtils.ts";
import { homeDeadlines } from "../utils/displayAgenda.ts";
import { parseTaskDate } from "../utils/taskAgenda.ts";
import "../style/home.css";
import { canUserWrite, isUserAdmin } from "../utils/permissions.ts";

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
  const admin = isUserAdmin(user);
  const vouchers = useHouseData<VoucherList<VoucherSummary>>(admin ? "vouchers/urgent" : "");
  const visibleVouchers = admin && !vouchers.error ? vouchers.data : undefined;
  const { items, overdue } = dashboard(
    tasksReady ? reminderPosts : [], shoppingReady ? shoppingItems : [], visibleVouchers, today);
  const limit = Math.max(5, items.filter(isUrgent).length);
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
    return <HomeDisplay vouchers={visibleVouchers} care={careItems} onExit={() => setParams({}, { replace: true })} />;
  }

  const nextCare = careItems[0];
  const deadlines = homeDeadlines(tasksReady ? reminderPosts : [], careReady ? careItems : [], today);

  const heroStats = [
    {
      label: "Urgences et échéances",
      value: items.length,
      note: overdue > 0 ? `${overdue} en retard` : items.length ? "À traiter aujourd’hui" : "Tout est à jour",
      valueClassName: overdue > 0 ? "is-overdue" : undefined,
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
            <section className="home-panel home-panel-tasks">
              <div className="home-panel-head">
                <div>
                  <p className="eyebrow">Notre foyer</p>
                  <h2>Urgences et tâches du jour</h2>
                </div>
                <Link to="/reminders" className="home-panel-link">Voir les tâches</Link>
              </div>

              {admin && vouchers.error && <p role="status">Bons d’achat indisponibles. Nouvelle tentative automatique…</p>}
              {items.length > 0 ? (
                <ul className="home-list">
                  {(expanded ? items : items.slice(0, limit)).map(item => (
                    <li key={item.path + item.id}>
                      <Link className="home-list-item home-list-link" to={item.path}>
                        <span className="home-item-icon" data-level={item.priorityColor}><i className={"fa-solid " + item.icon} /></span>
                        <div className="home-item-copy">
                          <strong>{item.title}</strong>
                          <span>{[item.detail, item.path !== "/vouchers" && item.date && formatRelativeDate(item.date), item.time].filter(Boolean).join(" · ") || "Sans date"}</span>
                        </div>
                        <span className="home-item-meta task-priority" data-level={item.priorityColor}>{priorityLabels[item.priorityColor]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="home-empty"><i className="fa-solid fa-mug-hot"></i>
                  <p>{tasksReady && shoppingReady && (!admin || visibleVouchers) ? "Rien d’urgent aujourd’hui." : "Agenda incomplet"}</p>
                </div>
              )}
              {items.length > limit && (
                <button type="button" className="ghost-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                  {expanded ? "Voir moins" : `Voir les ${items.length} éléments`}
                </button>
              )}
            </section>

            <ChoreSummary />
          </div>
          <div className="home-stack">
            <section className="home-panel" hidden={!careReady && !tasksReady}>
              <div className="home-panel-head">
                <div>
                  <p className="eyebrow">30 prochains jours</p>
                  <h2>Prochaines échéances</h2>
                </div>
              </div>

              {deadlines.length > 0 ? (
                <ul className="home-list">
                  {deadlines.map((item) => (
                    <li key={item.path + item.id}>
                      <Link to={item.path} className="home-list-item home-list-link">
                        {item.icon && <span className="home-item-icon care"><i className={`fa-solid ${item.icon}`} aria-hidden /></span>}
                        <div className="home-item-copy">
                          <strong>{item.title}</strong>
                          <span>{item.owner && item.owner + " · "}{formatDate(item.date)}{item.time && " à " + item.time}</span>
                        </div>
                        <span className="home-date-pill">
                          {formatRelativeDate(item.date)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="home-empty"><i className="fa-solid fa-calendar-check" aria-hidden /><p>{tasksReady && careReady ? "Aucune échéance dans les 30 prochains jours." : "Agenda incomplet"}</p></div>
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

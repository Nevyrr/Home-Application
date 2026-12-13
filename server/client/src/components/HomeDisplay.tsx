import { dashboardTasks, parseTaskDate, taskAgenda } from "../utils/taskAgenda.ts";
import Weather from "./Weather.tsx";
import { urgentGroceries } from "../utils/groceries.ts";
import { useEffect, useRef, useState } from "react";
import { useApp } from "../contexts/AppContext.tsx";
import { useHouseholdSnapshot } from "../hooks/useHouseholdSync.ts";
import { displayAgenda, type CareDate } from "../utils/displayAgenda.ts";
import { startOfDay } from "../utils/dateUtils.ts";
import { canUserWrite } from "../utils/permissions.ts";
import CocoMeals from "./CocoMeals.tsx";
import "../style/homeDisplay.css";

const clock = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const fullDate = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const shortDate = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" });

function dateLabel(date: Date, now: Date) {
  const today = startOfDay(now);
  if (+date === +today) return "Aujourd’hui";
  today.setDate(today.getDate() + 1);
  return +date === +today ? "Demain" : shortDate.format(date);
}

function Schedule({ items, page, now, heading, late = false }: {
  items: { id: string; date: Date | null; title: string; icon: string; time: string; urgent?: boolean }[]; page: number; now: Date; late?: boolean; heading?: string;
}) {
  const size = late ? 2 : 4;
  const pages = Math.ceil(items.length / size);
  const index = page % (pages || 1);
  return <section className={late ? "display-late" : "display-next"}>
    <h2>{late ? "En retard · " + items.length : heading}
      {pages > 1 && <small>{index + 1} / {pages}</small>}
    </h2>
    {items.slice(index * size, (index + 1) * size).map(item =>
      <article key={item.id} className={item.urgent ? "display-late" : undefined}>
        <i className={"fa-solid " + item.icon} aria-hidden />
        <div>
          <small>{item.urgent && "Urgente · "}{item.date ? dateLabel(item.date, now) : "Sans date"}{item.time && " · " + item.time}</small>
          <h3>{item.title}</h3>
        </div>
      </article>
    )}
  </section>;
}

export default function HomeDisplay({ care, onExit }: { care: CareDate[]; onExit: () => void }) {
  const { user, reminderPosts, shoppingItems } = useApp();
  const { loading, tasksReady, shoppingReady, careReady, status } = useHouseholdSnapshot();
  const dialog = useRef<HTMLDialogElement>(null);
  const [now, setNow] = useState(() => new Date());
  const [page, setPage] = useState(0);
  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    let active = true;
    let lock: WakeLockSentinel | undefined;
    const wake = async () => {
      if (document.hidden) return;
      setNow(new Date());
      if (!navigator.wakeLock || (lock && !lock.released)) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (!active) await lock.release();
      } catch { /* Screen sleep is controlled by the device. */ }
    };
    void wake();
    const timer = setInterval(() => {
      setNow(new Date());
      setPage(value => value + 1);
    }, 15_000);
    document.addEventListener("visibilitychange", wake);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      void lock?.release();
      panel.close();
      if (document.fullscreenElement === document.documentElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  const agenda = taskAgenda(tasksReady ? reminderPosts : [], now);
  const daily = dashboardTasks(tasksReady ? reminderPosts : [], agenda.today).map(task => ({
    id: task._id, date: parseTaskDate(task.dueDate), time: task.dueTime || "",
    title: task.title, urgent: task.priorityColor === 3,
    icon: task.priorityColor === 3 ? "fa-flag" : "fa-calendar-check",
  }));
  const { next, overdue } = displayAgenda(agenda.upcoming.filter(task => task.priorityColor !== 3), careReady ? care : [], now);
  const shopping = urgentGroceries(shoppingItems);
  const end = startOfDay(now);
  end.setDate(end.getDate() + 8);
  const tomorrow = startOfDay(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const upcoming = next.filter(item => item.date >= tomorrow && item.date < end);
  const complete = tasksReady && careReady;
  return <dialog ref={dialog} className="home-display" aria-label="Mode salon" onCancel={onExit}>
    <header>
      <time>{clock.format(now)}</time>
      <div>
        <h1 tabIndex={-1} autoFocus>{fullDate.format(now)}</h1>
        <Weather />
        <p role="status">{loading ? "Chargement…" : !complete ? "Agenda partiel · nouvel essai automatique"
          : status !== "live" ? "Synchronisation interrompue" : "Agenda du foyer"}</p>
      </div>
      <button className="ghost-button" onClick={onExit}><i className="fa-solid fa-compress" aria-hidden /> Quitter</button>
    </header>
    <div className="display-grid">
      <div>
        <Schedule items={[...daily, ...next.filter(item => item.date < tomorrow)]}
          page={page} now={now} heading="Urgences et tâches du jour" />
        {complete && !daily.length && !next.some(item => item.date < tomorrow) && (
          <div className="display-coffee">
            <i className="fa-solid fa-mug-hot" aria-hidden />
            <p>Rien d’urgent aujourd’hui.</p>
          </div>
        )}
        {upcoming.length > 0 && <Schedule items={upcoming} page={page} now={now} heading="7 prochains jours" />}
      </div>
      <aside>
        {!!overdue.length && <Schedule items={overdue} page={page} now={now} late />}
        <CocoMeals display canWrite={canUserWrite(user)} />
        {shoppingReady && <section className="display-summary">
          <h2>Courses urgentes · {shopping.length}</h2>
          <p>{shopping.length ? shopping.slice(page % Math.ceil(shopping.length / 4) * 4).slice(0, 4)
            .map(item => item.title + " × " + item.count + (item.unit || "")).join(" · ") : "Aucun achat urgent"}</p>
        </section>}
      </aside>
    </div>
  </dialog>;
}

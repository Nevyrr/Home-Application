import { Suspense, useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useHouseActions } from "../hooks/useHouseActions.ts";
import { useMealPush } from "../hooks/useMealPush.ts";
import Icon from "../components/Icon.tsx";
import ThemeToggle from "../components/ThemeToggle.tsx";
import { useAuth, useReminderNotifications } from "../hooks/index.ts";
import "../style/topbar.css";
import "../style/house.css";
import { useHouseholdSync } from "../hooks/useHouseholdSync.ts";

const NAV_ITEMS = [
  { path: "/", icon: "fa-house", label: "Accueil" },
  { path: "/shopping", icon: "fa-cart-shopping", label: "Courses" },
  { path: "/reminders", icon: "fa-list-check", label: "Tâches" },
  { path: "/house", icon: "fa-lightbulb", label: "Maison" },
  { path: "/family", icon: "fa-heart", label: "Famille" },
];

const Layout = () => {
  const { pathname } = useLocation();
  const { user, logout, isAuthenticated } = useAuth();
  const notice = useHouseActions(isAuthenticated);

  const sync = useHouseholdSync();
  const { status, ready } = sync;
  const [, updateDevicePreference] = useState(0);
  useEffect(() => {
    const refresh = () => updateDevicePreference((value) => value + 1);
    window.addEventListener("device-notifications-changed", refresh);
    return () => window.removeEventListener("device-notifications-changed", refresh);
  }, []);
  const deviceEnabled = !!user.id && localStorage.getItem(`device-notifications:${user.id}`) === "true";
  useMealPush(user.id, deviceEnabled);
  useReminderNotifications(!!user.email && deviceEnabled, ready);

  const isSelected = (path: string): boolean => {
    return pathname === path || (path === "/house" && ["/tags", "/children", "/vouchers"].includes(pathname))
      || (path === "/family" && ["/taco", "/nono"].includes(pathname));
  };

  return (
    <>
      <header className="topbar-shell">
        <nav className="topbar-nav" aria-label="Navigation principale">
          <Link to="/" className="topbar-brand" aria-label="Davin Home — Accueil">
            <span className="topbar-brand-icon"><Icon imageName="DavinIcon.png" /></span>
          </Link>
          <div className="topbar-groups">
            <div className="topbar-main">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.path}
                  title={item.label}
                  aria-label={item.label}
                  to={item.path}
                  className={`topbar-button ${isSelected(item.path) ? "is-active" : ""}`}
                  aria-current={isSelected(item.path) ? "page" : undefined}
                >
                  <i className={`fa-solid ${item.icon} nav-icon`} aria-hidden="true"></i>
                  <span className="topbar-label">{item.label}</span>
                </Link>
              ))}
            </div>

            <div className="topbar-utility">
              {user.email && <span className={`sync-indicator sync-${status}`} role="status" title={status === "live" ? "Foyer synchronisé" : status === "offline" ? "Connexion interrompue, reconnexion automatique" : "Connexion au foyer…"}>
                <i className={`fa-solid ${status === "live" ? "fa-cloud-arrow-down" : status === "offline" ? "fa-triangle-exclamation" : "fa-spinner fa-spin"}`} aria-hidden="true" />
                <span className="sr-only">{status === "live" ? "Foyer synchronisé" : status === "offline" ? "Synchronisation interrompue" : "Connexion au foyer"}</span>
              </span>}
              <ThemeToggle className="topbar-button topbar-theme-toggle" />

              {user.email ? (
                <>
                  <Link
                    title="Profil"
                    aria-label="Compte"
                    to="/dashboard"
                    className={`topbar-button ${isSelected("/dashboard") ? "is-active" : ""}`}
                    aria-current={isSelected("/dashboard") ? "page" : undefined}
                  >
                    <i className="fa-solid fa-circle-user nav-icon"></i>
                  </Link>
                  <button title="Deconnexion" aria-label="Quitter" onClick={() => logout()} className="topbar-button">
                    <i className="fa-solid fa-right-from-bracket nav-icon"></i>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    title="Connexion"
                    aria-label="Connexion"
                    to="/login"
                    className={`topbar-button ${isSelected("/login") ? "is-active" : ""}`}
                    aria-current={isSelected("/login") ? "page" : undefined}
                  >
                    <i className="fa-solid fa-right-to-bracket nav-icon"></i>
                  </Link>
                  <Link
                    title="Inscription"
                    aria-label="Inscription"
                    to="/register"
                    className={`topbar-button ${isSelected("/register") ? "is-active" : ""}`}
                    aria-current={isSelected("/register") ? "page" : undefined}
                  >
                    <i className="fa-solid fa-user-plus nav-icon"></i>
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      </header>

      {notice.message && <div role="status" className="house-notice">{notice.message}<button aria-label="Fermer" onClick={notice.dismiss}>×</button></div>}
      <main className="app-main">
        <div key={pathname} className="page-transition">
          <Suspense fallback={<p role="status">Chargement…</p>}>
            <Outlet key={user.id} context={sync} />
          </Suspense>
        </div>
      </main>

      {user.email && (
        <nav className="bottom-tab-bar" aria-label="Navigation principale">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`bottom-tab-item ${isSelected(item.path) ? "is-active" : ""}`}
              aria-current={isSelected(item.path) ? "page" : undefined}
            >
              <i className={`fa-solid ${item.icon} bottom-tab-icon`}></i>
              <span className="bottom-tab-label">{item.label}</span>
            </Link>
          ))}
        </nav>
      )}
    </>
  );
};

export default Layout;

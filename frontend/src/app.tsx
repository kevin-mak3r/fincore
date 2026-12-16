import { HiddenBalances } from "./privacy";
import { Eye, EyeOff, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  History,
  UserRound,
  Shield,
  LogOut,
  Menu,
  X,
  PanelLeft,
  ChartNoAxesCombined,
} from "lucide-react";
import { demo, api, ApiError, type User } from "./api";
import { Accounts, Dashboard, Detail, History as Movements } from "./accounts";
import { Admin, Profile, Transfers } from "./operations";
import { Auth } from "./auth";
import { Report } from "./report";
import { Brand, Loading, ErrorBox } from "./ui";
function Shell({ user }: { user: User }) {
  const [hidden, hide] = useState(false);
  const [light, theme] = useState(false);
  const [open, setOpen] = useState(false),
    loc = useLocation();
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!open) {
      if (restoreFocus.current) menuButton.current?.focus();
      restoreFocus.current = false;
      return;
    }
    closeButton.current?.focus();
    const close = () => {
      restoreFocus.current = true;
      setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const resize = () => {
      if (window.innerWidth > 800) setOpen(false);
    };
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", resize);
    };
  }, [open]);
  const client = useQueryClient();
  const end = useMutation({
    mutationFn: () => api("/auth/logout", "POST"),
    onSuccess: () => {
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
      client.setQueryData(["me"], null);
    },
  });
  const links = [
    { path: "/", label: "Resumen", icon: LayoutDashboard },
    { path: "/cuentas", label: "Mis cuentas", icon: Wallet },
    { path: "/transferencias", label: "Transferencias", icon: ArrowLeftRight },
    { path: "/movimientos", label: "Movimientos", icon: History },
    { path: "/reportes", label: "Reportes", icon: ChartNoAxesCombined },
    { path: "/perfil", label: "Mi perfil", icon: UserRound },
    ...(user.role === "ADMIN"
      ? [{ path: "/administracion", label: "Administración", icon: Shield }]
      : []),
  ];
  const current =
    links.find((l) => l.path !== "/" && loc.pathname.startsWith(l.path)) ||
    links[0];
  return (
    <HiddenBalances.Provider value={hidden}>
      <div className={light ? "shell daylight" : "shell"}>
        <a href="#main" className="skip" inert={open}>
          Saltar al contenido
        </a>
        {open && (
          <button
            aria-hidden="true"
            tabIndex={-1}
            className="scrim"
            onClick={() => {
              restoreFocus.current = true;
              setOpen(false);
            }}
          />
        )}
        <aside
          id="personal-menu"
          aria-label="Espacio personal"
          className={open ? "opened" : ""}
        >
          <Brand />
          <button
            ref={closeButton}
            className="mobile-close"
            aria-label="Cerrar menú"
            onClick={() => {
              restoreFocus.current = true;
              setOpen(false);
            }}
          >
            <X />
          </button>
          <small>ESPACIO PERSONAL</small>
          <nav>
            {links.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                onClick={() => {
                  setOpen(false);
                  requestAnimationFrame(() => content.current?.focus());
                }}
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="sidefoot">
            <div className="simulation">
              <i />
              Entorno simulado
            </div>
            <button
              disabled={end.isPending}
              onClick={() =>
                demo ? window.location.assign("/") : end.mutate()
              }
            >
              <LogOut size={16} />
              {demo ? "Salir de la demo" : "Cerrar sesión"}
            </button>
            {end.isError && <ErrorBox error={end.error} />}
          </div>
        </aside>
        <div className="workspace" inert={open}>
          {demo && (
            <div className="demo-bar">
              <span>Demo · Datos ficticios</span>
              <a
                href="/demo"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.replaceState(null, "", "/demo");
                  window.location.reload();
                }}
              >
                Reiniciar
              </a>
              <a href="/">Salir</a>
            </div>
          )}
          <header className="top">
            <button
              ref={menuButton}
              aria-controls="personal-menu"
              className="mobile-menu"
              aria-label="Abrir menú"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu />
            </button>
            <PanelLeft size={16} className="desktop-icon" />
            <span>Banca personal</span>
            <span className="slash">/</span>
            <b>{current.label}</b>
            <div className="display-tools">
              <button
                title={hidden ? "Mostrar saldos" : "Ocultar saldos"}
                onClick={() => hide(!hidden)}
              >
                {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
              <button
                title={light ? "Tema oscuro" : "Tema claro"}
                onClick={() => theme(!light)}
              >
                {light ? <Moon size={18} /> : <Sun size={18} />}
              </button>
            </div>
            <NavLink
              to="/perfil"
              className="avatar"
              aria-label={
                user.displayName.trim().slice(0, 1).toUpperCase() +
                " · Ver perfil de " +
                user.displayName
              }
            >
              {user.displayName.trim().slice(0, 1).toUpperCase()}
            </NavLink>
          </header>
          <main ref={content} tabIndex={-1} id="main" className="content">
            <Routes>
              <Route path="/" element={<Dashboard user={user} />} />
              <Route path="/cuentas" element={<Accounts />} />
              <Route
                path="/transferencias"
                element={<Transfers user={user} />}
              />
              <Route path="/movimientos" element={<Movements />} />
              <Route path="/movimientos/:id" element={<Detail />} />
              <Route path="/reportes" element={<Report />} />
              <Route path="/perfil" element={<Profile user={user} />} />
              {user.role === "ADMIN" && (
                <Route path="/administracion" element={<Admin />} />
              )}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </HiddenBalances.Provider>
  );
}
function Startup() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 3500);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="boot">
      <Brand />
      <Loading />
      <p aria-live="polite">
        {slow
          ? "El servidor se está activando. Puede tardar alrededor de un minuto. Puedes explorar la demo mientras tanto."
          : "Comprobando tu sesión…"}
      </p>
      <a className="demo-entry" href="/demo">
        Explorar demo sin registro
      </a>
    </div>
  );
}
export function App() {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return await api<User>("/me");
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
  });
  if (me.isLoading) return <Startup />;
  if (me.isError)
    return (
      <div className="boot">
        <Brand />
        <ErrorBox error={me.error} again={() => me.refetch()} />
        <a className="demo-entry" href="/demo">
          Explorar demo sin registro
        </a>
      </div>
    );
  return me.data ? <Shell user={me.data} /> : <Auth />;
}

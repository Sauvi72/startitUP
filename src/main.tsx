import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Plus,
  LayoutGrid,
  BarChart3,
  Activity,
  MousePointer2,
  Play,
  Search,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Copy,
  Check,
  X,
  ImagePlus,
  Upload,
  Monitor,
  Link,
  Globe,
  Settings2,
  LogOut,
  Loader2,
  Trash2,
  GripVertical,
  Eye,
  Download,
  Layers,
  Clock3,
  CheckCircle2,
  HelpCircle,
  ExternalLink,
  GitBranch,
  BookOpen,
} from "lucide-react";
import "./style.css";

type Step = {
  id: string;
  title: string;
  body: string;
  cta: string;
  image: string;
  x: number;
  y: number;
  size: number;
  targetId: string;
};
type Demo = {
  id: string;
  title: string;
  description: string;
  category: string;
  steps: Step[];
  slug: string;
  published: boolean;
  version: number;
  updatedAt: number;
  views?: number;
  completed?: number;
};
type User = { id: string; name: string; email: string; guest: boolean };
const iconSize = 18;
const BASE = ((import.meta as any).env?.BASE_URL || "/").replace(/\/$/, "");
function withBase(path: string) {
  return BASE + path;
}
function assetUrl(src: string) {
  return src.startsWith("/") ? BASE + src : src;
}
async function api(path: string, method = "GET", body?: any) {
  const response = await fetch(BASE + "/api" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
function go(path: string) {
  history.pushState({}, "", withBase(path));
  dispatchEvent(new PopStateEvent("popstate"));
}
function stripBase(pathname: string) {
  if (!BASE) return pathname;
  if (pathname === BASE || pathname === BASE + "/") return "/";
  return pathname.startsWith(BASE + "/") ? pathname.slice(BASE.length) : pathname;
}
function usePath() {
  const [path, setPath] = useState(() => stripBase(location.pathname));
  useEffect(() => {
    const fn = () => setPath(stripBase(location.pathname));
    addEventListener("popstate", fn);
    return () => removeEventListener("popstate", fn);
  }, []);
  return path;
}
function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className={"logo " + (small ? "small" : "")}>
      <span className="logo-mark">
        <ArrowUpRight size={small ? 18 : 23} strokeWidth={3} />
      </span>
      <span>
        startit<span className="logo-up">UP</span>
        <span className="logo-dot">.</span>
      </span>
    </div>
  );
}
function Button({
  children,
  onClick,
  kind = "",
  disabled = false,
  type = "button",
  ...props
}: any) {
  return (
    <button
      type={type}
      className={"button " + kind}
      onClick={onClick}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}
function Spinner() {
  return (
    <div className="loading">
      <Loader2 className="spin" size={25} />
      <span>Getting things ready…</span>
    </div>
  );
}
function Modal({ title, children, onClose, wide = false }: any) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement;
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        const nodes = ref.current.querySelectorAll<HTMLElement>(
          "button,input,select,textarea,a[href]",
        );
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    addEventListener("keydown", handle);
    ref.current?.focus();
    return () => {
      removeEventListener("keydown", handle);
      prev?.focus();
    };
  }, []);
  return (
    <div
      className="modal-shade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={"modal " + (wide ? "wide" : "")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
        tabIndex={-1}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function App() {
  const path = usePath();
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [toast, setToast] = useState(""),
    [auth, setAuth] = useState(""),
    [help, setHelp] = useState(false);
  const toastTimer = useRef<any>(null);
  const notify = (s: string) => {
    setToast(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 5000);
  };
  useEffect(() => {
    api("/me")
      .then((d) => setUser(d.user))
      .catch((e) => notify(e.message))
      .finally(() => setLoading(false));
  }, []);
  const publicSlug = path.match(/^\/d\/([^/]+)$/)?.[1],
    previewId = path.match(/^\/preview\/([^/]+)$/)?.[1];
  if (loading) return <Spinner />;
  const editorId = path.match(/^\/editor\/([^/]+)$/)?.[1];
  let content;
  if (publicSlug || previewId)
    content = (
      <Player slug={publicSlug} previewId={previewId} notify={notify} />
    );
  else if (!user) content = <Welcome setUser={setUser} notify={notify} />;
  else if (editorId) content = <Editor id={editorId} notify={notify} />;
  else
    content = (
      <div className="app-shell">
        <aside className="sidebar">
          <a
            href={withBase("/")}
            onClick={(e) => {
              e.preventDefault();
              go("/");
            }}
          >
            <Logo />
          </a>
          <button
            className="workspace-button"
            onClick={() => setAuth("register")}
            disabled={!user.guest}
          >
            <span className="workspace-avatar">
              {user.guest ? "Y" : user.name[0].toUpperCase()}
            </span>
            <span>
              {user.guest ? "Your workspace" : user.name + "’s workspace"}
              <small>Personal workspace</small>
            </span>
            {user.guest ? (
              <ChevronDown size={15} />
            ) : (
              <span className="tiny-label">1</span>
            )}
          </button>
          <div className="nav-caption">WORKSPACE</div>
          <nav>
            {[
              { path: "/", name: "My demos", icon: LayoutGrid },
              { path: "/analytics", name: "Analytics", icon: BarChart3 },
              { path: "/insights", name: "Improvement studio", icon: Activity },
            ].map((n) => (
              <button
                key={n.path}
                className={"nav-item " + (path === n.path ? "active" : "")}
                onClick={() => go(n.path)}
              >
                <n.icon size={18} />
                <span>{n.name}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <button className="nav-item" onClick={() => setHelp(true)}>
              <HelpCircle size={18} />
              Getting started
              <ArrowUpRight size={14} className="push" />
            </button>
            <div className="profile">
              <span className="profile-avatar">
                {user.guest ? "Y" : user.name[0].toUpperCase()}
              </span>
              <span>
                {user.guest ? "Guest workspace" : user.name}
                <small>
                  {user.guest
                    ? "Save your work with an account"
                    : "Personal account"}
                </small>
              </span>
              <button
                className="icon-button"
                aria-label={user.guest ? "Create account" : "Sign out"}
                onClick={async () => {
                  if (user.guest) setAuth("register");
                  else {
                    await api("/auth/logout", "POST");
                    setUser(null);
                    go("/");
                  }
                }}
              >
                {user.guest ? <ArrowUpRight size={17} /> : <LogOut size={17} />}
              </button>
            </div>
          </div>
        </aside>
        <main className="main-content">
          <header className="topbar">
            <div className="breadcrumb">
              Workspace <ChevronRight size={13} />
              <span>
                {path === "/analytics"
                  ? "Analytics"
                  : path === "/insights"
                    ? "Improvement studio"
                    : "My demos"}
              </span>
            </div>
            <div className="topbar-right">
              <button
                className="icon-button"
                aria-label="Quick guide"
                onClick={() => setHelp(true)}
              >
                <HelpCircle size={18} />
              </button>
              {user.guest && (
                <Button
                  kind="outline small-button"
                  onClick={() => setAuth("register")}
                >
                  Create account <ArrowUpRight size={14} />
                </Button>
              )}
              <span className="profile-avatar" title={user.guest ? "Guest workspace" : user.name}>
                {user.guest ? "Y" : user.name[0].toUpperCase()}
              </span>
            </div>
          </header>
          {path === "/analytics" || path === "/insights" ? (
            <Analytics studio={path === "/insights"} notify={notify} />
          ) : (
            <Dashboard notify={notify} user={user} />
          )}
          <footer className="app-footer">
            <span>
              Built for your next “aha” moment.{" "}
              <a
                className="source-link"
                href={withBase("/api/download/source")}
                target="_blank"
                rel="noopener noreferrer"
              >
                Project source <Download size={11} />
              </a>
            </span>
            <Logo small />
          </footer>
        </main>
      </div>
    );
  return (
    <>
      {content}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {auth && (
        <Modal title="Make this workspace yours" onClose={() => setAuth("")}>
          <AuthForm
            mode={auth}
            setMode={setAuth}
            onUser={(u) => {
              setUser(u);
              setAuth("");
              notify("Your account is ready. Your demos are saved.");
            }}
          />
        </Modal>
      )}
      {help && (
        <Modal
          title="From first click to first impression"
          onClose={() => setHelp(false)}
        >
          <div className="guide-steps">
            {[
              [
                "01",
                "Capture your product",
                "Upload screenshots, import a capture file, or use the included Chrome extension. Only capture screens you intend to share.",
              ],
              [
                "02",
                "Tell the story",
                "Add a hotspot, a short instruction, and a next step. Use branches to skip to a specific screen.",
              ],
              [
                "03",
                "Publish and learn",
                "Publish a snapshot and share its link. Previews do not count as traffic. Analytics describe the current published version.",
              ],
              [
                "04",
                "Make the next version better",
                "The improvement studio flags drop-off, long pauses, and missed clicks once a step has at least 3 viewers. Suggestions are transparent rules, not AI judgments.",
              ],
            ].map(([n, t, b]) => (
              <div key={n}>
                <span>{n}</span>
                <section>
                  <h3>{t}</h3>
                  <p>{b}</p>
                </section>
              </div>
            ))}
          </div>
          <a
            className="button outline"
            href={withBase("/downloads/startitup-extension.zip")}
            download
          >
            <Download size={16} />
            Download capture extension
          </a>
          <p className="muted small-text">
            Unzip, open chrome://extensions, enable Developer mode, and choose
            Load unpacked. Select the extracted extension folder.
          </p>
        </Modal>
      )}
    </>
  );
}
function CodePreview({ label = "Workspace" }: { label?: string }) {
  return (
    <div className="code-preview" aria-hidden="true">
      <div className="code-preview-bar">
        <span>{label}</span>
        <div className="code-preview-dots">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="code-preview-cards">
        <div>
          <strong>12</strong>
          <span>Active</span>
        </div>
        <div>
          <strong>86%</strong>
          <span>Complete</span>
        </div>
        <div>
          <strong>8</strong>
          <span>Shared</span>
        </div>
      </div>
      <div className="code-preview-rows">
        <span />
        <span />
      </div>
    </div>
  );
}
function Welcome({ setUser, notify }: any) {
  const [mode, setMode] = useState("login"),
    [busy, setBusy] = useState(false);
  async function guest() {
    setBusy(true);
    try {
      setUser((await api("/auth/guest", "POST")).user);
      go("/");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="welcome">
      <div className="welcome-top">
        <Logo />
        <a
          className="button outline"
          href={withBase("/api/download/source")}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Download size={16} />
          Download source code <ExternalLink size={14} />
        </a>
      </div>
      <div className="welcome-grid">
        <section>
          <h1>Interactive product demos, without the busywork.</h1>
          <p>
            Capture screenshots, add clickable steps, and share a link.
          </p>
          <div className="welcome-pills">
            <span>
              <MousePointer2 size={15} /> Clickable steps
            </span>
            <span>
              <BarChart3 size={15} /> Step analytics
            </span>
          </div>
          <div className="welcome-sample">
            <CodePreview label="Orbit Workspace" />
          </div>
        </section>
        <div className="auth-card">
          <h2>
            {mode === "login"
              ? "Sign in to StartitUP"
              : "Create your account"}
          </h2>
          <p className="muted">Save your demos and track engagement.</p>
          <AuthForm
            mode={mode}
            setMode={setMode}
            onUser={(u) => {
              setUser(u);
              go("/");
            }}
          />
          <div className="divider">
            <span>or take a look around</span>
          </div>
          <Button kind="outline full" onClick={guest} disabled={busy}>
            {busy ? <Loader2 className="spin" size={17} /> : <Play size={16} />}
            Try the workspace
          </Button>
          <p className="auth-footnote">
            No email required. Start with an editable sample tour.
          </p>
        </div>
      </div>
      <footer className="welcome-footer">
        <span>Capture. Connect. Share. Improve.</span>
        <a
          className="source-link"
          href={withBase("/api/download/source")}
          target="_blank"
          rel="noopener noreferrer"
        >
          Download project source <Download size={11} />
        </a>
      </footer>
    </div>
  );
}
function AuthForm({ mode, setMode, onUser }: any) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: any) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.target));
    try {
      const d = await api(
        "/auth/" + (mode === "login" ? "login" : "register"),
        "POST",
        data,
      );
      onUser(d.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="auth-form" onSubmit={submit}>
      {mode !== "login" && (
        <label>
          Your name
          <input
            name="name"
            autoComplete="name"
            required
            maxLength={80}
            placeholder="Alex Morgan"
          />
        </label>
      )}
      <label>
        Email address
        <input
          type="email"
          name="email"
          autoComplete="email"
          required
          placeholder="you@company.com"
        />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          required
          minLength={mode === "login" ? 1 : 10}
          maxLength={200}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          placeholder={
            mode === "login" ? "Your password" : "At least 10 characters"
          }
        />
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <Button kind="primary full" type="submit" disabled={busy}>
        {busy ? <Loader2 size={18} className="spin" /> : null}
        {mode === "login" ? "Sign in" : "Create your account"}
        <ArrowRight size={17} />
      </Button>
      <p className="auth-switch">
        {mode === "login" ? "New around here?" : "Already have an account?"}{" "}
        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
          }}
        >
          {mode === "login" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </form>
  );
}
function Dashboard({ notify, user }: any) {
  const [demos, setDemos] = useState<Demo[]>([]),
    [loading, setLoading] = useState(true),
    [tab, setTab] = useState("All demos"),
    [query, setQuery] = useState(""),
    [modal, setModal] = useState(false),
    [sort, setSort] = useState("updated"),
    [menu, setMenu] = useState("");
  const load = () =>
    api("/demos")
      .then((d) => setDemos(d.demos))
      .catch((e) => notify(e.message))
      .finally(() => setLoading(false));
  useEffect(() => {
    load();
  }, []);
  const views = demos.reduce((n, d) => n + d.views, 0),
    completed = demos.reduce((n, d) => n + d.completed, 0);
  const filtered = demos
    .filter(
      (d) =>
        (tab === "All demos" ||
          (tab === "Published" ? d.published : !d.published)) &&
        `${d.title} ${d.description}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "views"
          ? b.views - a.views
          : b.updatedAt - a.updatedAt,
    );
  async function action(d: Demo, type: string) {
    setMenu("");
    try {
      if (type === "duplicate") {
        const r = await api(`/demos/${d.id}/duplicate`, "POST");
        notify("A fresh copy is ready.");
        go("/editor/" + r.id);
      } else if (type === "delete") {
        if (
          !confirm(
            `Delete “${d.title}”? Its published link and analytics will also be deleted.`,
          )
        )
          return;
        await api("/demos/" + d.id, "DELETE");
        notify("Demo deleted.");
        load();
      } else {
        await navigator.clipboard.writeText(
          location.origin + withBase("/d/" + d.slug),
        );
        notify("Published demo link copied.");
      }
    } catch (e) {
      notify(e.message);
    }
  }
  return (
    <div className="page dashboard">
      <section className="tour-intro">
        <div className="tour-intro-copy">
          <h2>
            Turn screenshots into <em>interactive</em> product tours
          </h2>
          <p>
            Show, explain, and improve your product — all in one place.
          </p>
          <Button kind="primary" onClick={() => setModal(true)}>
            <Play size={15} />
            Create demo
            <ArrowRight size={15} />
          </Button>
        </div>
        <div className="tour-preview" aria-hidden="true">
          <div className="tour-preview-dots">
            <i />
            <i />
            <i />
          </div>
          <div className="tour-preview-body">
            <div className="tour-preview-nav">
              <span />
              <span />
              <span />
            </div>
            <div className="tour-preview-main">
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="tour-preview-hotspot">
            <span />
          </div>
          <div className="tour-preview-pill">
            Explore the tour <ArrowRight size={12} />
          </div>
        </div>
      </section>
      <section className="stats-grid">
        {[
          {
            label: "Total demos",
            value: demos.length,
            icon: Layers,
            badgeIcon: Play,
            delta: `+${demos.length}`,
            tone: "",
          },
          {
            label: "Demo views",
            value: views,
            icon: Eye,
            badgeIcon: Eye,
            delta: `+${views}`,
            tone: "",
          },
          {
            label: "Completion rate",
            value: views ? Math.round((completed / views) * 100) + "%" : "—",
            icon: CheckCircle2,
            badgeIcon: Check,
            delta: views ? `${completed} done` : "—",
            tone: "sage",
          },
          {
            label: "Published demos",
            value: demos.filter((d) => d.published).length,
            icon: Globe,
            badgeIcon: Clock3,
            delta: `+${demos.filter((d) => d.published).length}`,
            tone: "",
          },
        ].map((s) => (
          <div className="stat-card" key={s.label}>
            <span className={"stat-icon-badge " + s.tone}>
              <s.badgeIcon size={18} />
            </span>
            <div className="stat-main">
              <strong>{s.value}</strong>
              <span>{s.label}</span>
            </div>
            <div className="stat-side">
              <s.icon size={15} />
              <span className="stat-delta">{s.delta}</span>
            </div>
          </div>
        ))}
      </section>
      <section className="demo-library">
        <div className="library-heading">
          <h2>My demos</h2>
          <Button kind="primary small-button" onClick={() => setModal(true)}>
            <Plus size={15} />
            New demo
          </Button>
        </div>
        <div className="library-toolbar">
          <div className="tabs">
            {["All demos", "Published", "Drafts"].map((t) => (
              <button
                className={tab === t ? "active" : ""}
                key={t}
                onClick={() => setTab(t)}
              >
                {t}
                {t === "All demos" && <span>{demos.length}</span>}
              </button>
            ))}
          </div>
          <div className="library-tools">
            <label className="search">
              <Search size={16} />
              <input
                name="search"
                aria-label="Search demos"
                placeholder="Find a demo…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              name="sort"
              aria-label="Sort demos"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="updated">Last updated</option>
              <option value="title">Name A–Z</option>
              <option value="views">Most viewed</option>
            </select>
          </div>
        </div>
        {loading ? (
          <Spinner />
        ) : (
          <div className="demo-grid">
            {filtered.map((d) => (
              <article className="demo-card" key={d.id}>
                <button
                  className="demo-thumbnail"
                  aria-label={"Edit " + d.title}
                  onClick={() => go("/editor/" + d.id)}
                >
                  {d.steps[0] ? (
                    d.steps[0].image.startsWith("/samples/") ? (
                      <CodePreview label={d.title} />
                    ) : (
                      <img src={assetUrl(d.steps[0].image)} alt="" />
                    )
                  ) : (
                    <div className="blank-thumbnail">
                      <ImagePlus size={28} />
                      <span>No screenshots yet</span>
                    </div>
                  )}
                  <span
                    className={"status " + (d.published ? "published" : "")}
                  >
                    <i />
                    {d.published ? "Published" : "Draft"}
                  </span>
                  <span className="step-count">
                    <Layers size={12} />
                    {d.steps.length} steps
                  </span>
                  <span className="thumbnail-hover">
                    <MousePointer2 size={17} /> Open editor
                  </span>
                </button>
                <div className="demo-card-body">
                  <div className="demo-title-row">
                    <button onClick={() => go("/editor/" + d.id)}>
                      <h3>{d.title}</h3>
                    </button>
                    <div className="card-menu">
                      <button
                        className="icon-button"
                        aria-label={"Actions for " + d.title}
                        onClick={() => setMenu(menu === d.id ? "" : d.id)}
                      >
                        <MoreHorizontal size={20} />
                      </button>
                      {menu === d.id && (
                        <>
                          <button
                            className="menu-dismiss"
                            aria-label="Close actions"
                            onClick={() => setMenu("")}
                          />
                          <div className="dropdown">
                            <button onClick={() => action(d, "duplicate")}>
                              <Copy size={15} />
                              Duplicate
                            </button>
                            {d.published && (
                              <button onClick={() => action(d, "copy")}>
                                <Link size={15} />
                                Copy link
                              </button>
                            )}
                            <button
                              className="danger-text"
                              onClick={() => action(d, "delete")}
                            >
                              <Trash2 size={15} />
                              Delete demo
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  <p>{d.description || "A new story, waiting to be told."}</p>
                  <div className="demo-card-bottom">
                    <span>
                      <span className="owner-avatar">
                        {user?.guest
                          ? "Y"
                          : user?.name?.[0]?.toUpperCase() || "Y"}
                      </span>
                      {d.category}
                    </span>
                    <span>
                      <Eye size={13} />
                      {d.views}
                      <span className="dot-divider">·</span>
                      {new Date(d.updatedAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                </div>
              </article>
            ))}
            <button className="new-demo-card" onClick={() => setModal(true)}>
              <span className="new-demo-icon">
                <Plus size={22} strokeWidth={1.5} />
              </span>
              <strong>New demo</strong>
              <span>Start from screenshots or a capture file.</span>
              <span className="text-button">
                Create demo <ArrowUpRight size={14} />
              </span>
            </button>
            <div className="studio-card">
              <div>
                <div className="studio-card-head">
                  <span className="studio-card-icon">
                    <Activity size={17} />
                  </span>
                  <button
                    className="icon-button"
                    aria-label="View insights"
                    onClick={() => go("/insights")}
                  >
                    <ArrowUpRight size={16} />
                  </button>
                </div>
                <h3>Improvement studio</h3>
                <p>
                  Find confusing steps in your demos with rule-based insights.
                </p>
              </div>
              <div>
                <Button kind="outline small-button" onClick={() => go("/insights")}>
                  Open studio <ArrowRight size={14} />
                </Button>
              </div>
              <div className="studio-card-bars" aria-hidden="true">
                <i style={{ height: 18 }} />
                <i style={{ height: 28 }} />
                <i style={{ height: 38 }} />
                <i style={{ height: 50 }} />
                <i style={{ height: 64 }} />
              </div>
            </div>
          </div>
        )}
        {!loading && filtered.length === 0 && demos.length > 0 && (
          <p className="empty-search">
            No demos match this view. Try another search or filter.
          </p>
        )}
      </section>
      {modal && <NewDemo onClose={() => setModal(false)} notify={notify} />}
    </div>
  );
}
function NewDemo({ onClose, notify }: any) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: any) {
    e.preventDefault();
    setBusy(true);
    try {
      const values = Object.fromEntries(new FormData(e.target));
      const d = await api("/demos", "POST", values);
      go("/editor/" + d.id);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <Modal title="New demo" onClose={onClose}>
      <p className="muted">
        Give your demo a name and optional description.
      </p>
      <form onSubmit={submit} className="stack-form">
        <label>
          Demo name
          <input
            autoFocus
            name="title"
            placeholder="e.g. A first look at your workspace"
            required
            maxLength={100}
          />
        </label>
        <label>
          A short description
          <textarea
            name="description"
            maxLength={300}
            rows={2}
            placeholder="What will people discover?"
          />
        </label>
        <label>
          Demo type
          <select name="category">
            <option>Product tour</option>
            <option>Onboarding</option>
            <option>Feature launch</option>
          </select>
        </label>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <Button kind="outline" onClick={onClose}>
            Not now
          </Button>
          <Button kind="primary" type="submit" disabled={busy}>
            {busy ? <Loader2 className="spin" size={17} /> : <Plus size={17} />}
            Create demo
          </Button>
        </div>
      </form>
    </Modal>
  );
}
async function readImage(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw new Error("Choose a PNG, JPG, or WebP screenshot.");
  if (file.size > 3_000_000)
    throw new Error("Please use a screenshot smaller than 3 MB.");
  const url = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read image."));
    r.readAsDataURL(file);
  });
  await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = resolve;
    img.onerror = () => reject(new Error("This image could not be opened."));
    img.src = url;
  });
  return url;
}
function newStep(image: string, title = "A new moment"): Step {
  return {
    id: crypto.randomUUID(),
    title,
    body: "Show your viewers what to do next.",
    cta: "Continue",
    image,
    x: 50,
    y: 42,
    size: 10,
    targetId: "",
  };
}
function Editor({ id, notify }: any) {
  const [demo, setDemo] = useState<Demo | null>(null),
    [index, setIndex] = useState(0),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [share, setShare] = useState(false),
    [settings, setSettings] = useState(false),
    [tab, setTab] = useState("Content");
  const file = useRef<HTMLInputElement>(null),
    importFile = useRef<HTMLInputElement>(null),
    replaceFile = useRef<HTMLInputElement>(null);
  const dirtyRef = useRef(false);
  useEffect(() => {
    api("/demos/" + id)
      .then((d) => {
        setDemo(d);
        const step = new URLSearchParams(location.search).get("step");
        if (step) {
          const i = d.steps.findIndex((s) => s.id === step);
          if (i >= 0) setIndex(i);
        }
      })
      .catch((e) => setError(e.message));
  }, [id]);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };
    addEventListener("beforeunload", handler);
    return () => removeEventListener("beforeunload", handler);
  }, []);
  const update = (patch: any) => {
    setDemo((d) => ({ ...d, ...patch }));
    setDirty(true);
  };
  const change = (patch: any) =>
    update({
      steps: demo.steps.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    });
  async function save() {
    if (!demo) return false;
    setBusy(true);
    try {
      const r = await api("/demos/" + id, "PUT", demo);
      setDemo((d) => ({ ...d, updatedAt: r.updatedAt }));
      setDirty(false);
      return true;
    } catch (e) {
      notify(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function publish() {
    if (!(await save())) return;
    setBusy(true);
    try {
      const r = await api(`/demos/${id}/publish`, "POST");
      setDemo((d) => ({ ...d, published: true, version: r.version }));
      setShare(true);
      notify("Your demo is live. Let the exploring begin.");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function images(files: FileList | null, replace = false) {
    if (!files?.length) return;
    setBusy(true);
    try {
      if (!replace && demo.steps.length + files.length > 30)
        throw new Error("A demo can have at most 30 steps.");
      const added = [];
      for (const f of Array.from(files))
        added.push(newStep(await readImage(f), f.name.replace(/\.[^.]+$/, "")));
      if (replace) change({ image: added[0].image });
      else {
        update({ steps: [...demo.steps, ...added] });
        setIndex(demo.steps.length);
      }
      notify(
        replace
          ? "Screenshot replaced."
          : "Screenshots added. Make them your own.",
      );
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function importCapture(f: File) {
    setBusy(true);
    try {
      if (f.size > 25_000_000) throw new Error("Capture file is too large.");
      const data = JSON.parse(await f.text());
      if (
        data.format !== "startitup-capture-v1" ||
        !Array.isArray(data.steps) ||
        !data.steps.length
      )
        throw new Error("Choose a StartitUP capture JSON file.");
      const steps = data.steps.map((s: any) => ({
        ...newStep(s.image, s.title || "Captured screen"),
        x: Math.max(2, Math.min(98, Number(s.x) || 50)),
        y: Math.max(2, Math.min(98, Number(s.y) || 42)),
      }));
      if (demo.steps.length + steps.length > 30)
        throw new Error("A demo can have at most 30 steps.");
      const next = { ...demo, steps: [...demo.steps, ...steps] };
      await api("/demos/" + id, "PUT", next).then((r) => {
        setDemo({ ...next, updatedAt: r.updatedAt });
        setDirty(false);
        setIndex(demo.steps.length);
      });
      notify("Capture imported and saved.");
    } catch (e) {
      notify(e.message || "Could not import this capture.");
    } finally {
      setBusy(false);
    }
  }
  function removeStep() {
    if (!confirm("Remove this step from the draft?")) return;
    const current = demo.steps[index];
    update({
      steps: demo.steps
        .filter((s) => s.id !== current.id)
        .map((s) => (s.targetId === current.id ? { ...s, targetId: "" } : s)),
    });
    setIndex(Math.max(0, index - 1));
  }
  function move(delta: number) {
    const target = index + delta;
    if (target < 0 || target >= demo.steps.length) return;
    const next = [...demo.steps];
    [next[index], next[target]] = [next[target], next[index]];
    update({ steps: next });
    setIndex(target);
  }
  if (error)
    return (
      <div className="error-page">
        <h1>We couldn’t open this demo.</h1>
        <p>{error}</p>
        <Button onClick={() => go("/")}>Back to workspace</Button>
      </div>
    );
  if (!demo) return <Spinner />;
  const step = demo.steps[index];
  return (
    <div className="editor">
      <header className="editor-header">
        <button
          className="icon-button back-button"
          aria-label="Back to demos"
          onClick={() => {
            if (
              !dirty ||
              confirm("Leave the editor? Unsaved changes will be lost.")
            )
              go("/");
          }}
        >
          <ArrowLeft size={20} />
        </button>
        <Logo small />
        <span className="header-divider" />
        <div className="editor-title">
          <button onClick={() => setSettings(true)}>
            {demo.title}
            <ChevronDown size={14} />
          </button>
          <span>
            {dirty ? (
              <>
                <span className="unsaved-dot" />
                Unsaved changes
              </>
            ) : (
              <>
                <Check size={12} />
                All changes saved
              </>
            )}
          </span>
        </div>
        <div className="editor-actions">
          <Button kind="quiet" disabled={busy || !dirty} onClick={save}>
            {busy ? (
              <Loader2 size={16} className="spin" />
            ) : (
              <Check size={16} />
            )}
            Save
          </Button>
          <Button
            kind="outline"
            disabled={busy || !demo.steps.length}
            onClick={async () => {
              if (dirty && !(await save())) return;
              go("/preview/" + id);
            }}
          >
            <Play size={15} />
            Preview
          </Button>
          <Button
            kind="primary"
            disabled={busy || !demo.steps.length}
            onClick={publish}
          >
            <Globe size={16} />
            {demo.published ? "Publish changes" : "Publish demo"}
          </Button>
        </div>
      </header>
      <div className="editor-layout" inert={busy}>
        <aside className="steps-panel">
          <div className="panel-heading">
            <h2>
              Steps <span>{demo.steps.length}</span>
            </h2>
            <button
              className="icon-button"
              aria-label="Add screenshots"
              onClick={() => file.current?.click()}
            >
              <Plus size={18} />
            </button>
          </div>
          <div className="step-list">
            {demo.steps.map((s, i) => (
              <button
                key={s.id}
                className={"step-item " + (i === index ? "selected" : "")}
                onClick={() => setIndex(i)}
              >
                <span className="step-number">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <img src={assetUrl(s.image)} alt="" />
                  <span>{s.title}</span>
                </div>
                {s.targetId && <GitBranch size={13} />}
              </button>
            ))}
          </div>
          <div className="step-panel-bottom">
            <Button kind="outline full" onClick={() => file.current?.click()}>
              <ImagePlus size={16} />
              Add screenshots
            </Button>
            <Button
              kind="quiet full"
              onClick={() => importFile.current?.click()}
            >
              <Upload size={15} />
              Import capture
            </Button>
            <a
              href={withBase("/downloads/startitup-extension.zip")}
              download
              className="extension-link"
            >
              <Monitor size={14} />
              Get the capture extension <ArrowUpRight size={13} />
            </a>
          </div>
        </aside>
        <main className="editor-canvas-area">
          <div className="canvas-toolbar">
            <span>
              <Monitor size={15} />
              Desktop canvas
            </span>
            <span>
              {step
                ? "Step " + (index + 1) + " of " + demo.steps.length
                : "Ready for your first screen"}
            </span>
            <span className="canvas-badge">
              Click to place hotspot <MousePointer2 size={13} />
            </span>
          </div>
          {step ? (
            <>
              <div className="editor-canvas">
                <div className="canvas-browser">
                  <span />
                  <span />
                  <span />
                  <span className="canvas-url">Your product, in focus</span>
                </div>
                <div
                  className="image-stage"
                  onClick={(e) => {
                    const b = e.currentTarget.getBoundingClientRect();
                    change({
                      x: Math.max(
                        2,
                        Math.min(98, ((e.clientX - b.left) / b.width) * 100),
                      ),
                      y: Math.max(
                        2,
                        Math.min(98, ((e.clientY - b.top) / b.height) * 100),
                      ),
                    });
                  }}
                >
                  <img
                    src={assetUrl(step.image)}
                    alt={"Screenshot for " + step.title}
                    draggable={false}
                  />
                  <span
                    className="hotspot editing"
                    style={{
                      left: step.x + "%",
                      top: step.y + "%",
                      width: step.size + "%",
                      aspectRatio: "1",
                    }}
                  >
                    <span>
                      <MousePointer2 size={16} />
                    </span>
                  </span>
                </div>
              </div>
              <div className="canvas-caption">
                <span>
                  <MousePointer2 size={14} />
                  Click anywhere on the screenshot to move the hotspot.
                </span>
                <button onClick={() => replaceFile.current?.click()}>
                  <ImagePlus size={14} />
                  Replace screenshot
                </button>
              </div>
              <div className="tooltip-preview">
                <span className="tooltip-step-label">
                  STEP {String(index + 1).padStart(2, "0")}
                </span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <div>
                  <span>
                    {demo.steps.map((s, i) => (
                      <i key={s.id} className={i === index ? "active" : ""} />
                    ))}
                  </span>
                  <button tabIndex={-1}>
                    {step.cta}
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
              <p className="preview-note">
                Instruction preview · Edit the text in the panel on the right
              </p>
            </>
          ) : (
            <div className="empty-canvas">
              <div className="empty-canvas-icon">
                <ImagePlus size={32} strokeWidth={1.25} />
              </div>
              <h2>No steps yet</h2>
              <p>
                Upload screenshots or start with sample screens.
              </p>
              <Button kind="primary" onClick={() => file.current?.click()}>
                <Plus size={17} />
                Add your first screenshot
              </Button>
              <span className="muted small-text">
                PNG, JPG, or WebP · Up to 3 MB per image · 30 steps max
              </span>
              <div className="empty-canvas-divider">or</div>
              <Button
                kind="outline"
                onClick={() => {
                  update({
                    steps: [
                      newStep(
                        "/samples/projects.svg",
                        "Welcome to your workspace",
                      ),
                      newStep("/samples/board.svg", "Make progress together"),
                      newStep(
                        "/samples/insights.svg",
                        "See the bigger picture",
                      ),
                    ],
                  });
                  notify(
                    "Sample screens added. Replace them with your own when ready.",
                  );
                }}
              >
                <Layers size={16} />
                Start with sample screens
              </Button>
            </div>
          )}
        </main>
        <aside className="properties-panel">
          <div className="panel-heading">
            <h2>Step settings</h2>
            <Settings2 size={17} />
          </div>
          <div className="property-tabs">
            {["Content", "Interaction"].map((t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {step ? (
            <>
              {tab === "Content" ? (
                <div className="property-fields">
                  <label>
                    Step title
                    <input
                      name="stepTitle"
                      value={step.title}
                      maxLength={100}
                      onChange={(e) => change({ title: e.target.value })}
                    />
                  </label>
                  <label>
                    The explanation
                    <textarea
                      name="stepBody"
                      rows={5}
                      maxLength={600}
                      value={step.body}
                      onChange={(e) => change({ body: e.target.value })}
                    />
                    <small>Keep it short and focused on the next action.</small>
                  </label>
                  <label>
                    Button label
                    <input
                      name="stepCta"
                      maxLength={50}
                      value={step.cta}
                      onChange={(e) => change({ cta: e.target.value })}
                    />
                  </label>
                </div>
              ) : (
                <div className="property-fields">
                  <label>
                    Hotspot size{" "}
                    <span className="range-value">{step.size}%</span>
                    <input
                      name="hotspotSize"
                      aria-label="Hotspot size"
                      type="range"
                      min={4}
                      max={35}
                      value={step.size}
                      onChange={(e) =>
                        change({
                          size: Math.max(
                            4,
                            Math.min(35, Number(e.target.value) || 10),
                          ),
                        })
                      }
                    />
                  </label>
                  <div className="position-fields">
                    <label>
                      Position X (%)
                      <input
                        name="hotspotX"
                        type="number"
                        min={2}
                        max={98}
                        value={Math.round(step.x)}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && e.target.value !== "")
                            change({ x: Math.max(2, Math.min(98, v)) });
                        }}
                      />
                    </label>
                    <label>
                      Position Y (%)
                      <input
                        name="hotspotY"
                        type="number"
                        min={2}
                        max={98}
                        value={Math.round(step.y)}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && e.target.value !== "")
                            change({ y: Math.max(2, Math.min(98, v)) });
                        }}
                      />
                    </label>
                  </div>
                  <label>
                    <span className="label-with-icon">
                      <GitBranch size={15} />
                      After this step
                    </span>
                    <select
                      name="targetStep"
                      value={step.targetId}
                      onChange={(e) => change({ targetId: e.target.value })}
                    >
                      <option value="">
                        {index === demo.steps.length - 1
                          ? "Finish the demo"
                          : "Continue to next step"}
                      </option>
                      {demo.steps
                        .filter((s) => s.id !== step.id)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                    </select>
                    <small>
                      Skip ahead to build a different path. Loops are prevented
                      when saving.
                    </small>
                  </label>
                </div>
              )}
              <div className="step-controls">
                <span>Step order</span>
                <div>
                  <Button
                    kind="outline small-button"
                    disabled={!index}
                    onClick={() => move(-1)}
                  >
                    Move up
                  </Button>
                  <Button
                    kind="outline small-button"
                    disabled={index === demo.steps.length - 1}
                    onClick={() => move(1)}
                  >
                    Move down
                  </Button>
                </div>
                <button className="delete-step" onClick={removeStep}>
                  <Trash2 size={14} />
                  Remove step
                </button>
              </div>
            </>
          ) : (
            <div className="property-empty">
              <MousePointer2 size={23} />
              <p>
                Your step settings will
                <br />
                appear here.
              </p>
            </div>
          )}
        </aside>
      </div>
      <input
        hidden
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        ref={file}
        onChange={(e) => {
          images(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp"
        ref={replaceFile}
        onChange={(e) => {
          images(e.target.files, true);
          e.target.value = "";
        }}
      />
      <input
        hidden
        type="file"
        accept="application/json,.json"
        ref={importFile}
        onChange={(e) => {
          if (e.target.files?.[0]) importCapture(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {share && (
        <Modal
          title="Demo published"
          onClose={() => setShare(false)}
        >
          <div className="success-emblem">
            <Globe size={28} />
          </div>
          <p className="muted centered">
            Anyone with this link can view your published demo. Draft edits
            stay private until you publish again.
          </p>
          <label className="share-link">
            Demo link
            <div>
              <input
                name="shareLink"
                readOnly
                value={location.origin + withBase("/d/" + demo.slug)}
                aria-label="Published demo link"
              />
              <Button
                kind="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      location.origin + withBase("/d/" + demo.slug),
                    );
                    notify("Link copied.");
                  } catch {
                    notify("Select and copy the link from the field.");
                  }
                }}
              >
                <Copy size={16} />
                Copy
              </Button>
            </div>
          </label>
          <div className="modal-actions">
            <Button
              kind="outline"
              onClick={async () => {
                const code = `<iframe src="${location.origin}${withBase("/d/" + demo.slug)}" title="${demo.title.replace(/["<>]/g, "")}" width="100%" height="800" style="border:0;border-radius:12px" allowfullscreen loading="lazy"></iframe>`;
                try {
                  await navigator.clipboard.writeText(code);
                  notify(
                    "Embed code copied. Paste it into your website’s HTML.",
                  );
                } catch {
                  notify(
                    "Clipboard access is unavailable. Copy the demo link instead.",
                  );
                }
              }}
            >
              <Copy size={15} />
              Copy embed
            </Button>
            <Button kind="outline" onClick={() => go("/d/" + demo.slug)}>
              Open live demo <ExternalLink size={15} />
            </Button>
            <Button
              kind="quiet"
              onClick={async () => {
                try {
                  await api("/demos/" + id + "/unpublish", "POST");
                  setDemo((d) => ({ ...d, published: false }));
                  setShare(false);
                  notify(
                    "Demo unpublished. The shared link is now unavailable.",
                  );
                } catch (e) {
                  notify(e.message);
                }
              }}
            >
              Unpublish
            </Button>
          </div>
        </Modal>
      )}
      {settings && (
        <Modal
          title="Demo settings"
          onClose={() => setSettings(false)}
        >
          <div className="stack-form">
            <label>
              Demo name
              <input
                name="demoTitle"
                value={demo.title}
                maxLength={100}
                onChange={(e) => update({ title: e.target.value })}
              />
            </label>
            <label>
              Description
              <textarea
                name="demoDescription"
                value={demo.description}
                maxLength={300}
                onChange={(e) => update({ description: e.target.value })}
              />
            </label>
            <Button kind="primary" onClick={() => setSettings(false)}>
              Done <Check size={16} />
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function Player({ slug, previewId, notify }: any) {
  const [demo, setDemo] = useState<any>(null),
    [error, setError] = useState(""),
    [index, setIndex] = useState(0),
    [historySteps, setHistorySteps] = useState<number[]>([]),
    [started, setStarted] = useState(false),
    [completed, setCompleted] = useState(false),
    [visit, setVisit] = useState(""),
    [busy, setBusy] = useState(false);
  const startTime = useRef(0),
    lastMiss = useRef(0),
    lock = useRef(false);
  useEffect(() => {
    setDemo(null);
    setIndex(0);
    setStarted(false);
    setCompleted(false);
    api(previewId ? "/demos/" + previewId : "/public/" + slug)
      .then(setDemo)
      .catch((e) => setError(e.message));
  }, [slug, previewId]);
  async function start() {
    setBusy(true);
    try {
      if (!previewId) {
        const r = await api("/public/" + slug + "/visits", "POST", {
          version: demo.version,
        });
        setVisit(r.visitId);
      }
      setIndex(0);
      setHistorySteps([]);
      setStarted(true);
      setCompleted(false);
      startTime.current = Date.now();
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function advance(back = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const step = demo.steps[index];
      let next: number;
      if (previewId) {
        next = back
          ? historySteps[historySteps.length - 1]
          : step.targetId
            ? demo.steps.findIndex((s) => s.id === step.targetId)
            : index + 1;
        if (!back && (next >= demo.steps.length || next < 0)) {
          if (next < 0 && step.targetId) {
            next = index + 1;
            if (next >= demo.steps.length) {
              setCompleted(true);
              return;
            }
          } else {
            setCompleted(true);
            return;
          }
        }
      } else {
        const r = await api("/visits/" + visit + "/events", "POST", {
          action: back ? "back" : "advance",
          duration: Date.now() - startTime.current,
        });
        if (r.completed) {
          setCompleted(true);
          return;
        }
        next = demo.steps.findIndex((s) => s.id === r.stepId);
        if (next < 0)
          throw new Error(
            "The published demo changed. Please restart the tour.",
          );
      }
      setHistorySteps((h) => (back ? h.slice(0, -1) : [...h, index]));
      setIndex(next);
      startTime.current = Date.now();
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  if (error)
    return (
      <div className="error-page">
        <Logo />
        <h1>This story isn’t available.</h1>
        <p>{error}</p>
        <Button kind="outline" onClick={() => go("/")}>
          Go to StartitUP
        </Button>
      </div>
    );
  if (!demo) return <Spinner />;
  const step = demo.steps[index];
  return (
    <div className="player">
      <header className="player-header">
        <Logo small />
        <span className="player-demo-name">{demo.title}</span>
        {previewId ? (
          <Button
            kind="outline small-button"
            onClick={() => go("/editor/" + previewId)}
          >
            <ArrowLeft size={15} />
            Back to editor
          </Button>
        ) : (
          <span className="player-top-label">
            <MousePointer2 size={14} />
            Explore at your pace
          </span>
        )}
      </header>
      {previewId && (
        <div className="preview-banner">
          <Eye size={14} />
          Draft preview · Visits here do not affect your analytics
        </div>
      )}
      {!started ? (
        <main className="player-cover">
          <div className="cover-image">
            <img
              src={assetUrl(demo.steps[0]?.image || "/samples/projects.svg")}
              alt="Product demo preview"
            />
            <div className="cover-play">
              <Play size={28} fill="currentColor" />
            </div>
          </div>
          <h1>{demo.title}</h1>
          <p>
            {demo.description ||
              "Interactive product walkthrough."}
          </p>
          <Button
            kind="primary"
            disabled={busy || !demo.steps.length}
            onClick={start}
          >
            {busy ? <Loader2 className="spin" size={17} /> : <Play size={16} />}
            Explore the demo <ArrowRight size={17} />
          </Button>
          <span className="cover-meta">
            {demo.steps.length} interactive steps <span>·</span> No signup
            needed
          </span>
          <small className="privacy-note">
            Starting records anonymous step visits, time spent, and missed
            clicks. No email or screen recording is collected.
          </small>
        </main>
      ) : completed ? (
        <main className="player-completed">
          <div className="completion-art">
            <Check size={42} strokeWidth={1.75} />
          </div>
          <h1>Demo complete</h1>
          <p>You’ve reached the end of “{demo.title}”.</p>
          <Button kind="primary" disabled={busy} onClick={start}>
            Replay demo <ArrowRight size={17} />
          </Button>
        </main>
      ) : (
        <main className="player-main">
          <div className="player-progress-heading">
            <div>
              <h2>{step.title}</h2>
            </div>
            <span className="player-step-counter">
              {String(index + 1).padStart(2, "0")}{" "}
              <span>/ {String(demo.steps.length).padStart(2, "0")}</span>
            </span>
          </div>
          <div className="player-stage">
            <div className="canvas-browser">
              <span />
              <span />
              <span />
              <span className="canvas-url">A closer look at your product</span>
            </div>
            <div
              className="image-stage"
              onClick={() => {
                if (!previewId && Date.now() - lastMiss.current > 500) {
                  lastMiss.current = Date.now();
                  api("/visits/" + visit + "/events", "POST", {
                    action: "miss",
                  }).catch(() => {});
                }
              }}
            >
              <img src={assetUrl(step.image)} alt={"Product screen: " + step.title} />
              <button
                className="hotspot"
                aria-label={"Continue: " + step.cta}
                disabled={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  advance();
                }}
                style={{
                  left: step.x + "%",
                  top: step.y + "%",
                  width: step.size + "%",
                  aspectRatio: "1",
                }}
              >
                <span>
                  <MousePointer2 size={20} />
                </span>
              </button>
            </div>
          </div>
          <div className="player-instruction">
            <div>
              <span className="instruction-number">
                {String(index + 1).padStart(2, "0")}
              </span>
              <section>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </section>
            </div>
            <div className="player-navigation">
              <Button
                kind="quiet"
                onClick={() => advance(true)}
                disabled={!historySteps.length || busy}
              >
                <ArrowLeft size={16} />
                Back
              </Button>
              <Button kind="primary" onClick={() => advance()} disabled={busy}>
                {busy ? <Loader2 className="spin" size={16} /> : null}
                {step.cta}
                <ArrowRight size={17} />
              </Button>
            </div>
          </div>
          <div className="progress-track">
            {demo.steps.map((s, i) => (
              <span
                key={s.id}
                className={
                  i === index
                    ? "active"
                    : historySteps.includes(i)
                      ? "visited"
                      : ""
                }
              />
            ))}
          </div>
        </main>
      )}
      <footer className="player-footer">
        <span>Good products deserve a great introduction.</span>
        <span>
          Made with <b>startitUP.</b>
        </span>
      </footer>
    </div>
  );
}
function Analytics({ studio, notify }: any) {
  const [demos, setDemos] = useState<Demo[]>([]),
    [selected, setSelected] = useState(""),
    [data, setData] = useState<any>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    api("/demos")
      .then((d) => {
        setDemos(d.demos);
        setSelected(d.demos[0]?.id || "");
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);
  const refresh = () => {
    if (!selected) return;
    setError("");
    setLoading(true);
    api("/demos/" + selected + "/analytics")
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    setData(null);
    refresh();
  }, [selected]);
  const insights =
    data?.steps.flatMap((s) => s.reasons.map((r) => ({ ...r, step: s }))) || [];
  return (
    <div className="page analytics-page">
      <div className="page-heading">
        <div>
          <h1>{studio ? "Improvement studio" : "Analytics"}</h1>
          <p>
            {studio
              ? "Steps with high drop-off, long pauses, or missed clicks."
              : "Step-by-step engagement for your published demo."}
          </p>
        </div>
        <Button
          kind="outline"
          onClick={refresh}
          disabled={loading || !selected}
        >
          Refresh <BarChart3 size={16} />
        </Button>
      </div>
      <div className="analytics-selector">
        <label>
          Choose a demo
          <select
            name="selectedDemo"
            aria-label="Choose a demo"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {!demos.length && <option>No demos yet</option>}
            {demos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </label>
        {data?.published && (
          <span className="version-label">
            <span />
            Published version {data.version} · Real traffic only
          </span>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <Spinner />
      ) : !demos.length ? (
        <div className="analytics-empty">
          <Layers size={30} />
          <h2>No demos yet</h2>
          <p>Create and publish a demo to see engagement metrics.</p>
          <Button kind="primary" onClick={() => go("/")}>
            Go to my demos <ArrowRight size={16} />
          </Button>
        </div>
      ) : !data?.published ? (
        <div className="analytics-empty">
          <Globe size={30} />
          <h2>Not published yet</h2>
          <p>Publish this demo and share its link to collect engagement.</p>
          <Button kind="primary" onClick={() => go("/editor/" + selected)}>
            Open editor <ArrowUpRight size={16} />
          </Button>
        </div>
      ) : (
        <>
          <div className="stats-grid">
            {[
              {
                label: "Viewer sessions",
                value: data.views,
                icon: Eye,
                badgeIcon: Eye,
                delta: "Sessions",
                tone: "",
              },
              {
                label: "Completion rate",
                value: data.views ? data.completionRate + "%" : "—",
                icon: CheckCircle2,
                badgeIcon: Check,
                delta: `${data.completed} reached the finish`,
                tone: "sage",
              },
              {
                label: "Active sessions",
                value: data.pending,
                icon: Clock3,
                badgeIcon: Clock3,
                delta: "Last 30m",
                tone: "",
              },
              {
                label: "Improvement signals",
                value: data.insightCount,
                icon: Activity,
                badgeIcon: Activity,
                delta: "Rules",
                tone: "",
              },
            ].map((s) => (
              <div className="stat-card" key={s.label}>
                <span className={"stat-icon-badge " + s.tone}>
                  <s.badgeIcon size={18} />
                </span>
                <div className="stat-main">
                  <strong>{s.value}</strong>
                  <span>{s.label}</span>
                </div>
                <div className="stat-side">
                  <s.icon size={15} />
                  <span className="stat-delta">{s.delta}</span>
                </div>
              </div>
            ))}
          </div>
          {studio ? (
            <>
              <div className="studio-explainer">
                <span className="studio-icon">
                  <Activity size={20} />
                </span>
                <div>
                  <h3>Rule-based thresholds</h3>
                  <p>
                    Flags steps with ≥30% drop-off, ≥20s average time, or ≥1
                    missed click per viewer (minimum 3 viewers).
                  </p>
                </div>
              </div>
              {insights.length ? (
                <div className="insights-grid">
                  {insights.map((r, i) => (
                    <article className="insight-card" key={i}>
                      <div>
                        <span className={"insight-type " + r.kind}>
                          {r.kind === "dropoff"
                            ? "DROP-OFF"
                            : r.kind === "dwell"
                              ? "LONG PAUSE"
                              : "MISSED CLICKS"}
                        </span>
                        <span className="muted small-text">
                          Step {r.step.index}
                        </span>
                      </div>
                      <h3>{r.title}</h3>
                      <p>{r.description}</p>
                      <div className="insight-step">{r.step.title}</div>
                      <Button
                        kind="outline"
                        onClick={() =>
                          go(`/editor/${selected}?step=${r.step.id}`)
                        }
                      >
                        {r.action}
                        <ArrowUpRight size={15} />
                      </Button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="analytics-empty">
                  <Activity size={30} />
                  <h2>
                    {data.views
                      ? "No friction signals yet."
                      : "No views yet."}
                  </h2>
                  <p>
                    {data.views
                      ? "Suggestions appear when a step has enough engagement to show a pattern."
                      : "Share your published link to start collecting step data."}
                  </p>
                  <Button
                    kind="outline"
                    onClick={() => go("/editor/" + selected)}
                  >
                    Open your demo <ArrowUpRight size={15} />
                  </Button>
                </div>
              )}
            </>
          ) : (
            <section className="analytics-table-panel">
              <div className="section-heading">
                <div>
                  <h2>Step breakdown</h2>
                  <p>Viewers, average time, drop-off, and missed clicks per step.</p>
                </div>
                <Button kind="quiet" onClick={() => go("/insights")}>
                  <Activity size={16} />
                  Find improvements
                  <ArrowUpRight size={15} />
                </Button>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Demo step</th>
                      <th>Viewers</th>
                      <th>Average time</th>
                      <th>Drop-off</th>
                      <th>Missed clicks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.steps.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <span className="table-step">
                            {String(s.index).padStart(2, "0")}
                          </span>
                          {s.title}
                        </td>
                        <td>{s.viewers}</td>
                        <td>{s.dwell ? s.dwell + "s" : "—"}</td>
                        <td>
                          <span className="dropoff-bar">
                            <i style={{ width: s.dropoff + "%" }} />
                          </span>
                          {s.dropoff}%
                        </td>
                        <td>{s.misses}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!data.views && (
                <div className="table-empty-note">
                  <Eye size={18} />
                  No views yet. Share your published demo to bring these numbers
                  to life.
                </div>
              )}
            </section>
          )}
          <p className="analytics-footnote">
            <HelpCircle size={14} />
            Drop-off counts unfinished sessions after 30 minutes of inactivity.
            Replays create new sessions. Backtracking contributes to average
            time. Republishing starts a new version; dashboard totals include
            all versions.
          </p>
        </>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

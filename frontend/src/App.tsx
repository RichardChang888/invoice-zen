import IdleSession, { endIdleSession, startIdleSession } from "./IdleSession";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowUp,
  Archive,
  Banknote,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Download,
  FilePlus2,
  Files,
  LayoutDashboard,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserCheck,
  UserRound,
  UserX,
  Users,
  X,
} from "lucide-react";
import AuthPage from "./pages/AuthPage";
import { EmptyState, MetricCard, ModalActions, ModalHeader, NavigationItem, PageIntro, SettingsCard, SettingsIntro, StatusBadge } from "./components/ui";
import Cropper, { type Area } from "react-easy-crop";
import {
  api,
  ApiError,
  authStore,
  type Client,
  type Company,
  type AuditEvent,
  type Invoice,
  type InvoiceTemplateKey,
  type Payment,
  type Summary,
  type TeamUser,
  type User,
} from "./lib/api";
const money = (v: number, c = "ZAR") =>
    new Intl.NumberFormat("en-ZA", { style: "currency", currency: c }).format(
      v || 0,
    ),
  dateTime = (value: string, timezone = "Africa/Johannesburg") =>
    new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(new Date(value)),
  shortDate = (value: string, timezone = "Africa/Johannesburg") =>
    new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeZone: timezone }).format(new Date(value)),
  calendarDate = (timezone = "Africa/Johannesburg", offsetDays = 0) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: timezone }).formatToParts(d);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
  },
  localDateTime = (timezone = "Africa/Johannesburg", value = new Date()) => {
    const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: timezone }).formatToParts(value);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
  };
type View = "home" | "invoices" | "clients" | "settings" | "profile";
const viewPaths: Record<View, string> = {
  home: "/",
  invoices: "/invoices",
  clients: "/clients",
  settings: "/business-settings",
  profile: "/profile-settings",
};
const viewLabels: Record<View, string> = {
  home: "Overview",
  invoices: "Invoices",
  clients: "Clients",
  settings: "Business settings",
  profile: "Profile settings",
};

async function downloadInvoicePdf(element: HTMLElement, filename: string, draft: boolean) {
  await document.fonts.ready;
  await Promise.all(
    Array.from(element.querySelectorAll("img")).map((image) =>
      image.complete ? image.decode().catch(() => undefined) : new Promise<void>((resolve) => {
        image.addEventListener("load", () => resolve(), { once: true });
        image.addEventListener("error", () => resolve(), { once: true });
      }),
    ),
  );
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);
  element.classList.add("pdf-exporting");
  const logoRestorations = Array.from(element.querySelectorAll<HTMLImageElement>(".invoice-logo.has-image img")).map((image) => {
    const container = image.parentElement as HTMLElement;
    const imageStyle = image.style.cssText;
    const containerStyle = container.style.cssText;
    const bounds = container.getBoundingClientRect();
    const naturalWidth = image.naturalWidth || bounds.width;
    const naturalHeight = image.naturalHeight || bounds.height;
    const round = container.classList.contains("round");
    const scale = round
      ? Math.max(bounds.width / naturalWidth, bounds.height / naturalHeight)
      : Math.min(bounds.width / naturalWidth, bounds.height / naturalHeight);
    container.style.display = "flex";
    container.style.alignItems = "center";
    container.style.justifyContent = round ? "center" : "flex-start";
    container.style.overflow = "hidden";
    image.style.width = `${naturalWidth * scale}px`;
    image.style.height = `${naturalHeight * scale}px`;
    image.style.maxWidth = "none";
    image.style.maxHeight = "none";
    image.style.flex = "0 0 auto";
    image.style.objectFit = "fill";
    return () => {
      image.style.cssText = imageStyle;
      container.style.cssText = containerStyle;
    };
  });
  try {
    const source = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
    });
    const pageWidth = 210;
    const pageHeight = 297;
    const pixelsPerPage = Math.floor(source.width * (pageHeight / pageWidth));
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
    let offset = 0;
    let page = 0;
    while (offset < source.height) {
      const sliceHeight = Math.min(pixelsPerPage, source.height - offset);
      const slice = document.createElement("canvas");
      slice.width = source.width;
      slice.height = sliceHeight;
      slice.getContext("2d")?.drawImage(source, 0, offset, source.width, sliceHeight, 0, 0, source.width, sliceHeight);
      if (page > 0) pdf.addPage("a4", "portrait");
      pdf.addImage(slice.toDataURL("image/png"), "PNG", 0, 0, pageWidth, sliceHeight * pageWidth / source.width, undefined, "FAST");
      if (draft) {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(52);
        pdf.setTextColor(210, 219, 214);
        pdf.text("DRAFT", pageWidth / 2, pageHeight / 2, { align: "center", angle: 35 });
      }
      offset += sliceHeight;
      page++;
    }
    pdf.save(filename);
  } finally {
    logoRestorations.forEach((restore) => restore());
    element.classList.remove("pdf-exporting");
  }
}
const viewFromPath = (): View =>
  window.location.pathname === "/settings"
    ? "settings"
    : (Object.entries(viewPaths).find(([, path]) => path === window.location.pathname)?.[0] as View) || "home";
export default function App() {
  const [user, setUser] = useState<User | null>(null),
    [checking, setChecking] = useState(true),
    [passwordChangeRequired, setPasswordChangeRequired] = useState(authStore.passwordChangeRequired());
  useEffect(() => {
    api
      .me()
      .then(session => { setUser(session.user); setPasswordChangeRequired(session.passwordChangeRequired); authStore.setPasswordChangeRequired(session.passwordChangeRequired); })
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
    const reset = () => { setUser(null); setPasswordChangeRequired(false); };
    window.addEventListener("invoicezen:unauthorized", reset);
    return () => window.removeEventListener("invoicezen:unauthorized", reset);
  }, []);
  const resetSession = useCallback(() => {
    authStore.clear();
    window.history.replaceState({}, "", "/");
    setPasswordChangeRequired(false);
    setUser(null);
  }, []);
  const signingOut = useRef(false);
  const logout = useCallback(async () => {
    if (!user || signingOut.current) return;
    signingOut.current = true;
    try {
      await api.logout();
    } catch {
      // Return to sign-in even if the server session has already expired.
    } finally {
      localStorage.removeItem(`invoicezen_workspace_locked_${user.id}`);
      endIdleSession();
      resetSession();
      signingOut.current = false;
    }
  }, [user, resetSession]);

  if (checking)
    return <div className="loading full-screen">Opening your workspace…</div>;
  if (!user) return <AuthPage onAuthenticated={(nextUser, required) => {
    startIdleSession();
    window.history.replaceState({}, "", "/");
    setUser(nextUser);
    setPasswordChangeRequired(required);
  }} />;
  if (passwordChangeRequired) return <>
    <RequiredPasswordChange user={user} complete={() => { endIdleSession(); resetSession(); }} />
    <IdleSession onSignOut={logout} onOtherTabSignOut={resetSession} />
  </>;
  return (
    <>
      <Workspace user={user} userChanged={setUser} logout={logout} />
      <IdleSession onSignOut={logout} onOtherTabSignOut={resetSession} />
    </>
  );
}
function RequiredPasswordChange({ user, complete }: { user: User; complete: () => void }) {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [updated, setUpdated] = useState(false);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (form.newPassword !== form.confirmPassword) { setError("New passwords do not match"); return; }
    try { setBusy(true); setError(""); await api.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword }); authStore.clear(); setUpdated(true); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update password"); }
    finally { setBusy(false); }
  };
  return <div className="auth-page">
    <section className="auth-story"><div className="auth-brand"><span>iz</span>invoicezen</div><div><span className="auth-kicker">SECURE FIRST SIGN-IN</span><h1>Make this account<br/>your own.</h1><p>Your InvoiceZen workspace is ready. Replace the temporary password before continuing.</p><ul><li><Check/>A private workspace has been created</li><li><Check/>Your identity remains managed by UserHub</li><li><Check/>Existing sessions are closed after the change</li></ul></div><blockquote>“One secure identity. Your own private workspace.”</blockquote></section>
    <section className="auth-form-wrap"><div className="auth-form"><div className="auth-icon"><KeyRound/></div><span className="eyebrow">PASSWORD CHANGE REQUIRED</span><h2>{updated ? "Password updated" : "Choose your private password"}</h2>{updated ? <><p>Your temporary password has been replaced. Sign in again with your new password.</p><button className="primary auth-submit" onClick={complete}>Return to sign in</button></> : <><p>Signed in as {user.email}. Your new password must contain at least 12 characters.</p><form onSubmit={save}><label>Temporary password<input required autoFocus type="password" autoComplete="current-password" value={form.currentPassword} onChange={event => setForm({...form,currentPassword:event.target.value})}/></label><label>New password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={form.newPassword} onChange={event => setForm({...form,newPassword:event.target.value})} placeholder="At least 12 characters"/></label><label>Confirm new password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={form.confirmPassword} onChange={event => setForm({...form,confirmPassword:event.target.value})}/></label>{error && <div className="form-error">{error}</div>}<button className="primary auth-submit" disabled={busy}>{busy ? "Updating…" : "Update password"}</button></form></>}</div></section>
  </div>;
}
function Workspace({ user, userChanged, logout }: { user: User; userChanged: (user: User) => void; logout: () => void }) {
  const lockKey = `invoicezen_workspace_locked_${user.id}`;
  const [view, setView] = useState<View>(viewFromPath),
    [clients, setClients] = useState<Client[]>([]),
    [invoices, setInvoices] = useState<Invoice[]>([]),
    [company, setCompany] = useState<Company | null>(null),
    [summary, setSummary] = useState<Summary>({
      invoiceCount: 0,
      clientCount: 0,
      overdueCount: 0,
      currencies: [],
    }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [newInvoice, setNewInvoice] = useState(false),
    [newClient, setNewClient] = useState(false),
    [editClient, setEditClient] = useState<Client | null>(null),
    [editInvoice, setEditInvoice] = useState<Invoice | null>(null),
    [selected, setSelected] = useState<Invoice | null>(null),
    [locked, setLocked] = useState(localStorage.getItem(lockKey) === "true"),
    [lockConfigured, setLockConfigured] = useState(false),
    [profilePhotoUrl, setProfilePhotoUrl] = useState(""),
    [showScrollTop, setShowScrollTop] = useState(false);
  const mainScrollRef = useRef<HTMLElement>(null);
  const accountMenuRef = useRef<HTMLDetailsElement>(null);
  const closeTransientViews = useCallback(() => {
    setNewInvoice(false);
    setNewClient(false);
    setEditClient(null);
    setEditInvoice(null);
    setSelected(null);
  }, []);
  const loadProfilePhoto = useCallback(() => {
    api.profilePhoto().then((blob) => {
      const next = URL.createObjectURL(blob);
      setProfilePhotoUrl((previous) => { if (previous) URL.revokeObjectURL(previous); return next; });
    }).catch(() => setProfilePhotoUrl(""));
  }, []);
  const load = useCallback(async () => {
    try {
      setError("");
      const [i, c, s, co] = await Promise.all([
        api.invoices(0, 25),
        api.clients(0, 25),
        api.summary(),
        api.company(),
      ]);
      setInvoices(i.content);
      setClients(c.content);
      setSummary(s);
      setCompany(co);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not load your workspace",
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (!locked) load();
  }, [load, locked]);
  useEffect(() => {
    api.lockStatus().then((result) => {
      setLockConfigured(result.configured);
      if (result.locked) {
        localStorage.setItem(lockKey, "true");
        setLocked(true);
      } else {
        localStorage.removeItem(lockKey);
        setLocked(false);
      }
    }).catch(() => {});
    loadProfilePhoto();
  }, []);
  useEffect(() => {
    const restoreView = () => {
      closeTransientViews();
      setView(viewFromPath());
      setShowScrollTop(false);
      mainScrollRef.current?.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", restoreView);
    return () => window.removeEventListener("popstate", restoreView);
  }, [closeTransientViews]);
  const navigate = (nextView: View) => {
    if (window.location.pathname !== viewPaths[nextView]) {
      window.history.pushState({}, "", viewPaths[nextView]);
    }
    closeTransientViews();
    setView(nextView);
    setShowScrollTop(false);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openInvoice = async (invoice: Invoice) => {
    try { setSelected(await api.invoice(invoice.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load invoice"); }
  };
  const lockWorkspace = async () => {
    if (!lockConfigured) {
      navigate("profile");
      return;
    }
    try {
      await api.lockWorkspace();
      setClients([]);
      setInvoices([]);
      setCompany(null);
      setSelected(null);
      setEditClient(null);
      setEditInvoice(null);
      localStorage.setItem(lockKey, "true");
      setLocked(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not lock workspace");
    }
  };
  if (locked) {
    return <LockedWorkspace user={user} photoUrl={profilePhotoUrl} unlock={() => { localStorage.removeItem(lockKey); setLocked(false); }} logout={logout} />;
  }
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const title =
    view === "home"
      ? `${greeting}, ${user.fullName.split(" ")[0]}.`
      : view === "settings"
        ? "Business settings"
        : view === "profile"
          ? "Profile settings"
        : view[0].toUpperCase() + view.slice(1);
  return (
    <div className="shell redesigned">
      <aside>
        <div className="brand">
          {company?.logoPresent ? <CompanyLogo company={company} placement="sidebar" /> : <div className="mark">iz</div>}
          <span>
            invoice<span>zen</span>
          </span>
        </div>
        <div className="company-label">{company?.name || user.companyName}</div>
        <nav>
          <NavigationItem
            active={view === "home"}
            icon={<LayoutDashboard />}
            label="Overview"
            onClick={() => navigate("home")}
          />
          <NavigationItem
            active={view === "invoices"}
            icon={<Files />}
            label="Invoices"
            count={summary.invoiceCount}
            onClick={() => navigate("invoices")}
          />
          <NavigationItem
            active={view === "clients"}
            icon={<Users />}
            label="Clients"
            onClick={() => navigate("clients")}
          />
        </nav>
        <div className="aside-bottom">
          <NavigationItem
            active={view === "settings"}
            icon={<Settings />}
            label="Business settings"
            onClick={() => navigate("settings")}
          />
          <NavigationItem
            active={view === "profile"}
            icon={<Users />}
            label="Profile settings"
            onClick={() => navigate("profile")}
          />
          <div className="sidebar-account-card">
            <div className="sidebar-account-summary">
              <UserAvatar user={user} photoUrl={profilePhotoUrl} />
              <p><strong>{user.fullName}</strong><span>{user.role === "ADMIN" ? "Company admin" : "Team member"}</span></p>
            </div>
            <div className="sidebar-account-actions">
              <button onClick={lockWorkspace} title={lockConfigured ? "Lock workspace" : "Set up workspace lock"}><LockKeyhole /><span>{lockConfigured ? "Lock" : "Set up lock"}</span></button>
              <button onClick={logout} title="Sign out"><LogOut /><span>Sign out</span></button>
            </div>
          </div>
        </div>
      </aside>
      <main
        ref={mainScrollRef}
        onScroll={(event) => setShowScrollTop(event.currentTarget.scrollTop > 500)}
      >
        <header>
          <div>
            <p className="eyebrow">
              {company?.name || user.companyName} / {viewLabels[view]}
            </p>
            <h1>{title}</h1>
          </div>
          <details
            className="mobile-account"
            ref={accountMenuRef}
            onKeyDown={(event) => {
              if (event.key === "Escape" && accountMenuRef.current) {
                accountMenuRef.current.open = false;
                accountMenuRef.current.querySelector<HTMLElement>("summary")?.focus();
              }
            }}
          >
            <summary className="mobile-profile-button" aria-label="Account menu">
              <UserAvatar user={user} photoUrl={profilePhotoUrl} />
            </summary>
            <div className="team-action-menu mobile-account-popover">
              <strong>{user.fullName}</strong>
              <button type="button" onClick={() => {
                if (accountMenuRef.current) accountMenuRef.current.open = false;
                navigate("profile");
              }}>
                <UserRound aria-hidden="true" /> Profile settings
              </button>
              <span aria-hidden="true" />
              <button type="button" className="danger" onClick={logout}>
                <LogOut aria-hidden="true" /> Sign out
              </button>
            </div>
          </details>
          {view !== "settings" && view !== "profile" && view !== "invoices" && (
            <button className="primary new-invoice-cta" onClick={() => setNewInvoice(true)}>
              <Plus />
              New invoice
            </button>
          )}
        </header>
        {error && (
          <div className="error">
            {error}
            <button onClick={load}>Retry</button>
          </div>
        )}
        {loading ? (
          <div className="loading">Preparing your workspace…</div>
        ) : view === "home" ? (
          <Home
            summary={summary}
            invoices={invoices}
            open={openInvoice}
            create={() => setNewInvoice(true)}
            all={() => navigate("invoices")}
          />
        ) : view === "invoices" ? (
          <InvoiceList
            invoices={invoices}
            open={openInvoice}
            create={() => setNewInvoice(true)}
          />
        ) : view === "clients" ? (
          <ClientList clients={clients} create={() => setNewClient(true)} edit={setEditClient} />
        ) : view === "profile" ? (
          <div className="content settings-page">
            <SettingsIntro icon={<Users />} title="Profile settings" description="Manage your personal identity and account security." />
            <ProfileSettings user={user} userChanged={userChanged} passwordChanged={logout} lockConfigured={lockConfigured} lockConfiguredChanged={setLockConfigured} photoUrl={profilePhotoUrl} photoChanged={loadProfilePhoto} />
          </div>
        ) : (
          company && (
            <CompanySettings
              company={company}
              currentUser={user}
              saved={(c) => {
                setCompany(c);
                load();
              }}
            />
          )
        )}
        <button
          type="button"
          className={`scroll-to-top ${showScrollTop ? "visible" : ""}`}
          aria-label="Back to top"
          title="Back to top"
          onClick={() => mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <ArrowUp />
          <span>Back to top</span>
        </button>
      </main>
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <button className={view === "home" ? "active" : ""} onClick={() => navigate("home")}><LayoutDashboard /><span>Overview</span></button>
        <button className={view === "invoices" ? "active" : ""} onClick={() => navigate("invoices")}><Files /><span>Invoices</span></button>
        <button className="mobile-create-invoice" onClick={() => setNewInvoice(true)} aria-label="Create invoice"><Plus /><span>New</span></button>
        <button className={view === "clients" ? "active" : ""} onClick={() => navigate("clients")}><Users /><span>Clients</span></button>
        <button className={view === "settings" ? "active" : ""} onClick={() => navigate("settings")}><Settings /><span>Business</span></button>
      </nav>
      {newInvoice && company && (
        <InvoiceComposer
          company={company}
          clients={clients}
          defaultTax={company.taxNumber?.trim() ? company.defaultTaxRate : 0}
          defaultTemplate={company.defaultInvoiceTemplate || "CLASSIC"}
          close={() => setNewInvoice(false)}
          needClient={() => setNewClient(true)}
          saved={() => {
            setNewInvoice(false);
            load();
          }}
        />
      )}
      {newClient && (
        <ClientComposer
          close={() => setNewClient(false)}
          saved={() => {
            setNewClient(false);
            load();
          }}
        />
      )}
      {editClient && (
        <ClientComposer
          client={editClient}
          close={() => setEditClient(null)}
          saved={() => {
            setEditClient(null);
            load();
          }}
        />
      )}
      {selected && company && (
        <InvoiceDetail
          invoice={selected}
          company={company}
          canDelete={user.role === "ADMIN"}
          close={() => setSelected(null)}
          edit={() => setEditInvoice(selected)}
          deleted={() => {
            setSelected(null);
            load();
          }}
          changed={(i) => {
            setSelected(i);
            load();
          }}
        />
      )}
      {editInvoice && company && (
        <InvoiceComposer
          invoice={editInvoice}
          company={company}
          clients={clients}
          defaultTax={company.taxNumber?.trim() ? company.defaultTaxRate : 0}
          defaultTemplate={company.defaultInvoiceTemplate || "CLASSIC"}
          close={() => setEditInvoice(null)}
          needClient={() => setNewClient(true)}
          saved={(updated) => {
            setEditInvoice(null);
            setSelected(updated);
            load();
          }}
        />
      )}
    </div>
  );
}
function Home({
  summary,
  invoices,
  open,
  create,
  all,
}: {
  summary: Summary;
  invoices: Invoice[];
  open: (i: Invoice) => void;
  create: () => void;
  all: () => void;
}) {
  const totals = (key: "outstanding" | "paid" | "credited") => summary.currencies.filter((entry) => entry[key] > 0).map((entry) => money(entry[key], entry.currency)).join(" · ") || money(0);
  const outstanding = summary.currencies.reduce((count, entry) => count + (entry.outstanding > 0 ? 1 : 0), 0);
  return (
    <div className="content">
      <section className="hero refined">
        <div>
          <span className="pill">TODAY’S PRIORITY</span>
          <h2>
            {outstanding
              ? `${totals("outstanding")} is waiting to be paid.`
              : "Your books are beautifully clear."}
          </h2>
          <p>
            {summary.overdueCount
              ? `${summary.overdueCount} invoice${summary.overdueCount === 1 ? " is" : "s are"} overdue. Follow up while the work is fresh.`
              : "Create a polished invoice, send it, and track every payment in one place."}
          </p>
          <button className="primary" onClick={create}>
            <FilePlus2 />
            Create invoice
          </button>
        </div>
        <div className="cash-orbit">
          <span>Collected</span>
          <strong>{totals("paid")}</strong>
          <small>Recorded payments</small>
        </div>
      </section>
      <section className="stats credit-summary">
        <MetricCard
          icon={<CircleDollarSign />}
          label="Outstanding"
          value={totals("outstanding")}
          note={`${summary.overdueCount} overdue`}
          tone="amber"
        />
        <MetricCard
          icon={<Check />}
          label="Collected"
          value={totals("paid")}
          note="All recorded payments"
          tone="green"
        />
        <MetricCard
          icon={<Receipt />}
          label="Credits issued"
          value={totals("credited")}
          note="Invoice value reversed"
          tone="violet"
        />
        <MetricCard
          icon={<Files />}
          label="Invoices"
          value={String(summary.invoiceCount)}
          note="Across all stages"
          tone="blue"
        />
        <MetricCard
          icon={<Users />}
          label="Clients"
          value={String(summary.clientCount)}
          note="Ready to invoice"
          tone="violet"
        />
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">RECENT</span>
            <h3>Latest invoices</h3>
          </div>
          <button className="text-btn" onClick={all}>
            View all <ChevronRight />
          </button>
        </div>
        <InvoiceRows invoices={invoices.slice(0, 6)} open={open} />
      </section>
    </div>
  );
}
function InvoiceList({
  invoices,
  open,
  create,
}: {
  invoices: Invoice[];
  open: (i: Invoice) => void;
  create: () => void;
}) {
  const [q, setQ] = useState(""),
    [status, setStatus] = useState("ALL"),
    [shown, setShown] = useState(invoices),
    [page, setPage] = useState(0),
    [total, setTotal] = useState(invoices.length),
    [last, setLast] = useState(false),
    [loadingMore, setLoadingMore] = useState(false);
  useEffect(() => { const timer=window.setTimeout(()=>{api.invoices(0,25,q,status==="ALL"?"":status).then(result=>{setShown(result.content);setPage(0);setTotal(result.totalElements);setLast(result.last);});},250);return()=>window.clearTimeout(timer);},[q,status,invoices]);
  const more=async()=>{try{setLoadingMore(true);const result=await api.invoices(page+1,25,q,status==="ALL"?"":status);setShown(current=>[...current,...result.content]);setPage(result.page);setTotal(result.totalElements);setLast(result.last);}finally{setLoadingMore(false);}};
  return (
    <div className="content">
      <PageIntro description="From first draft to final payment." action={
        <button className="primary new-invoice-cta" onClick={create}>
          <Plus />
          New invoice
        </button>
      } />
      <section className="panel">
        <div className="toolbar">
          <label>
            <Search />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search number, client or creator"
            />
          </label>
          <div className="invoice-toolbar-controls">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="ALL">All stages</option>
              <option value="DRAFT">Draft</option>
              <option value="SENT">Awaiting payment (Sent)</option>
              <option value="PARTIALLY_PAID">Partially paid</option>
              <option value="PAID">Paid</option>
              <option value="CREDITED">Credited</option>
              <option value="VOID">Void</option>
            </select>
            <span className="invoice-result-count">{total} {total === 1 ? "result" : "results"}</span>
          </div>
        </div>
        <InvoiceRows invoices={shown} open={open} />
        {!last&&<div className="lazy-load"><button className="secondary" disabled={loadingMore} onClick={more}>{loadingMore?"Loading…":"Load more invoices"}</button></div>}
      </section>
    </div>
  );
}
function InvoiceRows({
  invoices,
  open,
}: {
  invoices: Invoice[];
  open: (i: Invoice) => void;
}) {
  if (!invoices.length)
    return (
      <EmptyState
        icon={<Files />}
        title="Nothing here yet"
        description="Create an invoice to start tracking your income."
      />
    );
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Invoice</th>
            <th>Client</th>
            <th>Created by</th>
            <th>Due</th>
            <th>Stage</th>
            <th className="num">Balance / credit</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((i) => (
            <tr key={i.id} onClick={() => open(i)} className="click-row">
              <td>
                <strong>{i.invoiceNumber}</strong>
                <StatusBadge status={i.status} mobile />
              </td>
              <td>
                <div className="client-cell">
                  <span>{i.client.name.slice(0, 2).toUpperCase()}</span>
                  <div>
                    {i.client.name}
                    <small>{i.client.companyName}</small>
                  </div>
                </div>
              </td>
              <td>
                <div className="creator-cell">
                  <strong>{i.createdByName || "Unknown user"}</strong>
                  <small>{shortDate(i.createdAt)}</small>
                  <small>Updated by {i.updatedByName || i.createdByName || "Unknown user"}</small>
                </div>
              </td>
              <td>{i.dueDate}</td>
              <td>
                <StatusBadge status={i.status} />
              </td>
              <td className="num">
                <strong className={(i.amountOwedToClient || 0) > 0 ? "table-owed" : ""}>{money((i.amountOwedToClient || 0) > 0 ? i.amountOwedToClient : (i.balanceDue ?? i.total), i.currency)}</strong>
                {(i.amountOwedToClient || 0) > 0 && <small className="table-owed-label">Owed to client</small>}
                <small className="table-total">
                  Original {money(i.total, i.currency)}
                </small>
                {(i.creditedAmount || 0) > 0 && (
                  <small className="table-credit">
                    Credited -{money(i.creditedAmount, i.currency)}
                  </small>
                )}
              </td>
              <td>
                <ChevronRight className="row-arrow" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function ClientList({
  clients,
  create,
  edit,
}: {
  clients: Client[];
  create: () => void;
  edit: (client: Client) => void;
}) {
  const [query, setQuery] = useState(""),[shown,setShown]=useState(clients),[page,setPage]=useState(0),[total,setTotal]=useState(clients.length),[last,setLast]=useState(false),[loadingMore,setLoadingMore]=useState(false),[pendingArchive,setPendingArchive]=useState<Client|null>(null),[archiving,setArchiving]=useState(false);
  useEffect(()=>{const timer=window.setTimeout(()=>api.clients(0,24,query).then(result=>{setShown(result.content);setPage(0);setTotal(result.totalElements);setLast(result.last);}),250);return()=>window.clearTimeout(timer);},[query,clients]);
  const more=async()=>{try{setLoadingMore(true);const result=await api.clients(page+1,24,query);setShown(current=>[...current,...result.content]);setPage(result.page);setTotal(result.totalElements);setLast(result.last);}finally{setLoadingMore(false);}};
  const archive=async()=>{if(!pendingArchive)return;try{setArchiving(true);await api.archiveClient(pendingArchive.id);setShown(current=>current.filter(client=>client.id!==pendingArchive.id));setTotal(current=>Math.max(0,current-1));setPendingArchive(null);}finally{setArchiving(false);}};
  return (
    <div className="content">
      <PageIntro description="Your reusable billing address book." action={
        <button className="primary" onClick={create}>
          <Plus />
          Add client
        </button>
      } />
      <div className="client-search-bar">
        <label>
          <Search />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search clients by name, company, email, phone or tax number"
            aria-label="Search clients"
          />
          {query && <button type="button" className="icon-btn" aria-label="Clear client search" onClick={() => setQuery("")}><X /></button>}
        </label>
        <span>{total} {total === 1 ? "client" : "clients"}</span>
      </div>
      <div className="client-grid">
        {shown.map((c) => (
          <article className="client-card" key={c.id}>
            <div className="client-card-top">
              <div className="avatar">{c.name.slice(0, 2).toUpperCase()}</div>
              <div className="client-card-actions"><button className="client-edit" aria-label={`Edit ${c.name}`} onClick={() => edit(c)}><Pencil /> Edit</button><button className="client-archive" aria-label={`Archive ${c.name}`} onClick={()=>setPendingArchive(c)}><Archive /> Archive</button></div>
            </div>
            <div className="client-identity">
              <h3>{c.name}</h3>
              <span><Building2 />{c.companyName || "Independent client"}</span>
            </div>
            <div className="client-contact-list">
              <span><Mail />{c.email || "No email supplied"}</span>
              <span><Phone />{c.phone || "No phone supplied"}</span>
              {c.address && <span><MapPin />{c.address}</span>}
            </div>
            <div className="client-audit">
              <span><CalendarDays /><time dateTime={c.createdAt}><small>Added</small>{dateTime(c.createdAt)}</time></span>
                {new Date(c.updatedAt).getTime() > new Date(c.createdAt).getTime() + 1000 && (
                  <span><Pencil /><time dateTime={c.updatedAt}><small>Updated</small>{dateTime(c.updatedAt)}</time></span>
                )}
            </div>
          </article>
        ))}
        {!total && !query && (
          <EmptyState
            icon={<Users />}
            title="Build your client book"
            description="Add a client once, then reuse their details on every invoice."
          />
        )}
        {!!total && !shown.length && (
          <EmptyState icon={<Search />} title="No clients found" description={`No client matches “${query}”. Try another name or contact detail.`} />
        )}
      </div>
      {!last&&<div className="lazy-load"><button className="secondary" disabled={loadingMore} onClick={more}>{loadingMore?"Loading…":"Load more clients"}</button></div>}
      {pendingArchive&&<ConfirmDialog title={`Archive ${pendingArchive.name}?`} message="The client will be removed from active searches but all historical invoices will remain unchanged." confirmLabel="Archive client" busy={archiving} onCancel={()=>setPendingArchive(null)} onConfirm={archive}/>}
    </div>
  );
}
function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel, busy = false, tone = "danger", icon }: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  tone?: "danger" | "safe";
  icon?: React.ReactNode;
}) {
  return createPortal(<div className="modal confirm-modal" onMouseDown={busy ? undefined : onCancel} onWheel={(event) => event.stopPropagation()} onTouchMove={(event) => event.stopPropagation()}>
    <div className="sheet confirm-sheet" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" onMouseDown={(event) => event.stopPropagation()}>
      <div className={`confirm-icon ${tone === "safe" ? "secure" : ""}`}>{icon || <Trash2 />}</div><span className="eyebrow">PLEASE CONFIRM</span><h2 id="confirm-title">{title}</h2><p>{message}</p>
      <div className="sheet-actions"><button className="secondary" disabled={busy} onClick={onCancel}>Cancel</button><button className={tone === "safe" ? "primary" : "danger-button"} disabled={busy} onClick={onConfirm}>{busy ? "Please wait…" : confirmLabel}</button></div>
    </div>
  </div>, document.body);
}
const invoiceTemplates: { key: InvoiceTemplateKey; name: string; note: string }[] = [
  { key: "CLASSIC", name: "Classic", note: "Timeless and trustworthy" },
  { key: "MODERN", name: "Modern", note: "Clean blue statement" },
  { key: "MINIMAL", name: "Minimal", note: "Quiet, spacious clarity" },
  { key: "BOLD", name: "Bold", note: "High-impact orange" },
  { key: "EXECUTIVE", name: "Executive", note: "Navy and gold polish" },
  { key: "EDITORIAL", name: "Editorial", note: "Refined serif character" },
  { key: "COMPACT", name: "Compact", note: "More detail, less space" },
  { key: "STUDIO", name: "Studio", note: "Creative purple energy" },
  { key: "LEDGER", name: "Ledger", note: "Structured and precise" },
  { key: "NOIR", name: "Noir", note: "Confident monochrome" },
];
function TemplateGallery({ company, value, onChange, compact = false }: {
  company: Company;
  value: InvoiceTemplateKey;
  onChange: (value: InvoiceTemplateKey) => void;
  compact?: boolean;
}) {
  const [preview, setPreview] = useState<InvoiceTemplateKey | null>(null);
  const orderedTemplates = useMemo(() => [
    ...invoiceTemplates.filter((template) => template.key === value),
    ...invoiceTemplates.filter((template) => template.key !== value),
  ], [value]);
  const previewInfo = invoiceTemplates.find((template) => template.key === preview);
  const previewIndex = orderedTemplates.findIndex((template) => template.key === preview);
  const movePreview = useCallback((direction: number) => {
    setPreview((current) => {
      const index = orderedTemplates.findIndex((template) => template.key === current);
      return orderedTemplates[(index + direction + orderedTemplates.length) % orderedTemplates.length].key;
    });
  }, [orderedTemplates]);
  useEffect(() => {
    if (!preview) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") movePreview(-1);
      if (event.key === "ArrowRight") movePreview(1);
      if (event.key === "Escape") setPreview(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [preview, movePreview]);
  return (
    <>
      <div className={`template-gallery ${compact ? "compact" : ""}`}>
        {orderedTemplates.map((template) => (
          <button
            type="button"
            key={template.key}
            className={`template-card preview-${template.key.toLowerCase()} ${value === template.key ? "selected" : ""}`}
            onClick={() => setPreview(template.key)}
          >
            <span className="template-mini"><i /><i /><i /></span>
            <span><strong>{template.name}</strong><small>{template.note}</small></span>
            {value === template.key && <span className="default-badge"><Check /> Selected</span>}
          </button>
        ))}
      </div>
      {preview && previewInfo && (
        <div className="template-preview-modal" onMouseDown={() => setPreview(null)}>
          <div className="template-preview-shell" onMouseDown={(event) => event.stopPropagation()}>
            <div className="template-preview-bar">
              <div><span className="eyebrow">TEMPLATE {previewIndex + 1} OF {invoiceTemplates.length}</span><h2>{previewInfo.name}</h2><p>{previewInfo.note}</p></div>
              <div>
                <button type="button" className="secondary" onClick={() => setPreview(null)}>Close</button>
                <button type="button" className="primary" onClick={() => { onChange(preview); setPreview(null); }}>
                  <Check /> {value === preview ? "Selected" : "Use this template"}
                </button>
              </div>
            </div>
            <button type="button" className="carousel-arrow previous" aria-label="Previous template" onClick={() => movePreview(-1)}><ChevronLeft /></button>
            <MockInvoice template={preview} company={company} />
            <button type="button" className="carousel-arrow next" aria-label="Next template" onClick={() => movePreview(1)}><ChevronRight /></button>
            <div className="carousel-dots" aria-label="Template selection">
              {orderedTemplates.map((template) => <button type="button" key={template.key} className={template.key === preview ? "active" : ""} aria-label={`Preview ${template.name}`} onClick={() => setPreview(template.key)} />)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
function MockInvoice({ template, company }: { template: InvoiceTemplateKey; company: Company }) {
  const vatRegistered = Boolean(company.taxNumber?.trim());
  const paymentDetails = [
    ["Bank", company.bankName],
    ["Account holder", company.bankAccountName || company.name],
    ["Account number", company.bankAccountNumber],
    ["Branch code", company.bankBranchCode],
  ].filter((detail) => detail[1]);
  return (
    <article className={`invoice-paper mock-invoice template-${template.toLowerCase()}`}>
      <header className="paper-head">
        <div>
          <CompanyLogo company={company} showFallback={false} />
          <h2>{company.name}</h2>
          {company.address && <p>{company.address}</p>}
          {(company.email || company.phone) && <p>{[company.email, company.phone].filter(Boolean).join(" · ")}</p>}
        </div>
        <div><span>INVOICE</span><h1>INV-0042</h1><p>Issued 24 Aug 2026</p><p>Due 07 Sep 2026</p></div>
      </header>
      <section className="bill-to"><span>BILL TO</span><strong>Amara Daniels</strong><p>Goodwood Coffee Company</p><p>Woodstock, Cape Town</p><p>accounts@goodwoodcoffee.co.za</p></section>
      <table className="paper-lines"><thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Total</th></tr></thead><tbody>
        <tr><td>Brand identity and design system</td><td>1</td><td>R 12,500.00</td><td>R 12,500.00</td></tr>
        <tr><td>Website design consultation</td><td>8</td><td>R 850.00</td><td>R 6,800.00</td></tr>
      </tbody></table>
      <div className="paper-summary"><div><span>NOTE</span><p>Thank you for trusting us with your brand. We loved bringing this project to life.</p>{paymentDetails.length > 1 && <><span>PAYMENT DETAILS</span><dl className="paper-bank-details">{paymentDetails.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></>}</div><div>
        <p><span>Subtotal</span><b>R 19,300.00</b></p><p><span>Tax ({vatRegistered ? "15" : "0"}%)</span><b>{vatRegistered ? "R 2,895.00" : "R 0.00"}</b></p><p className="paper-total"><span>Total</span><b>{vatRegistered ? "R 22,195.00" : "R 19,300.00"}</b></p><p className="paper-due"><span>Balance due</span><b>{vatRegistered ? "R 22,195.00" : "R 19,300.00"}</b></p>
      </div></div>
    </article>
  );
}
function InvoiceComposer({
  invoice,
  company,
  clients,
  defaultTax,
  defaultTemplate,
  close,
  needClient,
  saved,
}: {
  invoice?: Invoice;
  company: Company;
  clients: Client[];
  defaultTax: number;
  defaultTemplate: InvoiceTemplateKey;
  close: () => void;
  needClient: () => void;
  saved: (invoice: Invoice) => void;
}) {
  const [clientId, setClientId] = useState(invoice?.client.id || clients[0]?.id || 0),
    [clientSearch, setClientSearch] = useState(""),
    [clientPickerOpen, setClientPickerOpen] = useState(false),
    [availableClients, setAvailableClients] = useState(clients),
    [clientPage, setClientPage] = useState(0),
    [clientLast, setClientLast] = useState(false),
    [clientLoading, setClientLoading] = useState(false),
    [issueDate, setIssueDate] = useState(invoice?.issueDate || calendarDate(company.timezone)),
    [dueDate, setDueDate] = useState(invoice?.dueDate || calendarDate(company.timezone, 14)),
    [currency, setCurrency] = useState(invoice?.currency || "ZAR"),
    [taxRate, setTaxRate] = useState(company.taxNumber?.trim() ? (invoice?.taxRate ?? defaultTax) : 0),
    [discount, setDiscount] = useState(invoice?.discount ?? 0),
    [notes, setNotes] = useState(invoice?.notes || "Thank you for your business."),
    [templateKey, setTemplateKey] = useState(invoice?.templateKey || defaultTemplate),
    [items, setItems] = useState(invoice?.items.map(({ description, quantity, unitPrice }) => ({ description, quantity, unitPrice })) || [
      { description: "", quantity: 1, unitPrice: 0 },
    ]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirmSave, setConfirmSave] = useState(false);
  const selectedClient = availableClients.find((client) => client.id === clientId)
    || clients.find((client) => client.id === clientId);
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setClientLoading(true);
      try {
        const result = await api.clients(0, 20, clientSearch);
        const selected = invoice?.client;
        setAvailableClients(selected && !result.content.some((client) => client.id === selected.id)
          ? [selected, ...result.content]
          : result.content);
        setClientPage(0);
        setClientLast(result.last);
      } finally {
        setClientLoading(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [clientSearch, invoice?.client]);
  const loadMoreClients = async () => {
    if (clientLast || clientLoading) return;
    setClientLoading(true);
    try {
      const result = await api.clients(clientPage + 1, 20, clientSearch);
      setAvailableClients((current) => [...current, ...result.content.filter((next) => !current.some((item) => item.id === next.id))]);
      setClientPage(result.page);
      setClientLast(result.last);
    } finally {
      setClientLoading(false);
    }
  };
  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0),
    taxableSubtotal = Math.max(subtotal - discount, 0),
    tax = (taxableSubtotal * taxRate) / 100,
    total = taxableSubtotal + tax;
  const change = (n: number, k: string, v: string) =>
    setItems(
      items.map((i, x) =>
        x === n ? { ...i, [k]: k === "description" ? v : k === "quantity" ? (v === "" ? 0 : Math.max(0, Math.trunc(Number(v)))) : Number(v) } : i,
      ),
    );
  const save = async () => {
    try {
      setBusy(true);
      setError("");
      const body = {
        version: invoice?.version,
        clientId,
        issueDate,
        dueDate,
        currency,
        taxRate,
        discount,
        notes,
        paymentTerms: invoice?.paymentTerms || "Payment due by the date shown.",
        templateKey,
        items,
      };
      saved(invoice ? await api.updateInvoice(invoice.id, body) : await api.createInvoice(body));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save invoice");
      setConfirmSave(false);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="modal">
      <div className="sheet form-modal-sheet invoice-builder">
        <ModalHeader
          eyebrow={invoice ? `EDIT ${invoice.invoiceNumber}` : "NEW INVOICE"}
          title={invoice ? "Update invoice details" : "What are you billing for?"}
          close={<button className="icon-btn" onClick={close}><X /></button>}
        />
        {!clients.length ? (
          <div className="empty">
            <Users />
            <h3>Add your first client</h3>
            <p>You need someone to bill before creating an invoice.</p>
            <button className="primary" onClick={needClient}>
              Add client
            </button>
          </div>
        ) : (
          <>
            <div className="builder-top">
              <div className="client-picker">
                <span className="field-label">Client</span>
                <button
                  type="button"
                  className={`client-combobox-trigger ${clientPickerOpen ? "open" : ""}`}
                  aria-haspopup="listbox"
                  aria-expanded={clientPickerOpen}
                  onClick={() => setClientPickerOpen((open) => !open)}
                >
                  <span>
                    <strong>{selectedClient?.name || "Choose a client"}</strong>
                    {selectedClient?.companyName && <small>{selectedClient.companyName}</small>}
                  </span>
                  <ChevronDown />
                </button>
                {clientPickerOpen && (
                  <div className="client-combobox-panel">
                    <div className="client-combobox-search">
                      <Search />
                      <input
                        autoFocus
                        type="search"
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                        placeholder="Search name, company or email"
                        aria-label="Search clients"
                      />
                    </div>
                    <div
                      className="client-combobox-results"
                      role="listbox"
                      onScroll={(event) => {
                        const list = event.currentTarget;
                        if (list.scrollTop + list.clientHeight >= list.scrollHeight - 24) {
                          void loadMoreClients();
                        }
                      }}
                    >
                      {!availableClients.length && !clientLoading && <p>No clients match your search.</p>}
                      {availableClients.map((client) => (
                        <button
                          type="button"
                          role="option"
                          aria-selected={client.id === clientId}
                          className={client.id === clientId ? "selected" : ""}
                          key={client.id}
                          onClick={() => {
                            setClientId(client.id);
                            setClientSearch("");
                            setClientPickerOpen(false);
                          }}
                        >
                          <span><strong>{client.name}</strong>{client.companyName && <small>{client.companyName}</small>}</span>
                          {client.id === clientId && <Check />}
                        </button>
                      ))}
                      {clientLoading && <p>Loading clients…</p>}
                    </div>
                  </div>
                )}
              </div>
              <label>
                Issue date
                <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
              </label>
              <label>
                Payment due
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </label>
              <label>
                Currency
                <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="ZAR">R — South African rand</option>
                  <option value="USD">$ — US dollar</option>
                  <option value="EUR">€ — Euro</option>
                  <option value="GBP">£ — British pound</option>
                  <option value="BWP">P — Botswana pula</option>
                  <option value="NAD">N$ — Namibian dollar</option>
                </select>
              </label>
            </div>
            <section className="composer-templates">
              <div><span className="eyebrow">LAYOUT</span><strong>Choose this invoice’s look</strong></div>
              <TemplateGallery company={company} value={templateKey} onChange={setTemplateKey} compact />
            </section>
            <div className="lines">
              <div className="line-head">
                <span>Description</span>
                <span>Qty</span>
                <span>Rate</span>
                <span>Total</span>
              </div>
              {items.map((i, n) => (
                <div className="line" key={n}>
                  <input
                    autoFocus={n === 0}
                    placeholder="e.g. Brand identity design"
                    value={i.description}
                    onChange={(e) => change(n, "description", e.target.value)}
                  />
                  <input
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={i.quantity || ""}
                    placeholder="1"
                    onChange={(e) => change(n, "quantity", e.target.value)}
                  />
                  <input
                    type="number"
                    min="0"
                    step=".01"
                    value={i.unitPrice || ""}
                    placeholder="00,00"
                    onChange={(e) => change(n, "unitPrice", e.target.value)}
                  />
                  <strong>{money(i.quantity * i.unitPrice, currency)}</strong>
                  {items.length > 1 && (
                    <button
                      className="icon-btn"
                      onClick={() => setItems(items.filter((_, x) => x !== n))}
                    >
                      <X />
                    </button>
                  )}
                </div>
              ))}
              <button
                className="add-line"
                onClick={() =>
                  setItems([
                    ...items,
                    { description: "", quantity: 1, unitPrice: 0 },
                  ])
                }
              >
                <Plus />
                Add another item
              </button>
            </div>
            <div className="builder-bottom">
              <label>
                Message to client
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
              <div>
                <div className="mini-fields">
                  <label>
                    Tax %
                    <input
                      type="number"
                      value={taxRate}
                      disabled={!company.taxNumber?.trim()}
                      onChange={(e) => setTaxRate(Number(e.target.value))}
                    />
                    {!company.taxNumber?.trim() && <small className="field-hint">Add a VAT/tax number in Business Settings to charge tax.</small>}
                  </label>
                  <label>
                    Discount
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      value={discount || ""}
                      placeholder="00,00"
                      onChange={(e) => setDiscount(Number(e.target.value))}
                    />
                  </label>
                </div>
                <div className="totals">
                  <p>
                    <span>Subtotal</span>
                    <b>{money(subtotal, currency)}</b>
                  </p>
                  <p>
                    <span>Tax</span>
                    <b>{money(tax, currency)}</b>
                  </p>
                  <p className="grand">
                    <span>Total</span>
                    <b>{money(total, currency)}</b>
                  </p>
                </div>
              </div>
            </div>
            {error && <p className="form-error">{error}</p>}
            <ModalActions>
              <button className="secondary" onClick={close}>
                Cancel
              </button>
              <button
                className="primary"
                disabled={
                  busy || !items.every((i) => i.description && i.quantity > 0)
                }
                onClick={() => invoice ? setConfirmSave(true) : save()}
              >
                {busy ? "Saving…" : invoice ? "Save changes" : "Save as draft"}
              </button>
            </ModalActions>
            {confirmSave && <ConfirmDialog
              title={`Save changes to ${invoice?.invoiceNumber}?`}
              message="This will replace the current invoice details with the values you have entered. The invoice status and recorded payments will be preserved."
              confirmLabel="Save invoice"
              busy={busy}
              tone="safe"
              icon={<Check />}
              onCancel={() => setConfirmSave(false)}
              onConfirm={save}
            />}
          </>
        )}
      </div>
    </div>
  );
}
function InvoiceOwnerPhoto({ invoiceId, userId, className, fallback, name }: { invoiceId: number; userId?: string; className: string; fallback: React.ReactNode; name?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [invoiceId, userId]);
  return <span className={className}>{userId && !failed
    ? <img src={api.invoiceUserPhotoUrl(invoiceId, userId)} alt={`${name || "User"} profile`} onError={() => setFailed(true)} />
    : fallback}</span>;
}

function InvoiceDetail({
  invoice,
  company,
  canDelete,
  close,
  edit,
  deleted,
  changed,
}: {
  invoice: Invoice;
  company: Company;
  canDelete: boolean;
  close: () => void;
  edit: () => void;
  deleted: () => void;
  changed: (i: Invoice) => void;
}) {
  const [payment, setPayment] = useState(false),
    [confirmEdit, setConfirmEdit] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false),
    [deleteBusy, setDeleteBusy] = useState(false),
    [crediting, setCrediting] = useState(false),
    [confirmCredit, setConfirmCredit] = useState(false),
    [creditAmount, setCreditAmount] = useState(Math.max(invoice.total - (invoice.creditedAmount || 0), 0)),
    [creditReason, setCreditReason] = useState(""),
    [creditBusy, setCreditBusy] = useState(false),
    [amount, setAmount] = useState(invoice.balanceDue),
    [paymentError, setPaymentError] = useState(""),
    [reflectedAt, setReflectedAt] = useState(localDateTime(company.timezone)),
    [reference, setReference] = useState(""),
    [editingPayment, setEditingPayment] = useState<Payment | null>(null),
    [editPaymentAmount, setEditPaymentAmount] = useState(0),
    [editPaymentReflectedAt, setEditPaymentReflectedAt] = useState(""),
    [editPaymentReference, setEditPaymentReference] = useState(""),
    [confirmPaymentEdit, setConfirmPaymentEdit] = useState(false),
    [paymentEditBusy, setPaymentEditBusy] = useState(false),
    [deletingPayment, setDeletingPayment] = useState<Payment | null>(null),
    [paymentDeleteBusy, setPaymentDeleteBusy] = useState(false),
    [popoverTop, setPopoverTop] = useState(116),
    [activity, setActivity] = useState<AuditEvent[]>([]),
    [showScrollTop, setShowScrollTop] = useState(false),
    [downloading, setDownloading] = useState(false),
    [error, setError] = useState("");
  const detailScrollRef = useRef<HTMLDivElement>(null);
  const commandBarRef = useRef<HTMLElement>(null);
  const invoicePaperRef = useRef<HTMLElement>(null);
  const positionPopover = () => setPopoverTop(Math.ceil(commandBarRef.current?.getBoundingClientRect().bottom || 104) + 12);
  const popoverStyle = { top: popoverTop, zIndex: 20, maxHeight: `calc(100vh - ${popoverTop + 16}px)`, overflowY: "auto" as const };
  const confirmationOpen = Boolean(deletingPayment || confirmPaymentEdit || confirmCredit || confirmEdit || confirmDelete);
  useEffect(() => {
    if (!confirmationOpen) return;
    const detail = detailScrollRef.current;
    const previousBodyOverflow = document.body.style.overflow;
    const previousDetailOverflow = detail?.style.overflow || "";
    document.body.style.overflow = "hidden";
    if (detail) detail.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      if (detail) detail.style.overflow = previousDetailOverflow;
    };
  }, [confirmationOpen]);
  useEffect(() => {
    api.invoiceActivity(invoice.id).then(setActivity).catch(() => setActivity([]));
  }, [invoice.id, invoice.updatedAt]);
  const sent = async () => {
    try {
      changed(await api.setStatus(invoice.id, "SENT"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update");
    }
  };
  const deleteInvoice = async () => {
    try {
      setDeleteBusy(true);
      setError("");
      await api.deleteInvoice(invoice.id);
      setConfirmDelete(false);
      deleted();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete invoice");
      setConfirmDelete(false);
    } finally {
      setDeleteBusy(false);
    }
  };
  const record = async () => {
    if (amount <= 0 || amount > invoice.balanceDue || !Number.isFinite(amount)) return;
    try {
      changed(
        await api.recordPayment(invoice.id, {
          amount,
          paymentDate: reflectedAt.slice(0, 10),
          reflectedAt,
          method: "BANK_TRANSFER",
          reference,
        }),
      );
      setPayment(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not record payment");
    }
  };
  const issueCredit = async () => {
    try {
      setCreditBusy(true);
      setError("");
      changed(await api.issueCreditNote(invoice.id, {
        amount: creditAmount,
        issueDate: calendarDate(company.timezone),
        reason: creditReason,
      }));
      setConfirmCredit(false);
      setCrediting(false);
      setCreditReason("");
    } catch (e) {
      setConfirmCredit(false);
      setError(e instanceof Error ? e.message : "Could not issue credit note");
    } finally {
      setCreditBusy(false);
    }
  };
  const savePaymentCorrection = async () => {
    if (!editingPayment || editPaymentAmount <= 0 || editPaymentAmount > invoice.balanceDue + editingPayment.amount || !editPaymentReflectedAt) return;
    try {
      setPaymentEditBusy(true);
      setError("");
      changed(await api.updatePayment(invoice.id, editingPayment.id, {
        amount: editPaymentAmount,
        paymentDate: editPaymentReflectedAt.slice(0, 10),
        reflectedAt: editPaymentReflectedAt,
        method: editingPayment.method,
        reference: editPaymentReference,
      }));
      setConfirmPaymentEdit(false);
      setEditingPayment(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not correct payment");
      setConfirmPaymentEdit(false);
    } finally {
      setPaymentEditBusy(false);
    }
  };
  const deleteRecordedPayment = async () => {
    if (!deletingPayment) return;
    try {
      setPaymentDeleteBusy(true);
      setError("");
      changed(await api.deletePayment(invoice.id, deletingPayment.id));
      setDeletingPayment(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete payment");
    } finally {
      setPaymentDeleteBusy(false);
    }
  };
  const creditable = Math.max(invoice.total - (invoice.creditedAmount || 0), 0);
  return (
    <div
      className={`modal detail-modal ${confirmationOpen ? "confirmation-active" : ""}`}
      ref={detailScrollRef}
      onScroll={(event) => setShowScrollTop(event.currentTarget.scrollTop > 500)}
    >
      <div className="detail-shell">
        <section className="invoice-command-bar" ref={commandBarRef}>
          <div className="invoice-command-identity">
            <button className="invoice-back-button" onClick={close} aria-label="Back to invoices">
              <ArrowLeft />
            </button>
            <div className="invoice-command-title">
              <span>INVOICE</span>
              <div>
                <h2>{invoice.invoiceNumber}</h2>
                <StatusBadge status={invoice.status} className="detail-status" />
              </div>
              <p>{invoice.client.name}{invoice.client.companyName ? ` · ${invoice.client.companyName}` : ""} · {money(invoice.total, invoice.currency)}</p>
            </div>
          </div>
          <div className="invoice-command-actions">
            <button className="secondary" disabled={downloading} onClick={async () => {
              if (!invoicePaperRef.current) return;
              try {
                setDownloading(true);
                setError("");
                await downloadInvoicePdf(invoicePaperRef.current, `${invoice.invoiceNumber}.pdf`, invoice.status === "DRAFT");
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : "Could not download invoice");
              } finally {
                setDownloading(false);
              }
            }}>
              <Download />
              {downloading ? "Preparing PDF…" : invoice.status === "DRAFT" ? "Download preview PDF" : "Download PDF"}
            </button>
            {invoice.status === "DRAFT" && (
              <button className="secondary" onClick={() => setConfirmEdit(true)}>
                <Pencil />
                Edit invoice
              </button>
            )}
            {canDelete && invoice.status === "DRAFT" && (
              <button className="secondary invoice-delete-button" onClick={() => setConfirmDelete(true)}>
                <Trash2 />
                Delete invoice
              </button>
            )}
            {invoice.status === "DRAFT" && (
              <button className="primary" onClick={sent}>
                <Send />
                Mark as sent
              </button>
            )}
            {["SENT", "PARTIALLY_PAID"].includes(invoice.status) && (
              <button className="primary" onClick={() => { positionPopover(); setCrediting(false); setEditingPayment(null); setAmount(invoice.balanceDue); setPaymentError(""); setReflectedAt(localDateTime(company.timezone)); setPayment(true); }}>
                <Banknote />
                Record payment
              </button>
            )}
            {!["DRAFT", "VOID", "CREDITED"].includes(invoice.status) && creditable > 0 && (
              <button className="secondary" onClick={() => {
                positionPopover();
                setPayment(false);
                setEditingPayment(null);
                setCreditAmount(creditable);
                setCrediting(true);
              }}>
                <Receipt />
                Issue credit note
              </button>
            )}
          </div>
        </section>
        {error && <p className="form-error">{error}</p>}
        <section className="invoice-ownership-strip">
          <div className="invoice-owner-entry" title={invoice.createdByEmail || undefined}>
            <InvoiceOwnerPhoto invoiceId={invoice.id} userId={invoice.createdByUserId} className="invoice-owner-icon" fallback={<UserRound />} name={invoice.createdByName} />
            <div><span>Created by</span><strong>{invoice.createdByName || "Unknown user"}</strong><time dateTime={invoice.createdAt}>{dateTime(invoice.createdAt, company.timezone)}</time></div>
          </div>
          <div className="invoice-owner-entry" title={invoice.updatedByEmail || undefined}>
            <InvoiceOwnerPhoto invoiceId={invoice.id} userId={invoice.updatedByUserId || invoice.createdByUserId} className="invoice-owner-icon updated" fallback={<Pencil />} name={invoice.updatedByName || invoice.createdByName} />
            <div><span>Last updated by</span><strong>{invoice.updatedByName || invoice.createdByName || "Unknown user"}</strong><time dateTime={invoice.updatedAt}>{dateTime(invoice.updatedAt, company.timezone)}</time></div>
          </div>
        </section>
        <article ref={invoicePaperRef} className={`invoice-paper template-${(invoice.templateKey || "CLASSIC").toLowerCase()}`}>
          <header className="paper-head">
            <div>
              <InvoiceSnapshotLogo invoice={invoice} />
              <h2>{invoice.business.name}</h2>
              {invoice.business.address && <p className="business-address">{invoice.business.address}</p>}
              <p>
                {invoice.business.email} {invoice.business.phone && `· ${invoice.business.phone}`}
              </p>
            </div>
            <div>
              <span>INVOICE</span>
              <h1>{invoice.invoiceNumber}</h1>
              <p>Issued {invoice.issueDate}</p>
              <p>Due {invoice.dueDate}</p>
            </div>
          </header>
          <section className="bill-to">
            <span>BILL TO</span>
            <strong>{invoice.client.name}</strong>
            <p>{invoice.client.companyName}</p>
            <p>{invoice.client.address}</p>
            <p>{invoice.client.email}</p>
          </section>
          <table className="paper-lines">
            <thead>
              <tr>
                <th>Description</th>
                <th>Qty</th>
                <th>Rate</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((i, n) => (
                <tr key={n}>
                  <td>{i.description}</td>
                  <td>{i.quantity}</td>
                  <td>{money(i.unitPrice, invoice.currency)}</td>
                  <td>
                    {money(
                      i.lineTotal || i.quantity * i.unitPrice,
                      invoice.currency,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {invoice.payments?.length > 0 && (
            <section className="paper-payment-history">
              <div className="paper-payment-heading">
                <div><span>PAYMENT HISTORY</span><small>Payments reflected in the bank account</small></div>
                <strong>{money(invoice.amountPaid, invoice.currency)} received</strong>
              </div>
              <table>
                <thead><tr><th>Reflected</th><th>Reference</th><th>Method</th><th>Amount</th><th className="payment-row-action">Action</th></tr></thead>
                <tbody>
                  {invoice.payments.map((recordedPayment) => (
                    <tr key={recordedPayment.id}>
                      <td><time dateTime={recordedPayment.reflectedAt}>{dateTime(recordedPayment.reflectedAt || recordedPayment.paymentDate, company.timezone)}</time></td>
                      <td>{recordedPayment.reference || "—"}</td>
                      <td>{recordedPayment.method.replaceAll("_", " ").toLowerCase()}</td>
                      <td>{money(recordedPayment.amount, invoice.currency)}</td>
                      <td className="payment-row-action"><div>
                        <button type="button" aria-label={`Edit payment ${money(recordedPayment.amount, invoice.currency)}`} onClick={() => {
                          positionPopover();
                          setPayment(false);
                          setCrediting(false);
                          setEditingPayment(recordedPayment);
                          setEditPaymentAmount(recordedPayment.amount);
                          setEditPaymentReflectedAt(localDateTime(company.timezone, new Date(recordedPayment.reflectedAt || recordedPayment.paymentDate)));
                          setEditPaymentReference(recordedPayment.reference || "");
                        }}><Pencil /> Edit</button>
                        <button type="button" className="delete-payment" aria-label={`Delete payment ${money(recordedPayment.amount, invoice.currency)}`} onClick={() => setDeletingPayment(recordedPayment)}><Trash2 /> Delete</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
          <div className="paper-summary">
            <div>
              {invoice.notes && (
                <>
                  <span>NOTE</span>
                  <p>{invoice.notes}</p>
                </>
              )}
              {invoice.creditNotes?.length > 0 && (
                <div className="credit-note-list">
                  <span>CREDIT NOTES</span>
                  {invoice.creditNotes.map((credit) => (
                    <div key={credit.id}>
                      <p><strong>{credit.creditNoteNumber}</strong><small>{credit.issueDate}</small></p>
                      <b>-{money(credit.amount, invoice.currency)}</b>
                      <small>{credit.reason}</small>
                    </div>
                  ))}
                </div>
              )}
              {[invoice.business.bankName, invoice.business.bankAccountName, invoice.business.bankAccountNumber, invoice.business.bankBranchCode].some(Boolean) && (
                <>
                  <span>PAYMENT DETAILS</span>
                  <dl className="paper-bank-details">
                    {invoice.business.bankName && <div><dt>Bank</dt><dd>{invoice.business.bankName}</dd></div>}
                    {invoice.business.bankAccountName && <div><dt>Account holder</dt><dd>{invoice.business.bankAccountName}</dd></div>}
                    {invoice.business.bankAccountNumber && <div><dt>Account number</dt><dd>{invoice.business.bankAccountNumber}</dd></div>}
                    {invoice.business.bankBranchCode && <div><dt>Branch code</dt><dd>{invoice.business.bankBranchCode}</dd></div>}
                  </dl>
                </>
              )}
            </div>
            <div>
              <p>
                <span>Subtotal</span>
                <b>{money(invoice.subtotal, invoice.currency)}</b>
              </p>
              <p>
                <span>Tax ({invoice.taxRate}%)</span>
                <b>{money(invoice.taxAmount, invoice.currency)}</b>
              </p>
              <p className="paper-total">
                <span>Total</span>
                <b>{money(invoice.total, invoice.currency)}</b>
              </p>
              {invoice.amountPaid > 0 && (
                <p>
                  <span>Paid</span>
                  <b>-{money(invoice.amountPaid, invoice.currency)}</b>
                </p>
              )}
              {(invoice.creditedAmount || 0) > 0 && (
                <p>
                  <span>Credited</span>
                  <b>-{money(invoice.creditedAmount, invoice.currency)}</b>
                </p>
              )}
              {(invoice.amountOwedToClient || 0) > 0 ? (
                <p className="paper-due paper-refund-due">
                  <span>Amount owed to client</span>
                  <b>{money(invoice.amountOwedToClient, invoice.currency)}</b>
                </p>
              ) : (
                <p className="paper-due">
                  <span>Balance due</span>
                  <b>{money(invoice.balanceDue, invoice.currency)}</b>
                </p>
              )}
            </div>
          </div>
        </article>
        <section className="invoice-activity">
          <span className="eyebrow">AUDIT ACTIVITY</span>
          <h3>Invoice history</h3>
          {activity.length ? activity.map((event) => (
            <div key={event.id} className="activity-item">
              <span />
              <div>
                <strong>{event.action.replaceAll("_", " ")}</strong>
                {event.details?.includes("\n") ? (
                  <ul className="activity-changes">
                    {event.details.split("\n").map((change, index) => <li key={`${event.id}-${index}`}>{change}</li>)}
                  </ul>
                ) : <small>{event.details || "Invoice activity recorded"}</small>}
              </div>
              <time dateTime={event.createdAt}>{dateTime(event.createdAt, company.timezone)}<br />{event.actorName}</time>
            </div>
          )) : <p>No activity has been recorded yet.</p>}
        </section>
        {payment && (
          <div className="payment-popover" style={popoverStyle}>
            <h3>Record money received</h3>
            <label>
              Amount
              <input
                autoFocus
                type="number"
                min=".01"
                max={invoice.balanceDue}
                step=".01"
                value={amount || ""}
                placeholder="00,00"
                aria-invalid={Boolean(paymentError)}
                onWheel={(event) => event.currentTarget.blur()}
                onChange={(event) => {
                  const next = event.target.value === "" ? 0 : Number(event.target.value);
                  if (!Number.isFinite(next) || next <= 0) {
                    setAmount(next);
                    setPaymentError("Enter an amount greater than zero.");
                    return;
                  }
                  if (next > invoice.balanceDue) {
                    event.currentTarget.value = amount > 0 ? String(amount) : "";
                    setPaymentError("");
                    return;
                  }
                  setAmount(next);
                  setPaymentError("");
                }}
              />
              {paymentError && <small className="field-error" role="alert">{paymentError}</small>}
            </label>
            <label>
              Payment reflected
              <input
                type="datetime-local"
                value={reflectedAt}
                onChange={(event) => setReflectedAt(event.target.value)}
                required
              />
              <small className="field-hint">When the payment appeared in the bank account</small>
            </label>
            <label>
              Reference
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Optional bank reference"
              />
            </label>
            <div>
              <button className="secondary" onClick={() => setPayment(false)}>
                Cancel
              </button>
              <button className="primary" disabled={Boolean(paymentError) || amount <= 0 || amount > invoice.balanceDue || !reflectedAt} onClick={record}>
                Record {money(amount)}
              </button>
            </div>
          </div>
        )}
        {editingPayment && (
          <div className="payment-popover" style={popoverStyle}>
            <span className="eyebrow">PAYMENT CORRECTION</span>
            <h3>Edit recorded payment</h3>
            <p className="popover-help">Maximum: <strong>{money(invoice.balanceDue + editingPayment.amount, invoice.currency)}</strong></p>
            <label>
              Amount
              <input
                autoFocus
                type="number"
                min=".01"
                max={invoice.balanceDue + editingPayment.amount}
                step=".01"
                value={editPaymentAmount || ""}
                onWheel={(event) => event.currentTarget.blur()}
                onChange={(event) => {
                  const next = event.target.value === "" ? 0 : Number(event.target.value);
                  if (next > invoice.balanceDue + editingPayment.amount) {
                    event.currentTarget.value = editPaymentAmount > 0 ? String(editPaymentAmount) : "";
                    return;
                  }
                  setEditPaymentAmount(next);
                }}
              />
            </label>
            <label>
              Payment reflected
              <input type="datetime-local" value={editPaymentReflectedAt} onChange={(event) => setEditPaymentReflectedAt(event.target.value)} required />
            </label>
            <label>
              Reference
              <input value={editPaymentReference} onChange={(event) => setEditPaymentReference(event.target.value)} placeholder="Optional bank reference" />
            </label>
            <div>
              <button className="secondary" disabled={paymentEditBusy} onClick={() => setEditingPayment(null)}>Cancel</button>
              <button className="primary" disabled={paymentEditBusy || editPaymentAmount <= 0 || editPaymentAmount > invoice.balanceDue + editingPayment.amount || !editPaymentReflectedAt} onClick={() => setConfirmPaymentEdit(true)}>Review correction</button>
            </div>
          </div>
        )}
        {crediting && (
          <div className="payment-popover credit-popover" style={popoverStyle}>
            <span className="eyebrow">CREDIT NOTE</span>
            <h3>Credit {invoice.invoiceNumber}</h3>
            <p className="popover-help">Available to credit: <strong>{money(creditable, invoice.currency)}</strong></p>
            <label>
              Credit amount
              <input
                autoFocus
                type="number"
                min=".01"
                max={creditable}
                step=".01"
                value={creditAmount}
                placeholder="00,00"
                onChange={(e) => setCreditAmount(Number(e.target.value))}
              />
            </label>
            <label>
              Reason
              <textarea
                maxLength={500}
                value={creditReason}
                onChange={(e) => setCreditReason(e.target.value)}
                placeholder="Why is this credit being issued?"
              />
            </label>
            <div>
              <button className="secondary" disabled={creditBusy} onClick={() => setCrediting(false)}>Cancel</button>
              <button className="primary" disabled={creditBusy || creditAmount <= 0 || creditAmount > creditable || !creditReason.trim()} onClick={() => setConfirmCredit(true)}>Review credit</button>
            </div>
          </div>
        )}
        {confirmCredit && <ConfirmDialog
          title={`Issue a credit note for ${money(creditAmount, invoice.currency)}?`}
          message={`This credit will be permanently recorded against ${invoice.invoiceNumber}. Reason: ${creditReason.trim()}`}
          confirmLabel="Issue credit note"
          busy={creditBusy}
          tone="safe"
          icon={<Receipt />}
          onCancel={() => setConfirmCredit(false)}
          onConfirm={issueCredit}
        />}
        {confirmPaymentEdit && editingPayment && <ConfirmDialog
          title={`Correct this payment to ${money(editPaymentAmount, invoice.currency)}?`}
          message="This will recalculate the invoice’s paid amount, outstanding balance, and payment status. The correction will be recorded in the audit history."
          confirmLabel="Save correction"
          busy={paymentEditBusy}
          tone="safe"
          icon={<Banknote />}
          onCancel={() => setConfirmPaymentEdit(false)}
          onConfirm={savePaymentCorrection}
        />}
        {deletingPayment && <ConfirmDialog
          title={`Delete the ${money(deletingPayment.amount, invoice.currency)} payment?`}
          message="This payment will be removed and the invoice’s paid amount, outstanding balance, and status will be recalculated. The deletion will remain visible in audit history."
          confirmLabel="Delete payment"
          busy={paymentDeleteBusy}
          icon={<Trash2 />}
          onCancel={() => setDeletingPayment(null)}
          onConfirm={deleteRecordedPayment}
        />}
        {confirmEdit && <ConfirmDialog
          title={`Edit ${invoice.invoiceNumber}?`}
          message="You are about to change this invoice’s client, dates, layout, line items, tax, discount, or message. You can review everything again before saving."
          confirmLabel="Continue editing"
          tone="safe"
          icon={<Pencil />}
          onCancel={() => setConfirmEdit(false)}
          onConfirm={() => {
            setConfirmEdit(false);
            edit();
          }}
        />}
        {confirmDelete && <ConfirmDialog
          title={`Delete ${invoice.invoiceNumber}?`}
          message="This draft invoice will be permanently deleted. This action cannot be undone."
          confirmLabel="Delete invoice"
          busy={deleteBusy}
          icon={<Trash2 />}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={deleteInvoice}
        />}
      </div>
      {createPortal(
        <button
          type="button"
          className={`scroll-to-top detail-scroll-to-top ${showScrollTop ? "visible" : ""}`}
          aria-label="Back to top"
          title="Back to top"
          onClick={() => detailScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <ArrowUp />
          <span>Back to top</span>
        </button>,
        document.body,
      )}
    </div>
  );
}
function UserAvatar({ user, photoUrl, large = false }: { user: User; photoUrl: string; large?: boolean }) {
  return <div className={`user-avatar ${large ? "large" : ""}`}>{photoUrl ? <img src={photoUrl} alt={`${user.fullName} profile`} /> : <UserRound />}</div>;
}

function LockedWorkspace({ user, photoUrl, unlock, logout }: { user: User; photoUrl: string; unlock: () => void; logout: () => void }) {
  const [pin, setPin] = useState(""),
    [error, setError] = useState(""),
    [retryAfter, setRetryAfter] = useState(0),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (retryAfter <= 0) return;
    const timer = window.setInterval(() => setRetryAfter((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [retryAfter > 0]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (retryAfter > 0) return;
    try {
      setBusy(true);
      setError("");
      await api.verifyLockPin(pin);
      unlock();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not unlock workspace");
      if (reason instanceof ApiError && reason.retryAfterSeconds) setRetryAfter(reason.retryAfterSeconds);
      setPin("");
    } finally {
      setBusy(false);
    }
  };
  return <main className="workspace-lock-screen">
    <form className="workspace-lock-card" onSubmit={submit}>
      <UserAvatar user={user} photoUrl={photoUrl} large />
      <div className="workspace-lock-badge"><LockKeyhole /></div>
      <span className="eyebrow">WORKSPACE LOCKED</span>
      <h1>Welcome back, {user.fullName.split(" ")[0]}.</h1>
      <p>Your InvoiceZen workspace and company information are hidden.</p>
      <label className="lock-pin-field">Enter lock PIN<div className="lock-pin-dots" aria-hidden="true">{[0, 1, 2, 3].map((index) => <span className={`${pin.length > index ? "filled" : ""} ${pin.length === index ? "active" : ""}`} key={index} />)}</div><input className="lock-pin-input" autoFocus required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} type="password" autoComplete="off" aria-label="Enter lock PIN" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))} /></label>
      {error && <div className="form-error" role="alert">{retryAfter > 0 ? `Too many incorrect attempts. Try again in ${retryAfter >= 60 ? `${Math.ceil(retryAfter / 60)} minute${Math.ceil(retryAfter / 60) === 1 ? "" : "s"}` : `${retryAfter} second${retryAfter === 1 ? "" : "s"}`}.` : error}</div>}
      <button className="primary workspace-unlock" disabled={busy || retryAfter > 0}>{busy ? "Unlocking…" : retryAfter > 0 ? "Please wait…" : "Unlock workspace"}</button>
      <button type="button" className="workspace-signout" onClick={logout}><LogOut /> Sign out instead</button>
    </form>
  </main>;
}

function ProfileSettings({ user, userChanged, passwordChanged, lockConfigured, lockConfiguredChanged, photoUrl, photoChanged }: { user: User; userChanged: (user: User) => void; passwordChanged: () => void; lockConfigured: boolean; lockConfiguredChanged: (configured: boolean) => void; photoUrl: string; photoChanged: () => void }) {
  const [profile, setProfile] = useState({ fullName: user.fullName, email: user.email, phone: user.phone || "" }),
    [profileBusy, setProfileBusy] = useState(false),
    [profileMessage, setProfileMessage] = useState(""),
    [password, setPassword] = useState({ currentPassword: "", newPassword: "", confirmation: "" }),
    [passwordBusy, setPasswordBusy] = useState(false),
    [passwordError, setPasswordError] = useState("");
  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setProfileBusy(true);
      setProfileMessage("");
      const updated = await api.updateProfile(profile);
      userChanged(updated);
      setProfile({ fullName: updated.fullName, email: updated.email, phone: updated.phone || "" });
      setProfileMessage("Your UserHub profile has been updated.");
    } catch (reason) {
      setProfileMessage(reason instanceof Error ? reason.message : "Could not update profile");
    } finally {
      setProfileBusy(false);
    }
  };
  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.newPassword !== password.confirmation) { setPasswordError("New passwords do not match"); return; }
    try {
      setPasswordBusy(true);
      setPasswordError("");
      await api.changePassword({ currentPassword: password.currentPassword, newPassword: password.newPassword });
      passwordChanged();
    } catch (reason) {
      setPasswordError(reason instanceof Error ? reason.message : "Could not change password");
    } finally {
      setPasswordBusy(false);
    }
  };
  return <div className="profile-settings-content">
    <ProfilePhotoCard user={user} photoUrl={photoUrl} changed={photoChanged} />
    <section className="settings-card profile-details-card"><div className="profile-settings-heading"><div className="personal-lock-icon"><Users /></div><div><span className="eyebrow">USERHUB IDENTITY</span><h3>Your details</h3><p>These details belong to your personal identity and follow you across connected systems.</p></div></div><form className="form-grid" onSubmit={saveProfile}><label>Full name<input required value={profile.fullName} onChange={(event) => setProfile({ ...profile, fullName: event.target.value })} /></label><label>Email address<input required type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} /></label><label className="full">Phone number<input type="tel" value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} placeholder="e.g. +27 82 555 0101" /></label>{profileMessage && <div className="profile-settings-message full" role="status">{profileMessage}</div>}<div className="profile-form-actions full"><button className="primary" disabled={profileBusy}>{profileBusy ? "Saving…" : "Save personal details"}</button></div></form></section>
    <PersonalLockProfile user={user} configured={lockConfigured} configuredChanged={lockConfiguredChanged} />
    <section className="settings-card profile-password-card"><div className="profile-settings-heading"><div className="personal-lock-icon"><KeyRound /></div><div><span className="eyebrow">ACCOUNT SECURITY</span><h3>Change sign-in password</h3><p>UserHub will revoke all active sessions and record this change in Audit Activity.</p></div></div><form className="password-fields" onSubmit={changePassword}><label>Current password<input required type="password" autoComplete="current-password" value={password.currentPassword} onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} /></label><label>New password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password.newPassword} onChange={(event) => setPassword({ ...password, newPassword: event.target.value })} placeholder="At least 12 characters" /></label><label>Confirm new password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password.confirmation} onChange={(event) => setPassword({ ...password, confirmation: event.target.value })} /></label>{passwordError && <div className="form-error" role="alert">{passwordError}</div>}<div className="profile-form-actions"><button className="primary" disabled={passwordBusy || password.newPassword.length < 12}>{passwordBusy ? "Changing…" : "Change password"}</button></div></form></section>
  </div>;
}

function ProfilePhotoCard({ user, photoUrl, changed }: { user: User; photoUrl: string; changed: () => void }) {
  const [source, setSource] = useState(""),
    [crop, setCrop] = useState({ x: 0, y: 0 }),
    [zoom, setZoom] = useState(1),
    [pixels, setPixels] = useState<Area | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const choose = (file?: File) => {
    if (!file) return;
    if (file.size > 2_000_000) { setMessage("Choose an image smaller than 2 MB."); return; }
    setSource(URL.createObjectURL(file));
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setMessage("");
  };
  const upload = async () => {
    if (!source || !pixels) return;
    try {
      setBusy(true);
      const file = await cropLogo(source, pixels, "ROUND");
      await api.uploadProfilePhoto(file);
      setSource("");
      setMessage("Profile photo updated.");
      changed();
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not upload profile photo");
    } finally { setBusy(false); }
  };
  const remove = async () => {
    try { setBusy(true); await api.removeProfilePhoto(); setMessage("Profile photo removed."); changed(); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : "Could not remove profile photo"); }
    finally { setBusy(false); }
  };
  return <section className="settings-card profile-photo-card"><UserAvatar user={user} photoUrl={photoUrl} large /><div><span className="eyebrow">PROFILE PHOTO</span><h3>Your photo</h3><p>Shown in the sidebar and whenever your workspace is locked. Images are automatically cropped to a circle.</p>{message && <small>{message}</small>}</div><label className="secondary profile-photo-upload">{photoUrl ? "Change photo" : "Upload photo"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => choose(event.target.files?.[0])} /></label>{photoUrl && <button className="profile-photo-remove" disabled={busy} onClick={remove}>Remove</button>}{source && <div className="modal"><div className="sheet crop-sheet"><div className="sheet-head"><div><span className="eyebrow">PROFILE PHOTO</span><h2>Position your photo</h2><p>Your photo will always use a circular crop.</p></div><button className="icon-btn" onClick={() => setSource("")}><X /></button></div><div className="crop-stage round-crop"><Cropper image={source} crop={crop} zoom={zoom} aspect={1} cropShape="round" showGrid={false} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_, area) => setPixels(area)} /></div><div className="crop-controls"><label>Zoom<input type="range" min="1" max="3" step=".01" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /></label></div><div className="sheet-actions"><button className="secondary" disabled={busy} onClick={() => setSource("")}>Cancel</button><button className="primary" disabled={busy || !pixels} onClick={upload}>{busy ? "Saving…" : "Use this photo"}</button></div></div></div>}</section>;
}

function PersonalLockProfile({ user, configured, configuredChanged }: { user: User; configured: boolean; configuredChanged: (configured: boolean) => void }) {
  const [editing, setEditing] = useState(false),
    [pin, setPin] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pin !== confirmation) { setError("Lock PINs do not match"); return; }
    try {
      setBusy(true);
      setError("");
      await api.setLockPin(pin);
      configuredChanged(true);
      setMessage(configured ? "Your lock PIN has been changed." : "Your workspace lock is ready.");
      setPin("");
      setConfirmation("");
      setEditing(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save lock PIN");
    } finally {
      setBusy(false);
    }
  };
  return <section className="settings-card personal-lock-card">
    <div className="personal-lock-icon"><LockKeyhole /></div>
    <div><span className="eyebrow">PERSONAL PROFILE</span><h3>Workspace lock</h3><p>This private lock belongs to {user.fullName}. It hides the workspace without signing you out.</p>{message && <small>{message}</small>}</div>
    <div className={`lock-status ${configured ? "ready" : "needed"}`}>{configured ? "Ready" : "Setup required"}</div>
    <button className="secondary" onClick={() => { setError(""); setEditing(true); }}>{configured ? "Change lock PIN" : "Set lock PIN"}</button>
    {editing && <div className="modal"><form className="sheet lock-setup-sheet" onSubmit={save}><div className="sheet-head"><div><span className="eyebrow">PERSONAL PROFILE</span><h2>{configured ? "Change lock PIN" : "Set up workspace lock"}</h2><p>Choose exactly four digits. This PIN is separate from your sign-in password.</p></div><button type="button" className="icon-btn" onClick={() => setEditing(false)}><X /></button></div><div className="password-fields"><label>New four-digit PIN<input autoFocus required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} type="password" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="••••" /></label><label>Confirm four-digit PIN<input required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} type="password" autoComplete="off" value={confirmation} onChange={(event) => setConfirmation(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="••••" /></label></div>{error && <div className="form-error" role="alert">{error}</div>}<div className="sheet-actions"><button type="button" className="secondary" disabled={busy} onClick={() => setEditing(false)}>Cancel</button><button className="primary" disabled={busy || pin.length !== 4 || confirmation.length !== 4}>{busy ? "Saving…" : "Save lock PIN"}</button></div></form></div>}
  </section>;
}

function CompanySettings({
  company,
  currentUser,
  saved,
}: {
  company: Company;
  currentUser: User;
  saved: (c: Company) => void;
}) {
  const [form, setForm] = useState({ ...company, defaultTaxRate: company.taxNumber?.trim() ? company.defaultTaxRate : 0 }),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [templateSaving, setTemplateSaving] = useState(false),
    [templateMsg, setTemplateMsg] = useState("");
  const set = (k: keyof Company, v: string | number) =>
    setForm((current) => ({ ...current, [k]: v, ...(k === "taxNumber" && !String(v).trim() ? { defaultTaxRate: 0 } : {}) }));
  const save = async () => {
    try {
      setBusy(true);
      saved(await api.saveCompany(form));
      setMsg("Business profile saved.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };
  const saveDefaultTemplate = async (value: InvoiceTemplateKey) => {
    if (templateSaving || value === form.defaultInvoiceTemplate) return;
    const previous = form.defaultInvoiceTemplate;
    setForm((current) => ({ ...current, defaultInvoiceTemplate: value }));
    setTemplateMsg("Saving your default template…");
    try {
      setTemplateSaving(true);
      const updated = await api.saveCompany({
        ...company,
        defaultTaxRate: company.taxNumber?.trim() ? company.defaultTaxRate : 0,
        defaultInvoiceTemplate: value,
      });
      setForm((current) => ({
        ...current,
        defaultInvoiceTemplate: updated.defaultInvoiceTemplate,
      }));
      saved(updated);
      setTemplateMsg(`${invoiceTemplates.find((template) => template.key === value)?.name || "Template"} is now your default.`);
    } catch (e) {
      setForm((current) => ({ ...current, defaultInvoiceTemplate: previous }));
      setTemplateMsg(e instanceof Error ? e.message : "Could not save the default template.");
    } finally {
      setTemplateSaving(false);
    }
  };
  return (
    <div className="content settings-page">
      <SettingsIntro icon={<Building2 />} title="Business settings" description="Manage your company workspace and invoice identity." />
      <LogoManager
        company={form}
        changed={(c) => {
          setForm(c);
          saved(c);
        }}
      />
      <TeamSettings currentUser={currentUser} />
      <SettingsCard title="Default invoice layout">
        <div className="template-setting-copy">
          New invoices start with this layout. You can still choose another while creating one.
        </div>
        {templateMsg && <div className="template-setting-status" role="status">{templateMsg}</div>}
        <TemplateGallery
          company={form}
          value={form.defaultInvoiceTemplate || "CLASSIC"}
          onChange={saveDefaultTemplate}
        />
      </SettingsCard>
      <SettingsCard title="Business details">
        <label>
          Business name
          <input
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </label>
        <label>
          Billing email
          <input
            value={form.email || ""}
            onChange={(e) => set("email", e.target.value)}
          />
        </label>
        <label>
          Phone
          <input
            value={form.phone || ""}
            onChange={(e) => set("phone", e.target.value)}
          />
        </label>
        <label>
          Website
          <input
            value={form.website || ""}
            onChange={(e) => set("website", e.target.value)}
          />
        </label>
        <label>
          Tax / VAT number
          <input
            value={form.taxNumber || ""}
            onChange={(e) => set("taxNumber", e.target.value)}
          />
        </label>
        <label>
          Invoice prefix
          <input
            value={form.invoicePrefix}
            onChange={(e) => set("invoicePrefix", e.target.value.toUpperCase())}
          />
        </label>
        <label>
          Business timezone
          <select value={form.timezone || "Africa/Johannesburg"} onChange={(e) => set("timezone", e.target.value)}>
            <option value="Africa/Johannesburg">South Africa (Johannesburg)</option>
            <option value="Africa/Gaborone">Botswana (Gaborone)</option>
            <option value="Africa/Windhoek">Namibia (Windhoek)</option>
            <option value="Africa/Harare">Zimbabwe (Harare)</option>
            <option value="Africa/Lusaka">Zambia (Lusaka)</option>
            <option value="Africa/Maputo">Mozambique (Maputo)</option>
            <option value="UTC">UTC</option>
          </select>
        </label>
        <label className="full">
          Address
          <textarea
            value={form.address || ""}
            onChange={(e) => set("address", e.target.value)}
          />
        </label>
      </SettingsCard>
      <SettingsCard title="Payment details">
        <label>
          Bank name
          <input
            value={form.bankName || ""}
            onChange={(e) => set("bankName", e.target.value)}
          />
        </label>
        <label>
          Account holder
          <input
            value={form.bankAccountName || ""}
            onChange={(e) => set("bankAccountName", e.target.value)}
          />
        </label>
        <label>
          Account number
          <input
            value={form.bankAccountNumber || ""}
            onChange={(e) => set("bankAccountNumber", e.target.value)}
          />
        </label>
        <label>
          Branch code
          <input
            value={form.bankBranchCode || ""}
            onChange={(e) => set("bankBranchCode", e.target.value)}
          />
        </label>
        <label>
          Default tax %
          <input
            type="number"
            value={form.taxNumber?.trim() ? form.defaultTaxRate : 0}
            disabled={!form.taxNumber?.trim()}
            onChange={(e) => set("defaultTaxRate", Number(e.target.value))}
          />
          {!form.taxNumber?.trim() && <small className="field-hint">Add a Tax / VAT number under Business details to enable tax.</small>}
        </label>
      </SettingsCard>
      <div className="settings-save">
        {msg && <span>{msg}</span>}
        <button className="primary" disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Save business profile"}
        </button>
      </div>
    </div>
  );
}
function LogoManager({
  company,
  changed,
}: {
  company: Company;
  changed: (c: Company) => void;
}) {
  const [url, setUrl] = useState(""),
    [message, setMessage] = useState(""),
    [editing, setEditing] = useState(false),
    [confirmRemove, setConfirmRemove] = useState(false),
    [removing, setRemoving] = useState(false),
    [source, setSource] = useState(""),
    [crop, setCrop] = useState({ x: 0, y: 0 }),
    [zoom, setZoom] = useState(1),
    [pixels, setPixels] = useState<Area | null>(null),
    [shape, setShape] = useState<"ROUND" | "SQUARE">(
      company.logoShape || "SQUARE",
    );
  useEffect(() => {
    if (!company.logoPresent) {
      setUrl("");
      return;
    }
    api
      .companyLogo()
      .then((blob) => setUrl(URL.createObjectURL(blob)))
      .catch(() => setUrl(""));
  }, [company.logoPresent]);
  const choose = (file?: File) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      setMessage("Choose an image smaller than 2 MB.");
      return;
    }
    setSource(URL.createObjectURL(file));
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };
  const upload = async () => {
    if (!source || !pixels) return;
    try {
      setMessage("Cropping and uploading…");
      const file = await cropLogo(source, pixels, shape);
      const updated = await api.uploadCompanyLogo(file, shape);
      setUrl(URL.createObjectURL(file));
      changed(updated);
      setSource("");
      setEditing(false);
      setMessage("Logo and shape updated.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not upload logo");
    }
  };
  return (
    <>
    <section className="settings-card logo-panel">
      <div className="brand-preview-card">
        <div className={`logo-preview ${company.logoShape?.toLowerCase()}`}>
        {url ? (
          <img src={url} alt={`${company.name} logo`} />
        ) : (
          <span>{company.name.slice(0, 2).toUpperCase()}</span>
        )}
        </div>
        <div className="brand-preview-copy"><span>BRAND MARK</span><strong>{company.name}</strong><small>{company.logoPresent ? `${company.logoShape === "ROUND" ? "Round" : "Square"} logo · Ready for invoices` : "Initials placeholder · Add your company logo"}</small></div>
      </div>
      <div className="brand-panel-action">
        <button className="secondary" onClick={() => { setMessage(""); setEditing(true); }}><Pencil /> Edit brand mark</button>
        {message && <small>{message}</small>}
      </div>
    </section>
    {editing && <div className="modal brand-edit-modal"><div className="sheet brand-edit-sheet">
      <div className="sheet-head"><div><span className="eyebrow">BRAND MARK</span><h2>Make your logo look its best</h2><p>Use a PNG, JPG or WebP image up to 2 MB.</p></div><button className="icon-btn" onClick={() => setEditing(false)}><X /></button></div>
      <div className="brand-edit-preview"><div className={`logo-preview ${company.logoShape?.toLowerCase()}`}>{url ? <img src={url} alt={`${company.name} logo`} /> : <span>{company.name.slice(0,2).toUpperCase()}</span>}</div><div><span>CURRENT BRAND MARK</span><strong>{company.name}</strong><small>{company.logoPresent ? `${company.logoShape === "ROUND" ? "Round" : "Square"} presentation` : "No logo uploaded yet"}</small></div></div>
      {message && <p className="brand-edit-message">{message}</p>}
      <div className="brand-edit-actions">
        <label className="primary upload-button"><Pencil />{company.logoPresent ? "Choose replacement" : "Choose logo"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => choose(e.target.files?.[0])}/></label>
        {company.logoPresent && <button className="danger-text" onClick={() => setConfirmRemove(true)}>Remove logo</button>}
      </div>
    </div></div>}
    {confirmRemove && <ConfirmDialog title="Remove company logo?" message="Your logo will be removed from invoice previews and prints. Your company initials will be used instead." confirmLabel="Remove logo" busy={removing} onCancel={() => setConfirmRemove(false)} onConfirm={async()=>{try{setRemoving(true);await api.removeCompanyLogo();setUrl("");changed({...company,logoPresent:false});setMessage("Logo removed. Your initials will be used instead.");setConfirmRemove(false)}catch(error){setMessage(error instanceof Error?error.message:"Could not remove logo")}finally{setRemoving(false)}}}/>}
    {source&&<div className="modal crop-modal"><div className="sheet crop-sheet"><div className="sheet-head"><div><span className="eyebrow">POSITION YOUR LOGO</span><h2>Crop and preview</h2></div><button className="icon-btn"onClick={()=>setSource("")}><X/></button></div><div className={`crop-stage ${shape.toLowerCase()}`}><Cropper image={source}crop={crop}zoom={zoom}aspect={1}cropShape={shape==='ROUND'?'round':'rect'}showGrid={shape==='SQUARE'}onCropChange={setCrop}onZoomChange={setZoom}onCropComplete={(_,area)=>setPixels(area)}/></div><div className="crop-controls"><label>Zoom<input type="range"min="1"max="3"step=".05"value={zoom}onChange={e=>setZoom(Number(e.target.value))}/></label><div className="shape-choice"><button className={shape==='SQUARE'?'active':''}onClick={()=>setShape('SQUARE')}><span className="shape-square"/>Square</button><button className={shape==='ROUND'?'active':''}onClick={()=>setShape('ROUND')}><span className="shape-round"/>Round</button></div></div><div className="crop-preview-row"><span>It will appear like this:</span><div className={`crop-mini ${shape.toLowerCase()}`}><img src={source}/></div></div><div className="sheet-actions"><button className="secondary"onClick={()=>setSource("")}>Cancel</button><button className="primary"onClick={upload}>Use this logo</button></div></div></div>}
    </>
  );
}

async function cropLogo(source:string,area:Area,shape:"ROUND"|"SQUARE"){const image=new Image();image.src=source;await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error("Could not read image"))});const size=600,canvas=document.createElement("canvas");canvas.width=size;canvas.height=size;const context=canvas.getContext("2d")!;if(shape==="ROUND"){context.beginPath();context.arc(size/2,size/2,size/2,0,Math.PI*2);context.clip()}context.drawImage(image,area.x,area.y,area.width,area.height,0,0,size,size);const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("Could not crop image")),"image/png",.92));return new File([blob],"company-logo.png",{type:"image/png"})}

function PasswordSettings({ currentUser }: { currentUser: User }) {
  const [open, setOpen] = useState(false),
    [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [complete, setComplete] = useState(false);
  const save = async () => {
    if (form.newPassword !== form.confirmPassword) { setError("New passwords do not match"); return; }
    try { setBusy(true); setError(""); await api.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword }); authStore.clear(); setComplete(true); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update password"); }
    finally { setBusy(false); }
  };
  const signInAgain = () => { authStore.clear(); window.dispatchEvent(new Event("invoicezen:unauthorized")); };
  return <section className="settings-card password-card"><div className="password-card-icon"><KeyRound /></div><div><span className="eyebrow">ACCOUNT SECURITY</span><h3>Your password</h3><p>Signed in as {currentUser.email}. Use your current or temporary password to choose a private password.</p></div><button className="secondary" onClick={() => { setOpen(true); setError(""); }}><KeyRound /> Change password</button>
    {open && <div className="modal"><div className="sheet password-sheet">{complete ? <div className="password-success"><div className="confirm-icon secure"><Check /></div><span className="eyebrow">PASSWORD UPDATED</span><h2>Your new password is ready</h2><p>For security, all existing sessions have been signed out. Sign in again with your new password.</p><button className="primary" onClick={signInAgain}>Continue to sign in</button></div> : <><div className="sheet-head"><div><span className="eyebrow">ACCOUNT SECURITY</span><h2>Choose a new password</h2><p>You’ll be asked to sign in again after this change.</p></div><button className="icon-btn" onClick={() => setOpen(false)}><X /></button></div><div className="password-fields"><label>Current or temporary password<input autoFocus type="password" autoComplete="current-password" value={form.currentPassword} onChange={(event) => setForm({...form,currentPassword:event.target.value})} /></label><label>New password<input type="password" minLength={12} maxLength={128} autoComplete="new-password" value={form.newPassword} onChange={(event) => setForm({...form,newPassword:event.target.value})} placeholder="At least 12 characters" /></label><label>Confirm new password<input type="password" minLength={12} maxLength={128} autoComplete="new-password" value={form.confirmPassword} onChange={(event) => setForm({...form,confirmPassword:event.target.value})} /></label></div>{error && <p className="form-error">{error}</p>}<div className="sheet-actions"><button className="secondary" disabled={busy} onClick={() => setOpen(false)}>Cancel</button><button className="primary" disabled={busy || !form.currentPassword || form.newPassword.length < 12 || !form.confirmPassword} onClick={save}>{busy ? "Updating…" : "Update password"}</button></div></>}</div></div>}
  </section>;
}

function TeamSettings({ currentUser }: { currentUser: User }) {
  const [members, setMembers] = useState<TeamUser[]>([]),
    [adding, setAdding] = useState(false),
    [pendingRemoval, setPendingRemoval] = useState<TeamUser | null>(null),
    [pendingDeactivation, setPendingDeactivation] = useState<TeamUser | null>(null),
    [menuFor, setMenuFor] = useState<string | null>(null),
    [editingMember, setEditingMember] = useState<TeamUser | null>(null),
    [editForm, setEditForm] = useState({ fullName: "", email: "", phone: "" }),
    [removing, setRemoving] = useState(false),
    [addingBusy, setAddingBusy] = useState(false),
    [addError, setAddError] = useState(""),
    [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "", role: "USER" as TeamUser["role"] }),
    [message, setMessage] = useState("");
  const isAdmin = currentUser.role === "ADMIN";
  const loadTeam = useCallback(() => api.team().then(setMembers).catch((error) => setMessage(error instanceof Error ? error.message : "Could not load team")), []);
  useEffect(() => { loadTeam(); }, [loadTeam]);
  const add = async () => {
    try {
      setAddingBusy(true);
      setAddError("");
      await api.addTeamUser(form);
      setForm({ fullName: "", email: "", phone: "", password: "", role: "USER" });
      setAdding(false);
      setMessage("Team member added. They can sign in with the password you set.");
      loadTeam();
    } catch (error) {
      setAddError(error instanceof Error ? error.message : "Could not add user");
    } finally {
      setAddingBusy(false);
    }
  };
  const changeRole = async (member: TeamUser, role: TeamUser["role"]) => {
    try { setMessage(""); await api.setTeamRole(member.id, role); loadTeam(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not change role"); }
  };
  const remove = async (member: TeamUser) => {
    try { setRemoving(true); setMessage(""); await api.removeTeamUser(member.id); setPendingRemoval(null); loadTeam(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not remove user"); }
    finally { setRemoving(false); }
  };
  const changeStatus = async (member: TeamUser, active: boolean) => {
    try { setRemoving(true); setMessage(""); await api.setTeamStatus(member.id, active); setPendingDeactivation(null); setMessage(`${member.fullName} is now ${active ? "active" : "inactive"}.`); loadTeam(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not change user status"); }
    finally { setRemoving(false); }
  };
  const openEditor = (member: TeamUser) => { setMenuFor(null); setEditingMember(member); setEditForm({ fullName: member.fullName, email: member.email, phone: member.phone || "" }); setMessage(""); };
  const saveMember = async () => {
    if (!editingMember) return;
    try { setRemoving(true); setMessage(""); await api.updateTeamUser(editingMember.id, editForm); setEditingMember(null); setMessage("User details updated."); loadTeam(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not update user"); }
    finally { setRemoving(false); }
  };
  return <section className="settings-card team-card">
    <div className="team-heading"><div><span className="eyebrow">ACCESS CONTROL</span><h3>Company team</h3><p>Everyone here shares this company’s clients and invoices.</p></div>{isAdmin && <button className="primary" onClick={() => { setAddError(""); setAdding(true); }}><UserPlus /> Add user</button>}</div>
    {message && <p className="team-message">{message}</p>}
    <div className="team-list">{members.map((member) => <div className="team-member" key={member.id}>
      <div className="team-avatar">{member.fullName.split(" ").map((part) => part[0]).join("").slice(0,2).toUpperCase()}</div>
      <div className="team-person"><strong>{member.fullName}{member.id === currentUser.id && <small> You</small>}</strong><span><Mail />{member.email}</span>{member.phone && <a href={`tel:${member.phone}`}><Phone />{member.phone}</a>}<time dateTime={member.createdAt}>Joined {shortDate(member.createdAt)}</time></div>
      <div className="team-badges"><div className={`role-pill ${member.role.toLowerCase()}`}><ShieldCheck />{member.role === "ADMIN" ? "Admin" : "General user"}</div><div className={`access-pill ${member.active ? "active" : "inactive"}`}>{member.active ? <UserCheck /> : <UserX />}{member.active ? "Active" : "Inactive"}</div></div>
      {isAdmin && <div className="team-menu-wrap"><button className="icon-btn team-menu-trigger" aria-label={`Manage ${member.fullName}`} onClick={() => setMenuFor(menuFor === member.id ? null : member.id)}><MoreVertical /></button>{menuFor === member.id && <div className="team-action-menu"><button onClick={() => openEditor(member)}><Pencil />Edit user details</button>{member.id !== currentUser.id && <><button onClick={() => { setMenuFor(null); changeRole(member, member.role === "ADMIN" ? "USER" : "ADMIN"); }}><ShieldCheck />{member.role === "ADMIN" ? "Make general user" : "Make admin"}</button><button onClick={() => { setMenuFor(null); member.active ? setPendingDeactivation(member) : changeStatus(member,true); }}>{member.active ? <UserX /> : <UserCheck />}{member.active ? "Deactivate user" : "Activate user"}</button><span /><button className="danger" onClick={() => { setMenuFor(null); setPendingRemoval(member); }}><Trash2 />Delete user</button></>}</div>}</div>}
    </div>)}</div>
    {!isAdmin && <p className="team-readonly">Only company admins can add, remove, or change user roles.</p>}
    {adding && <div className="modal"><div className="sheet team-add-sheet"><div className="sheet-head"><div><span className="eyebrow">NEW TEAM MEMBER</span><h2>Add someone to your company</h2><p>They’ll get access to this company’s clients and invoices.</p></div><button className="icon-btn" disabled={addingBusy} onClick={() => { setAddError(""); setAdding(false); }}><X /></button></div><div className="form-grid"><label>Full name<input autoFocus value={form.fullName} onChange={(event) => setForm({...form,fullName:event.target.value})} /></label><label>Email address<input type="email" value={form.email} onChange={(event) => setForm({...form,email:event.target.value})} /></label><label>Phone number<input type="tel" value={form.phone} onChange={(event) => setForm({...form,phone:event.target.value})} placeholder="e.g. +27 82 555 0101" /></label><label>Role<select value={form.role} onChange={(event) => setForm({...form,role:event.target.value as TeamUser["role"]})}><option value="USER">General user</option><option value="ADMIN">Admin</option></select></label><label>Temporary password<input type="password" minLength={12} maxLength={128} value={form.password} onChange={(event) => setForm({...form,password:event.target.value})} placeholder="At least 12 characters" /><small>The user will replace this temporary password after signing in.</small></label></div><div className="role-guidance"><ShieldCheck /><span><strong>{form.role === "ADMIN" ? "Admin access" : "General access"}</strong>{form.role === "ADMIN" ? "Can add, remove, and change roles for company users." : "Can work with company data, but cannot manage team access."}</span></div>{addError && <div className="form-error team-add-error" role="alert">{addError}</div>}<div className="sheet-actions"><button className="secondary" disabled={addingBusy} onClick={() => { setAddError(""); setAdding(false); }}>Cancel</button><button className="primary" disabled={addingBusy || !form.fullName || !form.email || form.password.length < 12} onClick={add}>{addingBusy ? "Adding…" : "Add team member"}</button></div></div></div>}
    {editingMember && <div className="modal"><div className="sheet team-edit-sheet"><div className="sheet-head"><div><span className="eyebrow">EDIT USER</span><h2>Update user details</h2><p>Changes will apply to this company account immediately.</p></div><button className="icon-btn" onClick={() => setEditingMember(null)}><X /></button></div><div className="form-grid"><label>Full name<input autoFocus value={editForm.fullName} onChange={(event) => setEditForm({...editForm,fullName:event.target.value})} /></label><label>Email address<input type="email" value={editForm.email} onChange={(event) => setEditForm({...editForm,email:event.target.value})} /></label><label className="full">Phone number<input type="tel" value={editForm.phone} onChange={(event) => setEditForm({...editForm,phone:event.target.value})} placeholder="e.g. +27 82 555 0101" /></label></div><div className="sheet-actions"><button className="secondary" disabled={removing} onClick={() => setEditingMember(null)}>Cancel</button><button className="primary" disabled={removing || !editForm.fullName || !editForm.email} onClick={saveMember}>{removing ? "Saving…" : "Save changes"}</button></div></div></div>}
    {pendingRemoval && <ConfirmDialog title={`Remove ${pendingRemoval.fullName}?`} message="They will immediately lose access to this company, its clients, and its invoices. This action cannot be undone." confirmLabel="Remove user" busy={removing} onCancel={() => setPendingRemoval(null)} onConfirm={() => remove(pendingRemoval)} />}
    {pendingDeactivation && <ConfirmDialog title={`Deactivate ${pendingDeactivation.fullName}?`} message="They will be signed out immediately and will not be able to sign in again until an admin reactivates their account." confirmLabel="Deactivate user" busy={removing} onCancel={() => setPendingDeactivation(null)} onConfirm={() => changeStatus(pendingDeactivation,false)} />}
  </section>;
}

function CompanyLogo({ company, showFallback = true, placement = "invoice" }: { company: Company; showFallback?: boolean; placement?: "invoice" | "sidebar" }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!company.logoPresent) return;
    let objectUrl = "";
    api.companyLogo().then((blob) => {
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [company]);
  if (!showFallback && (!company.logoPresent || !url)) return null;
  return (
    <div className={`${placement === "sidebar" ? "sidebar-company-logo" : "invoice-logo"} ${url ? "has-image" : ""} ${company.logoShape?.toLowerCase()}`}>
      {url ? (
        <img src={url} alt={`${company.name} logo`} />
      ) : (
        company.name.slice(0, 2).toUpperCase()
      )}
    </div>
  );
}

function InvoiceSnapshotLogo({ invoice }: { invoice: Invoice }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let objectUrl = "";
    fetch(api.invoiceLogoUrl(invoice.id), { credentials: "same-origin" })
      .then((response) => response.ok && response.status !== 204 ? response.blob() : undefined)
      .then((blob) => {
        if (blob?.size) {
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
        }
      })
      .catch(() => setUrl(""));
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [invoice.id]);
  if (!url) return null;
  return <div className={`invoice-logo has-image ${invoice.business.logoShape?.toLowerCase() || "square"}`}><img src={url} alt={`${invoice.business.name} logo`} /></div>;
}
function ClientComposer({
  client,
  close,
  saved,
}: {
  client?: Client;
  close: () => void;
  saved: () => void;
}) {
  const [form, setForm] = useState({
      name: client?.name || "",
      companyName: client?.companyName || "",
      email: client?.email || "",
      phone: client?.phone || "",
      address: client?.address || "",
      taxNumber: client?.taxNumber || "",
    }),
    [error, setError] = useState("");
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });
  return (
    <div className="modal">
      <div className="sheet form-modal-sheet client-builder">
        <ModalHeader
          eyebrow={client ? "EDIT CLIENT" : "NEW CLIENT"}
          title={client ? "Update client details" : "Who are you billing?"}
          close={<button className="icon-btn" onClick={close}><X /></button>}
        />
        <div className="form-grid">
          <label>
            Contact name
            <input
              autoFocus
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
            />
          </label>
          <label>
            Company
            <input
              value={form.companyName}
              onChange={(e) => set("companyName", e.target.value)}
            />
          </label>
          <label>
            Email
            <input
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
            />
          </label>
          <label>
            Phone
            <input
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          </label>
          <label className="full">
            Billing address
            <textarea
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
            />
          </label>
          <label className="full">
            Tax / VAT number
            <input value={form.taxNumber} onChange={(e) => set("taxNumber", e.target.value)} />
          </label>
        </div>
        {error && <p className="form-error">{error}</p>}
        <ModalActions>
          <button className="secondary" onClick={close}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={!form.name}
            onClick={async () => {
              try {
                if (client) await api.updateClient(client.id, form);
                else await api.saveClient(form);
                saved();
              } catch (e) {
                setError(e instanceof Error ? e.message : "Could not save");
              }
            }}
          >
            {client ? "Save changes" : "Save client"}
          </button>
        </ModalActions>
      </div>
    </div>
  );
}

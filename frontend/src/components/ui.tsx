import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

const classes = (...values: Array<string | false | null | undefined>) => values.filter(Boolean).join(" ");

export function Button({ variant = "primary", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "text" | "icon" | "danger" }) {
  const variantClass = variant === "text" ? "text-btn" : variant === "icon" ? "icon-btn" : variant === "danger" ? "danger-button" : variant;
  return <button className={classes(variantClass, className)} {...props} />;
}

export function PageContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={classes("content", className)} {...props} />;
}

export function PageIntro({ description, action }: { description: string; action?: ReactNode }) {
  return <div className="page-intro"><p>{description}</p>{action}</div>;
}

export function SettingsIntro({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return <section className="settings-intro">{icon}<div><h2>{title}</h2><p>{description}</p></div></section>;
}

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={classes("panel", className)} {...props} />;
}

export function SettingsCard({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return <section className={classes("settings-card", className)}><h3>{title}</h3><div className="form-grid">{children}</div></section>;
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div className="empty">{icon}<h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function StatusBadge({ status, mobile = false, className }: { status: string; mobile?: boolean; className?: string }) {
  return <span className={classes("status", mobile && "mobile-row-status", status.toLowerCase(), className)}>{status.replaceAll("_", " ")}</span>;
}

export function ModalHeader({ eyebrow, title, description, close }: { eyebrow: string; title: string; description?: string; close: ReactNode }) {
  return <div className="sheet-head"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{description && <p>{description}</p>}</div>{close}</div>;
}

export function ModalActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={classes("sheet-actions", className)}>{children}</div>;
}

export function NavigationItem({ active, icon, label, count, onClick }: { active: boolean; icon: ReactNode; label: string; count?: number; onClick: () => void }) {
  return <button className={active ? "active" : ""} onClick={onClick}>{icon}{label}{count !== undefined && <span className="count">{count}</span>}</button>;
}

export function MetricCard({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: string; note: string; tone: string }) {
  return <article className="metric"><div className={`metric-icon ${tone}`}>{icon}</div><p>{label}</p><strong>{value}</strong><span>{note}</span></article>;
}

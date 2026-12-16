import type { ReactNode } from "react";
import { ArrowUpRight, Layers3, RotateCw } from "lucide-react";
export function Brand() {
  return (
    <div className="brand">
      <i>
        <Layers3 size={26} />
      </i>
      FinCore<span>®</span>
    </div>
  );
}
export function ErrorBox({
  error,
  again,
}: {
  error: unknown;
  again?: () => void;
}) {
  return (
    <div role="alert" className="error">
      {error instanceof Error
        ? error.message
        : "No se pudieron cargar los datos."}{" "}
      {again && (
        <button onClick={again}>
          <RotateCw size={14} /> Reintentar
        </button>
      )}
    </div>
  );
}
export function Loading() {
  return <div role="status" aria-label="Cargando" className="skeleton" />;
}
export function Hero({
  eyebrow,
  title,
  detail,
  children,
}: {
  eyebrow: string;
  title: string;
  detail?: string;
  children?: ReactNode;
}) {
  return (
    <header className="heading">
      <div>
        <small>{eyebrow}</small>
        <h1>{title}</h1>
        {detail && <p>{detail}</p>}
      </div>
      {children}
    </header>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <ArrowUpRight size={22} />
      <p>{children}</p>
    </div>
  );
}

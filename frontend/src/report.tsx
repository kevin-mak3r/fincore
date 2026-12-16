import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Printer } from "lucide-react";
import { api, money } from "./api";
import { useAccounts, AccountSelect } from "./accounts";
import { Hero, Loading, ErrorBox, Empty } from "./ui";
type Summary = {
  incoming: string;
  outgoing: string;
  incomingCount: number;
  outgoingCount: number;
};
const iso = (d: Date) => d.toISOString().slice(0, 10);
export function Report() {
  const accounts = useAccounts(),
    [selected, setSelected] = useState(""),
    account =
      accounts.data?.find((a) => a.id === selected) || accounts.data?.[0];
  const [range, setRange] = useState(() => {
      const today = new Date();
      return {
        from: iso(
          new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)),
        ),
        to: iso(today),
      };
    }),
    [draft, setDraft] = useState(range);
  const summary = useQuery({
    queryKey: ["report", account?.id, range],
    enabled: !!account,
    queryFn: () =>
      api<Summary>(
        "/accounts/" + account!.id + "/report?" + new URLSearchParams(range),
      ),
  });
  return (
    <>
      <Hero
        eyebrow="ANÁLISIS FINANCIERO"
        title="Reporte de transferencias"
        detail="Totales de las transferencias registradas en el período seleccionado (UTC)."
      />
      {accounts.isLoading ? (
        <Loading />
      ) : accounts.isError ? (
        <ErrorBox error={accounts.error} />
      ) : !account ? (
        <Empty>Abre una cuenta para consultar sus reportes.</Empty>
      ) : (
        <section className="panel">
          <div className="filters report-filters">
            <AccountSelect
              items={accounts.data || []}
              value={account.id}
              onChange={setSelected}
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setRange(draft);
              }}
            >
              <label>
                Desde
                <input
                  type="date"
                  value={draft.from}
                  required
                  max={draft.to}
                  onChange={(e) => setDraft({ ...draft, from: e.target.value })}
                />
              </label>
              <label>
                Hasta
                <input
                  type="date"
                  value={draft.to}
                  required
                  min={draft.from}
                  onChange={(e) => setDraft({ ...draft, to: e.target.value })}
                />
              </label>
              <button className="primary">Consultar</button>
            </form>
          </div>
          <div className="pills periods">
            {[7, 30, 90].map((days) => {
              const today = new Date();
              const next = {
                to: iso(today),
                from: iso(new Date(today.getTime() - (days - 1) * 86400000)),
              };
              return (
                <button
                  key={days}
                  aria-pressed={
                    range.from === next.from && range.to === next.to
                  }
                  onClick={() => {
                    setRange(next);
                    setDraft(next);
                  }}
                >
                  Últimos {days} días
                </button>
              );
            })}
          </div>
          <div className="report-title">
            <small>PERÍODO CONTABLE · UTC</small>
            <h2>{account.name}</h2>
            <p className="muted">
              {range.from} — {range.to}
            </p>
          </div>
          {summary.isLoading ? (
            <Loading />
          ) : summary.isError ? (
            <ErrorBox error={summary.error} again={() => summary.refetch()} />
          ) : (
            summary.data && (
              <>
                <div className="report-grid">
                  {[
                    {
                      name: "Recibido",
                      value: summary.data.incoming,
                      count: summary.data.incomingCount,
                      Icon: ArrowDownLeft,
                    },
                    {
                      name: "Enviado",
                      value: summary.data.outgoing,
                      count: summary.data.outgoingCount,
                      Icon: ArrowUpRight,
                    },
                  ].map(({ name, value, count, Icon }) => (
                    <article className="report-card" key={name}>
                      <span>
                        <Icon size={18} />
                        {name}
                      </span>
                      <h2>{money(value, account.currency)}</h2>
                      <p>
                        {count}{" "}
                        {count === 1 ? "transferencia" : "transferencias"}
                      </p>
                    </article>
                  ))}
                </div>
                <div className="report-mix">
                  <b>Distribución por número de operaciones</b>
                  <p>
                    {summary.data.incomingCount} recibidas ·{" "}
                    {summary.data.outgoingCount} enviadas
                  </p>
                  {summary.data.incomingCount + summary.data.outgoingCount >
                    0 && (
                    <div className="split" aria-hidden="true">
                      <i style={{ flex: summary.data.incomingCount }} />
                      <i style={{ flex: summary.data.outgoingCount }} />
                    </div>
                  )}
                </div>
                <button
                  className="secondary print-button"
                  onClick={() => window.print()}
                >
                  <Printer size={16} />
                  Imprimir reporte
                </button>
              </>
            )
          )}
        </section>
      )}
    </>
  );
}

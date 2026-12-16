import { HiddenBalances } from "./privacy";
import { useContext, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  useNavigate,
  Link,
  useSearchParams,
  useParams,
} from "react-router-dom";
import {
  BarChart,
  CartesianGrid,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import {
  demo,
  api,
  date,
  money,
  type Account,
  type Page,
  type Transfer,
  type User,
} from "./api";
import { Hero, ErrorBox, Loading, Empty } from "./ui";
export const useAccounts = () =>
  useQuery({
    queryKey: ["accounts"],
    queryFn: () => api<Account[]>("/accounts"),
  });
function useMovements(id: string, page = 0, q = "", size = 20) {
  return useQuery({
    queryKey: ["movements", id, page, q, size],
    enabled: !!id,
    queryFn: () =>
      api<Page>(
        "/accounts/" +
          encodeURIComponent(id) +
          "/movements?" +
          new URLSearchParams({ page: String(page), size: String(size), q }),
      ),
  });
}
export function AccountSelect({
  items,
  value,
  onChange,
}: {
  items: Account[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <label>
      Cuenta
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {items.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name} · {x.currency} · {x.id.slice(-6)}
          </option>
        ))}
      </select>
    </label>
  );
}
function Card({ account }: { account: Account }) {
  return (
    <article className="bankcard">
      <div className="card-pattern" aria-hidden="true" />
      <div className="cardtop">
        <span>
          <Wallet size={17} />
          {account.name}
        </span>
        <strong>{account.currency}</strong>
      </div>
      <div className="cardbalance">
        <small>SALDO DISPONIBLE</small>
        <h2>
          {useContext(HiddenBalances)
            ? "••••••"
            : money(account.balance, account.currency)}
        </h2>
      </div>
      <div className="cardfoot">
        <code>•••• &nbsp; {account.id.slice(-6).toUpperCase()}</code>
        <CreditCard size={24} />
      </div>
    </article>
  );
}
function Rows({ rows, account }: { rows: Transfer[]; account: Account }) {
  return rows.length ? (
    <div className="rows">
      {rows.map((t) => {
        const out = t.sourceId === account.id;
        return (
          <Link
            className="row"
            to={"/movimientos/" + t.id + "?cuenta=" + account.id}
            key={t.id}
          >
            <span className={"arrow " + (out ? "out" : "in")}>
              {out ? <ArrowUpRight size={19} /> : <ArrowDownLeft size={19} />}
            </span>
            <span className="rowtext">
              <b>{out ? "Transferencia enviada" : "Transferencia recibida"}</b>
              <small>{date(t.createdAt)}</small>
            </span>
            <strong className={out ? "" : "positive"}>
              {out ? "−" : "+"}
              {money(t.amount, account.currency)}
            </strong>
            <ChevronRight size={14} />
          </Link>
        );
      })}
    </div>
  ) : (
    <Empty>Esta cuenta aún no registra movimientos para la consulta.</Empty>
  );
}
export function Dashboard({ user }: { user: User }) {
  const accounts = useAccounts(),
    [selected, setSelected] = useState(""),
    items = accounts.data || [],
    account = items.find((a) => a.id === selected) || items[0];
  const recent = useMovements(account?.id || "", 0, "", 20);
  const [daily, setDaily] = useState(false);
  const transfers = [...(recent.data?.items || [])].reverse();
  const chart = transfers.reduce<
    { day: string; entradas: number; salidas: number; when: string }[]
  >((bins, t, index) => {
    const when = date(t.createdAt);
    const day = daily ? t.createdAt.slice(0, 10) : String(index + 1);
    let bin = daily ? bins.find((item) => item.day === day) : undefined;
    if (!bin) {
      bin = { day, entradas: 0, salidas: 0, when };
      bins.push(bin);
    }
    bin[t.sourceId === account?.id ? "salidas" : "entradas"] += daily
      ? 1
      : Number(t.amount);
    return bins;
  }, []);
  return (
    <>
      <Hero
        eyebrow="VISTA GENERAL"
        title="Resumen financiero"
        detail={
          "Hola, " + user.displayName + ". Consulta el estado de tus cuentas."
        }
      >
        <Link className="primary" to="/transferencias">
          <ArrowUpRight size={17} />
          Transferir
        </Link>
      </Hero>
      {accounts.isLoading ? (
        <Loading />
      ) : accounts.isError ? (
        <ErrorBox error={accounts.error} again={() => accounts.refetch()} />
      ) : !account ? (
        <section className="panel">
          <Empty>Abre tu primera cuenta para empezar.</Empty>
          <Link className="link" to="/cuentas">
            Crear cuenta →
          </Link>
        </section>
      ) : (
        <>
          <div className="dashboard-grid">
            <section className="panel">
              <div className="panel-heading">
                <h2>Mi cuenta</h2>
                <Link to="/cuentas">
                  Ver cuentas <ArrowRight size={15} />
                </Link>
              </div>
              <Card account={account} />
              {items.length > 1 && (
                <AccountSelect
                  items={items}
                  value={account.id}
                  onChange={setSelected}
                />
              )}
            </section>
            <section className="panel">
              <div className="panel-heading">
                <h2>Actividad de la cuenta</h2>
              </div>
              <p className="muted">
                {daily
                  ? "Operaciones por día · UTC"
                  : "Importes en " +
                    account.currency +
                    " · de anterior a reciente"}{" "}
                · {transfers.length} de hasta 20
              </p>
              {recent.isLoading ? (
                <Loading />
              ) : recent.isError ? (
                <ErrorBox error={recent.error} />
              ) : chart.length ? (
                <>
                  <div className="pills">
                    <button
                      aria-pressed={!daily}
                      onClick={() => setDaily(false)}
                    >
                      Importes
                    </button>
                    <button aria-pressed={daily} onClick={() => setDaily(true)}>
                      Por día
                    </button>
                  </div>
                  <div className="chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chart} barGap={3}>
                        <CartesianGrid
                          vertical={false}
                          stroke="var(--line)"
                          strokeDasharray="4 4"
                        />
                        <XAxis
                          dataKey="day"
                          tickFormatter={(v: string) =>
                            daily ? v.slice(5) : v
                          }
                          stroke="var(--muted)"
                          tickLine={false}
                          axisLine={false}
                          fontSize={11}
                        />
                        <YAxis
                          allowDecimals={false}
                          stroke="var(--muted)"
                          axisLine={false}
                          tickLine={false}
                          width={42}
                          tickFormatter={(v: number) =>
                            Intl.NumberFormat("es-PE", {
                              notation: "compact",
                            }).format(v)
                          }
                        />
                        <Tooltip
                          labelFormatter={(value) =>
                            daily ? value : chart[Number(value) - 1]?.when
                          }
                          formatter={(v) =>
                            daily
                              ? String(v)
                              : Number(v).toLocaleString("es-PE", {
                                  style: "currency",
                                  currency: account.currency,
                                })
                          }
                          contentStyle={{
                            background: "#1d2a24",
                            border: "1px solid #405347",
                            color: "#fff",
                          }}
                          cursor={{ fill: "#27372f" }}
                        />
                        <Bar
                          isAnimationActive={false}
                          stackId={daily ? undefined : "importe"}
                          maxBarSize={36}
                          dataKey="entradas"
                          name="Recibidas"
                          fill="var(--inflow)"
                          radius={[3, 3, 0, 0]}
                        />
                        <Bar
                          isAnimationActive={false}
                          stackId={daily ? undefined : "importe"}
                          maxBarSize={36}
                          dataKey="salidas"
                          name="Enviadas"
                          fill="var(--outflow)"
                          radius={[3, 3, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="legend">
                    <i />
                    Recibidas <i />
                    Enviadas
                  </div>
                </>
              ) : (
                <Empty>
                  El gráfico se actualizará con tu primera transferencia.
                </Empty>
              )}
            </section>
          </div>
          <section className="panel">
            <div className="panel-heading">
              <h2>Movimientos recientes</h2>
              <Link to={"/movimientos?cuenta=" + account.id}>
                Ver historial <ArrowRight size={15} />
              </Link>
            </div>
            {recent.isLoading ? (
              <Loading />
            ) : recent.isError ? (
              <ErrorBox error={recent.error} />
            ) : (
              <Rows
                rows={recent.data?.items.slice(0, 5) || []}
                account={account}
              />
            )}
          </section>
        </>
      )}
    </>
  );
}
export function Accounts() {
  const query = useAccounts(),
    client = useQueryClient(),
    [name, setName] = useState(""),
    [currency, setCurrency] = useState("PEN");
  const create = useMutation({
    mutationFn: () =>
      api<Account>("/accounts", "POST", { name: name.trim(), currency }),
    onSuccess: () => {
      setName("");
      client.invalidateQueries({ queryKey: ["accounts"] });
    },
  });
  return (
    <>
      <Hero
        eyebrow="BANCA PERSONAL"
        title="Mis cuentas"
        detail="Consulta tu saldo y comparte el identificador de destino."
      />
      <div className="accounts-grid">
        {query.isLoading ? (
          <Loading />
        ) : query.isError ? (
          <ErrorBox error={query.error} />
        ) : (
          query.data?.map((a) => (
            <section className="panel" key={a.id}>
              <Card account={a} />
              <small>IDENTIFICADOR PARA TRANSFERENCIAS</small>
              <code className="accountid">{a.id}</code>
              <Link className="link" to={"/movimientos?cuenta=" + a.id}>
                Consultar movimientos <ArrowRight size={15} />
              </Link>
            </section>
          ))
        )}
      </div>
      <section className="panel form-panel">
        <h2>Abrir cuenta ficticia</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <label>
            Nombre de la cuenta
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="Por ejemplo, Ahorros"
            />
          </label>
          <label>
            Moneda
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {["PEN"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {create.isError && <ErrorBox error={create.error} />}{" "}
          {create.isSuccess && (
            <p role="status" className="positive">
              Cuenta creada.
            </p>
          )}
          <button
            disabled={create.isPending || !name.trim()}
            className="primary"
          >
            <Plus size={16} />
            Crear cuenta
          </button>
        </form>
      </section>
    </>
  );
}
export function History() {
  const query = useAccounts(),
    [params, setParams] = useSearchParams(),
    id = params.get("cuenta") || query.data?.[0]?.id || "",
    account = query.data?.find((a) => a.id === id),
    page = Math.max(0, Number(params.get("pagina")) || 0),
    q = params.get("q") || "",
    [draft, setDraft] = useState(q),
    result = useMovements(account?.id || "", page, q);
  return (
    <>
      <Hero
        eyebrow="OPERACIONES"
        title="Historial de movimientos"
        detail="Filtra las transferencias y descarga un extracto de la cuenta."
      />
      {query.isLoading ? (
        <Loading />
      ) : query.isError ? (
        <ErrorBox error={query.error} />
      ) : (
        <section className="panel">
          <div className="filters">
            <AccountSelect
              items={query.data || []}
              value={id}
              onChange={(value) => setParams({ cuenta: value })}
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setParams({ cuenta: id, q: draft.trim() });
              }}
            >
              <label>
                Buscar movimiento
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Identificador"
                />
              </label>
              <button aria-label="Aplicar búsqueda" className="secondary">
                <Search size={18} />
              </button>
            </form>
            {account && (
              <a
                className="secondary"
                href={
                  demo
                    ? demo.statement(id)
                    : "/api/accounts/" + id + "/statement"
                }
                download={demo ? "fincore-demo.csv" : true}
              >
                <Download size={16} />
                Extracto CSV
              </a>
            )}
          </div>
          {!account ? (
            <Empty>Selecciona una de tus cuentas.</Empty>
          ) : result.isLoading ? (
            <Loading />
          ) : result.isError ? (
            <ErrorBox error={result.error} again={() => result.refetch()} />
          ) : (
            <>
              <Rows account={account} rows={result.data?.items || []} />
              <div className="pager">
                <button
                  aria-label="Página anterior"
                  disabled={!page}
                  onClick={() =>
                    setParams({ cuenta: id, q, pagina: String(page - 1) })
                  }
                >
                  <ChevronLeft />
                </button>
                Página {page + 1}
                <button
                  aria-label="Página siguiente"
                  disabled={!result.data?.hasNext}
                  onClick={() =>
                    setParams({ cuenta: id, q, pagina: String(page + 1) })
                  }
                >
                  <ChevronRight />
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
export function Detail() {
  const { id } = useParams(),
    [params] = useSearchParams(),
    navigate = useNavigate(),
    accounts = useAccounts(),
    detail = useQuery({
      queryKey: ["transfer", id],
      queryFn: () => api<Transfer>("/transfers/" + id),
    }),
    t = detail.data,
    a =
      accounts.data?.find((x) => x.id === params.get("cuenta")) ||
      accounts.data?.find(
        (x) => x.id === t?.sourceId || x.id === t?.destinationId,
      );
  return (
    <>
      <Hero eyebrow="COMPROBANTE" title="Detalle de transferencia" />
      <section className="panel form-panel">
        {detail.isLoading || accounts.isLoading ? (
          <Loading />
        ) : detail.isError || accounts.isError ? (
          <ErrorBox error={detail.error || accounts.error} />
        ) : (
          t && (
            <dl>
              {Object.entries({
                Importe: a ? money(t.amount, a.currency) : t.amount,
                Fecha: date(t.createdAt),
                Origen: t.sourceId,
                Destino: t.destinationId,
                Referencia: t.id,
              }).map(([key, v]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )
        )}
        <button
          className="secondary"
          onClick={() => navigate("/movimientos?cuenta=" + (a?.id || ""))}
        >
          <ArrowLeft size={16} />
          Volver al historial
        </button>
      </section>
    </>
  );
}

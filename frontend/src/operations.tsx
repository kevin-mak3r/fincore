import { HiddenBalances } from "./privacy";
import { useContext, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, CheckCircle2, ShieldCheck, ArrowLeft } from "lucide-react";
import {
  demo,
  api,
  ApiError,
  date,
  money,
  type Transfer,
  type User,
  type EventRow,
} from "./api";
import { useAccounts } from "./accounts";
import { Hero, ErrorBox, Loading, Empty } from "./ui";
const schema = z
  .object({
    sourceId: z.uuid("Selecciona una cuenta."),
    destinationId: z.uuid("Introduce un identificador de destino válido."),
    amount: z
      .string()
      .regex(/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/, "Usa hasta dos decimales.")
      .refine((v) => /[1-9]/.test(v), "El importe debe ser positivo."),
  })
  .refine((v) => v.sourceId !== v.destinationId, {
    path: ["destinationId"],
    message: "Elige una cuenta distinta al origen.",
  });
type Order = z.infer<typeof schema>;
type Pending = { order: Order; key: string; attempted?: boolean };
function prior(key: string): Pending | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(key) || "null");
    if (
      v &&
      schema.safeParse(v.order).success &&
      z.uuid().safeParse(v.key).success
    )
      return v;
  } catch {
    /* El almacenamiento puede estar desactivado. */
  }
  return null;
}
export function Transfers({ user }: { user: User }) {
  const accounts = useAccounts(),
    client = useQueryClient(),
    storage = "fincore:transfer:" + user.id,
    [pending, setPending] = useState<Pending | null>(() =>
      demo ? null : prior(storage),
    ),
    [receipt, setReceipt] = useState<Transfer | null>(null);
  const form = useForm<Order>({
    resolver: zodResolver(schema),
    defaultValues: pending?.order || {
      sourceId: "",
      destinationId: "",
      amount: "",
    },
  });
  const hidden = useContext(HiddenBalances);
  const destination =
    pending?.order.destinationId ?? form.watch("destinationId");
  const own = accounts.data?.find(
    (a) => a.id === destination?.trim().toLowerCase(),
  );
  const selected = accounts.data?.find(
    (a) => a.id === (pending?.order.sourceId || form.watch("sourceId")),
  );
  const otherAccounts = accounts.data?.filter(
    (a) => selected && a.id !== selected.id && a.currency === selected.currency,
  );
  function remember(v: Pending | null) {
    setPending(v);
    if (demo) return;
    try {
      if (v) sessionStorage.setItem(storage, JSON.stringify(v));
      else sessionStorage.removeItem(storage);
    } catch {
      /* Se conserva la clave durante esta sesión de la vista. */
    }
  }
  const send = useMutation({
    retry: false,
    mutationFn: (v: Pending) =>
      api<Transfer>("/transfers", "POST", v.order, v.key),
    onError: (error, instruction) => {
      if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500
      )
        remember({ ...instruction, attempted: false });
    },
    onSuccess: (t) => {
      remember(null);
      setReceipt(t);
      client.invalidateQueries({ queryKey: ["accounts"] });
      client.invalidateQueries({ queryKey: ["movements"] });
      client.invalidateQueries({ queryKey: ["report"] });
    },
  });
  return (
    <>
      <Hero
        eyebrow="OPERACIONES"
        title="Transferir dinero"
        detail="Envía fondos ficticios entre cuentas en la misma moneda."
      />
      <section className="panel form-panel transfer-box">
        {receipt ? (
          <>
            <div className="successicon">
              <CheckCircle2 />
            </div>
            <h2>Transferencia registrada</h2>
            <p className="muted">
              Referencia <code>{receipt.id}</code>
            </p>
            <Link
              className="primary"
              to={"/movimientos/" + receipt.id + "?cuenta=" + receipt.sourceId}
            >
              Ver comprobante <ArrowRight size={16} />
            </Link>
            <button
              className="link"
              onClick={() => {
                setReceipt(null);
                send.reset();
                form.reset();
              }}
            >
              Nueva transferencia
            </button>
          </>
        ) : accounts.isLoading ? (
          <Loading />
        ) : accounts.isError ? (
          <ErrorBox error={accounts.error} />
        ) : !accounts.data?.length ? (
          <Empty>Abre una cuenta para realizar transferencias.</Empty>
        ) : pending ? (
          <>
            <small>PASO 2 DE 2</small>
            <h2>Revisa antes de confirmar</h2>
            <div className="transfer-summary">
              <small>{own ? "ENTRE MIS CUENTAS" : "DESTINO EXTERNO"}</small>
              <h2>
                {money(pending.order.amount, selected?.currency || "PEN")}
              </h2>
              <strong>{own ? own.name : "Titular sin verificar"}</strong>
              <p>
                {own
                  ? "Cuenta propia · " + own.id.slice(-6).toUpperCase()
                  : "Confirma el identificador con la persona destinataria antes de enviar."}
              </p>
            </div>
            <dl>
              {Object.entries({
                Origen: selected?.name || pending.order.sourceId,
                "Cuenta de destino": pending.order.destinationId,
              }).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {send.isError && <ErrorBox error={send.error} />}
            {pending.attempted && !send.isPending && (
              <p className="muted">
                La respuesta está pendiente. Confirma de nuevo para recuperar el
                comprobante con la misma referencia.
              </p>
            )}
            <div className="actions">
              <button
                className="primary"
                disabled={send.isPending}
                onClick={() => {
                  remember({ ...pending, attempted: true });
                  send.mutate(pending);
                }}
              >
                <ShieldCheck size={17} />
                {send.isPending ? "Procesando…" : "Confirmar transferencia"}
              </button>
              <button
                className="secondary"
                disabled={send.isPending || pending.attempted}
                onClick={() => {
                  form.reset(pending.order);
                  remember(null);
                  send.reset();
                }}
              >
                <ArrowLeft size={16} />
                Editar
              </button>
            </div>
          </>
        ) : (
          <>
            <small>PASO 1 DE 2</small>
            <h2>Datos de la transferencia</h2>
            <form
              onSubmit={form.handleSubmit((order) => {
                remember({ order, key: crypto.randomUUID() });
                send.reset();
              })}
            >
              <label>
                Cuenta de origen
                <select {...form.register("sourceId")}>
                  <option value="">Selecciona una cuenta</option>
                  {accounts.data.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ·{" "}
                      {hidden ? a.currency : money(a.balance, a.currency)}
                    </option>
                  ))}
                </select>
                {form.formState.errors.sourceId?.message}
              </label>
              {!!otherAccounts?.length && (
                <div className="destinations">
                  <small>ENVIAR A OTRA CUENTA PROPIA</small>
                  {otherAccounts.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      aria-pressed={own?.id === a.id}
                      onClick={() =>
                        form.setValue("destinationId", a.id, {
                          shouldValidate: true,
                        })
                      }
                    >
                      <span>
                        {a.name} · {a.id.slice(-6).toUpperCase()}
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  ))}
                </div>
              )}
              <label>
                Identificador de destino
                <input
                  {...form.register("destinationId", {
                    setValueAs: (v) => v.trim(),
                  })}
                  autoComplete="off"
                  placeholder="UUID de la cuenta receptora"
                />
                {form.formState.errors.destinationId?.message}
              </label>
              <label>
                Importe {selected && "· " + selected.currency}
                <input
                  {...form.register("amount", {
                    setValueAs: (v) => v.trim().replace(",", "."),
                  })}
                  inputMode="decimal"
                  placeholder="0.00"
                />
                {form.formState.errors.amount?.message}
              </label>
              {selected && !hidden && (
                <p className="muted">
                  Disponible: {money(selected.balance, selected.currency)}
                </p>
              )}
              <button className="primary">
                Revisar transferencia <ArrowRight size={17} />
              </button>
            </form>
          </>
        )}
      </section>
    </>
  );
}
export function Profile({ user }: { user: User }) {
  const [name, setName] = useState(user.displayName),
    client = useQueryClient(),
    save = useMutation({
      mutationFn: () => api<User>("/me", "PATCH", { displayName: name.trim() }),
      onSuccess: (u) => client.setQueryData(["me"], u),
    });
  return (
    <>
      <Hero eyebrow="PREFERENCIAS" title="Mi perfil" />
      <section className="panel form-panel">
        <h2>Datos personales</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <label>
            Correo electrónico
            <input value={user.email} readOnly />
          </label>
          <label>
            Nombre visible
            <input
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {save.isError && <ErrorBox error={save.error} />}{" "}
          {save.isSuccess && (
            <p role="status" className="positive">
              Perfil actualizado.
            </p>
          )}
          <button
            className="primary"
            disabled={
              save.isPending || name.trim() === user.displayName || !name.trim()
            }
          >
            Guardar cambios
          </button>
        </form>
      </section>
    </>
  );
}
export function Admin() {
  const [tab, setTab] = useState("audit"),
    events = useQuery({
      queryKey: ["admin", tab],
      queryFn: () => api<EventRow[]>("/admin/" + tab),
    });
  return (
    <>
      <Hero eyebrow="CONTROL" title="Administración" />
      <section className="panel">
        <div className="actions">
          {[
            ["audit", "Auditoría"],
            ["security", "Seguridad"],
          ].map(([k, v]) => (
            <button
              className={tab === k ? "primary" : "secondary"}
              key={k}
              onClick={() => setTab(k)}
            >
              {v}
            </button>
          ))}
        </div>
        {events.isLoading ? (
          <Loading />
        ) : events.isError ? (
          <ErrorBox error={events.error} />
        ) : events.data?.length ? (
          events.data.map((e) => (
            <div className="row" key={e.id}>
              <ShieldCheck size={18} />
              <b>{e.action}</b>
              <small>{date(e.createdAt)}</small>
            </div>
          ))
        ) : (
          <Empty>Aún no hay eventos registrados.</Empty>
        )}
      </section>
    </>
  );
}

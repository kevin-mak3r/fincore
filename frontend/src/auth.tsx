import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { api, type User } from "./api";
import { Brand, ErrorBox } from "./ui";
const schema = z.object({
  email: z.email("Introduce un correo válido."),
  password: z.string().min(1, "Introduce tu contraseña."),
  displayName: z.string(),
});
type Fields = z.infer<typeof schema>;
export function Auth() {
  const [register, setRegister] = useState(false),
    client = useQueryClient();
  const {
    register: field,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm<Fields>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: "" },
  });
  const mutation = useMutation({
    mutationFn: (v: Fields) =>
      api<User>(
        "/auth/" + (register ? "register" : "login"),
        "POST",
        register ? v : { email: v.email, password: v.password },
      ),
    onSuccess: (user) => {
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
      client.setQueryData(["me"], user);
    },
  });
  return (
    <main className="auth">
      <section className="art">
        <Brand />
        <div className="orbit" aria-hidden="true">
          <div />
          <div />
          <div />
        </div>
        <div>
          <small>FINCORE / BANCA DIGITAL</small>
          <h1>
            Tu banca,
            <br />
            en perspectiva.
          </h1>
          <p>
            Un espacio para gestionar tus cuentas y transferencias simuladas.
          </p>
        </div>
      </section>
      <section className="auth-form">
        <small>
          <LockKeyhole size={15} /> ACCESO SEGURO
        </small>
        <h2>{register ? "Crea tu perfil" : "Bienvenido de nuevo"}</h2>
        <p>
          {register
            ? "Usa un correo ficticio y una contraseña exclusiva. Los datos del perfil se guardan en el servidor."
            : "Introduce tus datos para entrar a FinCore."}
        </p>
        <form
          onSubmit={handleSubmit((v) => {
            if (register && !v.displayName.trim()) {
              setError("displayName", { message: "Introduce tu nombre." });
              return;
            }
            mutation.mutate(v);
          })}
        >
          {register && (
            <label>
              Nombre visible
              <input
                {...field("displayName")}
                maxLength={80}
                autoComplete="name"
              />
              {errors.displayName?.message}
            </label>
          )}
          <label>
            Correo electrónico
            <input
              type="email"
              autoComplete="email"
              {...field("email")}
              required
            />
            {errors.email?.message}
          </label>
          <label>
            Contraseña
            <input
              type="password"
              autoComplete={register ? "new-password" : "current-password"}
              minLength={register ? 12 : 1}
              {...field("password")}
              required
            />
            {errors.password?.message}
          </label>
          {mutation.isError && <ErrorBox error={mutation.error} />}
          <button className="primary" disabled={mutation.isPending}>
            {register ? "Crear perfil" : "Iniciar sesión"}
            <ArrowRight size={17} />
          </button>
        </form>
        <a className="demo-entry" href="/demo">
          Explorar demo sin registro <ArrowRight size={17} />
        </a>
        <button
          className="link"
          onClick={() => {
            setRegister(!register);
            mutation.reset();
          }}
        >
          {register ? "Ya tengo una cuenta" : "Registrarme en FinCore"}
        </button>
      </section>
    </main>
  );
}

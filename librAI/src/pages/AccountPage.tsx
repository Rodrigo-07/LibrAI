import { useState, type FormEvent, type ReactNode } from "react";
import { ApiError, Role } from "@/services/api";
import { cloud } from "@/services/cloud";
import { addChild, linkSchool, login, logout, register, removeChild, selectChild, unlinkSchool, useSession } from "@/domain/account/session";
import { ArrowLeftIcon, BarButton } from "@/components/flow/ui";
import { Mascot3D } from "@/components/mascot/Mascot3D";

// Conta da família ou da escola. A família cadastra as crianças pelo apelido,
// escolhe quem vai brincar e decide se compartilha os resultados com a escola,
// digitando o código que a escola informou.

export const AVATARS = ["🦊", "🐼", "🐯", "🐸", "🦁", "🐨", "🐰", "🦄"];
const messageOf = (error: unknown) => error instanceof ApiError ? error.message : "Algo deu errado. Tente de novo.";

const field = "w-full rounded-2xl border-2 border-[#c6d7ea] bg-white px-4 py-2.5 text-base focus:border-brand outline-none";
const primary = "rounded-full bg-brand text-white font-head text-lg px-6 h-12 shadow-[0_4px_0_#12295a] active:translate-y-0.5 disabled:opacity-50";
const quiet = "rounded-full bg-white border-2 border-[#9cb1cd] text-deep font-head px-4 h-10";

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold text-deep">
      {label}
      {children}
      {hint && <span className="font-normal text-slate-600">{hint}</span>}
    </label>
  );
}

function Card({ title, children, tone = "white" }: { title: string; children: ReactNode; tone?: "white" | "sky" }) {
  return (
    <section className={`rounded-3xl border-2 border-[#dadfea] p-5 flex flex-col gap-4 ${tone === "sky" ? "bg-sky" : "bg-white"}`}>
      <h2 className="font-head text-xl md:text-2xl m-0">{title}</h2>
      {children}
    </section>
  );
}

export function AccountPage({ onBack, onOpenSchool }: { onBack: () => void; onOpenSchool: () => void }) {
  const session = useSession();
  const user = session.me?.user;
  const [exitError, setExitError] = useState("");
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-[#dadfea] bg-white">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <BarButton label="Voltar" onClick={onBack}><ArrowLeftIcon /></BarButton>
          <div>
            <h1 className="font-head text-2xl md:text-3xl m-0 leading-tight">{user ? `Olá, ${user.name}` : "Conta da família ou da escola"}</h1>
            <p className="m-0 text-sm text-slate-600">{user ? (user.role === "school" ? "Conta da escola" : "Conta da família") : "Com a conta, o que a criança aprende fica guardado e pode ser acompanhado."}</p>
          </div>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-6 flex flex-col gap-5">
        {session.status === "loading" && <p role="status" className="text-slate-600">Carregando a conta…</p>}
        {session.status === "guest" && <SignIn />}
        {session.status === "ready" && user?.role === "family" && <FamilyAccount onPlay={onBack} />}
        {session.status === "ready" && user?.role === "school" && <SchoolAccount onOpenSchool={onOpenSchool} />}
        {session.status === "ready" && (
          <button type="button" onClick={() => logout().catch(e=>setExitError(messageOf(e)))} className={`${quiet} self-start`}>Sair da conta</button>
        )}
      {exitError && <p role="alert">{exitError}</p>}
      </main>
    </div>
  );
}

function SignIn() {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [role, setRole] = useState<Role>("family");
  const [name, setName] = useState("");
  const [school, setSchool] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") await login(email, password);
      else await register({name:name.trim(), email, password, role, ...(role === "school" ? {school_name: school.trim()} : {})});
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 md:grid-cols-[auto_1fr] items-start">
      <Mascot3D mood="wave" className="w-40 h-44 mx-auto" label="Robô da LibrAI acenando" />
      <Card title={mode === "login" ? "Entrar" : "Criar conta"}>
        <div role="group" aria-label="Entrar ou criar conta" className="flex self-start rounded-full bg-paper border-2 border-[#c6d7ea] p-1 font-head text-sm">
          {(["register", "login"] as const).map(item => (
            <button key={item} type="button" aria-pressed={mode === item} onClick={() => { setMode(item); setError(""); }}
              className={`rounded-full px-4 py-1.5 ${mode === item ? "bg-brand text-white" : "text-slate-600"}`}>{item === "login" ? "Já tenho conta" : "Criar conta"}</button>
          ))}
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          {mode === "register" && (
            <>
              <fieldset className="m-0 p-0 border-0 grid grid-cols-2 gap-2">
                <legend className="text-sm font-semibold text-deep mb-1">Esta conta é de</legend>
                {([["family", "👨‍👩‍👧", "Família"], ["school", "🏫", "Escola"]] as const).map(([value, icon, label]) => (
                  <button key={value} type="button" aria-pressed={role === value} onClick={() => setRole(value)}
                    className={`rounded-2xl border-2 px-3 py-3 font-head text-lg flex items-center justify-center gap-2 ${role === value ? "bg-sun border-gold" : "bg-white border-[#c6d7ea]"}`}>
                    <span aria-hidden="true" className="text-2xl">{icon}</span>{label}
                  </button>
                ))}
              </fieldset>
              <Field label={role === "school" ? "Seu nome (educador ou responsável pela escola)" : "Seu nome"}>
                <input className={field} value={name} onChange={event => setName(event.target.value)} required pattern=".*\S.*" maxLength={90} autoComplete="name" />
              </Field>
              {role === "school" && (
                <Field label="Nome da escola">
                  <input className={field} value={school} onChange={event => setSchool(event.target.value)} required pattern=".*\S.*" maxLength={120} />
                </Field>
              )}
            </>
          )}
          <Field label="E-mail" hint={cloud && mode==="register" ? "O e-mail serve só para entrar. Não enviaremos mensagens." : undefined}>
            <input className={field} type="email" value={email} onChange={event => setEmail(event.target.value)} required autoComplete="email" />
          </Field>
          <Field label="Senha" hint={mode === "register" ? (cloud ? "Use ao menos 10 caracteres. Guarde a senha em local seguro. Não há recuperação por e-mail." : "Pelo menos 6 caracteres.") : undefined}>
            <input className={field} type="password" value={password} onChange={event => setPassword(event.target.value)} required minLength={mode === "register" ? (cloud ? 10 : 6) : undefined}
              autoComplete={mode === "login" ? "current-password" : "new-password"} />
          </Field>
          {error && <p role="alert" className="m-0 rounded-2xl bg-[#fde8e4] border-2 border-[#d9857a] text-[#8f2a1c] px-3 py-2">{error}</p>}
          <button type="submit" disabled={busy} className={`${primary} self-start`}>{busy ? "Aguarde…" : mode === "login" ? "Entrar" : "Criar conta"}</button>
        </form>
        <p className="m-0 text-sm text-slate-600">Sem conta, a plataforma continua funcionando e o progresso fica só neste navegador.</p>
      </Card>
    </div>
  );
}

function FamilyAccount({ onPlay }: { onPlay: () => void }) {
  const session = useSession();
  const me = session.me!;
  const [adding, setAdding] = useState(me.children.length === 0);
  const [name, setName] = useState("");
  const [year, setYear] = useState("");
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [schoolError, setSchoolError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await addChild({name: name.trim(), birth_year: year ? Number(year) : null, avatar});
      setName(""); setYear(""); setAdding(false);
    } catch (problem) { setError(messageOf(problem)); } finally { setBusy(false); }
  }

  async function link(event: FormEvent) {
    event.preventDefault();
    setSchoolError("");
    try { await linkSchool(code.trim().toUpperCase()); setCode(""); } catch (problem) { setSchoolError(messageOf(problem)); }
  }

  return (
    <>
      <Card title="Quem vai brincar?">
        {me.children.length > 0 && (
          <ul className="m-0 p-0 list-none grid grid-cols-2 sm:grid-cols-3 gap-3">
            {me.children.map(child => {
              const active = child.id === session.childId;
              return (
                <li key={child.id} className="relative">
                  <button type="button" onClick={() => { selectChild(child.id); }} aria-pressed={active}
                    className={`w-full rounded-3xl border-[3px] p-3 flex flex-col items-center gap-1 font-head text-lg transition ${active ? "bg-sun border-gold shadow-[0_5px_0_#c99620]" : "bg-white border-[#c6d7ea] hover:border-brand"}`}>
                    <span className="text-5xl leading-none" aria-hidden="true">{child.avatar || "🙂"}</span>
                    {child.name}
                    <span className="text-xs font-body text-slate-600">{active ? "brincando agora" : "tocar para escolher"}</span>
                  </button>
                  <button type="button" aria-label={`Remover ${child.name}`} title={`Remover ${child.name}`}
                    onClick={() => { if (window.confirm(`Remover ${child.name} e tudo o que foi guardado sobre o aprendizado? Isso não pode ser desfeito.`)) removeChild(child.id).catch(() => {}); }}
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-white/90 border border-[#c6d7ea] text-slate-500 text-sm grid place-items-center">✕</button>
                </li>
              );
            })}
          </ul>
        )}
        {session.childId != null && (
          <button type="button" onClick={onPlay} className={`${primary} self-start`}>▶ Ir para as trilhas</button>
        )}
        {adding ? (
          <form onSubmit={add} className="flex flex-col gap-3 rounded-2xl bg-paper p-4">
            <Field label="Apelido da criança" hint="Use um apelido. O nome completo não é necessário.">
              <input className={field} value={name} onChange={event => setName(event.target.value)} required maxLength={40} />
            </Field>
            <Field label="Ano de nascimento (opcional)">
              <input className={field} type="number" inputMode="numeric" min={2005} max={new Date().getFullYear()} value={year} onChange={event => setYear(event.target.value)} />
            </Field>
            <fieldset className="m-0 p-0 border-0">
              <legend className="text-sm font-semibold text-deep mb-1">Figura da criança</legend>
              <div className="flex flex-wrap gap-2">
                {AVATARS.map(item => (
                  <button key={item} type="button" aria-pressed={avatar === item} aria-label={`Figura ${item}`} onClick={() => setAvatar(item)}
                    className={`w-12 h-12 rounded-full text-2xl border-2 ${avatar === item ? "bg-sun border-gold" : "bg-white border-[#c6d7ea]"}`}>{item}</button>
                ))}
              </div>
            </fieldset>
            {error && <p role="alert" className="m-0 text-[#8f2a1c]">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className={primary}>Adicionar</button>
              {me.children.length > 0 && <button type="button" onClick={() => setAdding(false)} className={quiet}>Cancelar</button>}
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className={`${quiet} self-start`}>+ Adicionar criança</button>
        )}
      </Card>

      <Card title="Escola" tone="sky">
        {me.school ? (
          <>
            <p className="m-0">Vocês compartilham os resultados com <strong>{me.school.name}</strong>. A escola vê o apelido das crianças, os sinais praticados e os ajustes medidos pela câmera. Ela não recebe imagens.</p>
            <button type="button" onClick={() => { if (window.confirm(`Parar de compartilhar os resultados com ${me.school!.name}?`)) unlinkSchool().catch(() => {}); }} className={`${quiet} self-start`}>Parar de compartilhar</button>
          </>
        ) : (
          <form onSubmit={link} className="flex flex-col gap-3">
            <p className="m-0">Se a escola da criança usa a LibrAI, digite o código que ela informou. A escola passa a ver o apelido das crianças, os sinais praticados e os ajustes medidos. Ela não recebe imagens, e vocês podem parar quando quiserem.</p>
            <div className="flex flex-wrap gap-2">
              <input className={`${field} max-w-[14rem] uppercase tracking-widest font-head`} value={code} onChange={event => setCode(event.target.value)} placeholder="CÓDIGO" aria-label="Código da escola" required />
              <button type="submit" className={primary}>Vincular</button>
            </div>
            {schoolError && <p role="alert" className="m-0 text-[#8f2a1c]">{schoolError}</p>}
          </form>
        )}
      </Card>
    </>
  );
}

function SchoolAccount({ onOpenSchool }: { onOpenSchool: () => void }) {
  const school = useSession().me?.school;
  return (
    <Card title={school?.name ?? "Escola"}>
      <p className="m-0">Passe este código para as famílias. Cada família decide, na própria conta, se compartilha os resultados com a escola.</p>
      <p className="m-0 font-head text-4xl tracking-[0.3em] text-brand" aria-label={`Código da escola: ${school?.code}`}>{school?.code}</p>
      <button type="button" onClick={onOpenSchool} className={`${primary} self-start`}>Ver as famílias vinculadas</button>
    </Card>
  );
}

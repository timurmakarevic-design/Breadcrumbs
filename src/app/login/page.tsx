import { Suspense } from "react";
import { signIn, signUp } from "./actions";

async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/";
  return (
    <main className="mx-auto mt-24 w-full max-w-sm px-6">
      <h1 className="mb-1 text-2xl font-semibold">Breadcrumbs</h1>
      <p className="mb-6 text-sm text-stone-500">Tvoja kartoteka sačuvanih linkova.</p>
      {typeof sp.error === "string" && <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{sp.error}</p>}
      {typeof sp.info === "string" && <p className="mb-4 rounded bg-amber-50 p-3 text-sm text-amber-800">{sp.info}</p>}
      <form className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <input name="email" type="email" required placeholder="Email" autoComplete="email"
          className="rounded border border-stone-300 px-3 py-2" />
        <input name="password" type="password" required minLength={8} placeholder="Lozinka" autoComplete="current-password"
          className="rounded border border-stone-300 px-3 py-2" />
        <button formAction={signIn} className="rounded bg-stone-900 py-2 font-medium text-white">Prijavi se</button>
        <button formAction={signUp} className="rounded border border-stone-300 py-2 text-sm">Napravi nalog</button>
      </form>
    </main>
  );
}

export default function Page(props: PageProps<"/login">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-stone-400">Učitavam…</p>}>
      <LoginPage {...props} />
    </Suspense>
  );
}

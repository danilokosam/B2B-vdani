import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-center gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Página no encontrada</h1>
      <Link href="/" className="underline underline-offset-4">
        Volver al inicio
      </Link>
    </main>
  );
}

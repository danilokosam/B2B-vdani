import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "@/modules/identity/presentation/sign-in-form";
import { PublicShell } from "../_components/public-shell";
import { signInAction } from "./actions";

export const metadata: Metadata = { title: "Acceso" };

export default function SignInPage() {
  return (
    <PublicShell route="/acceso" title="Acceso de clientes" intro="Entra con el correo y la contraseña de tu cuenta.">
      <SignInForm action={signInAction} />
      <p className="text-muted-foreground text-sm">
        ¿Aún no tienes cuenta?{" "}
        <Link href="/registro" className="text-foreground underline underline-offset-4">
          Solicita una cuenta de cliente
        </Link>
      </p>
    </PublicShell>
  );
}

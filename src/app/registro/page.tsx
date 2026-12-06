import type { Metadata } from "next";
import Link from "next/link";
import { RegistrationForm } from "@/modules/customers/presentation/registration-form";
import { PublicShell } from "../_components/public-shell";
import { registerAction } from "./actions";

export const metadata: Metadata = { title: "Solicitar cuenta" };

export default function RegistrationPage() {
  return (
    <PublicShell
      route="/registro"
      title="Solicitar cuenta de cliente"
      intro="Rellena los datos de tu negocio. Revisaremos la solicitud y te avisaremos cuando la cuenta esté activa."
    >
      <RegistrationForm action={registerAction} />
      <p className="text-muted-foreground text-sm">
        ¿Ya tienes cuenta?{" "}
        <Link href="/acceso" className="text-foreground underline underline-offset-4">
          Accede aquí
        </Link>
      </p>
    </PublicShell>
  );
}

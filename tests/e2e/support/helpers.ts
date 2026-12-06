import { expect, type Page } from "@playwright/test";

const NIF_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

export function randomNif(): string {
  const digits = String(Math.floor(Math.random() * 100_000_000)).padStart(8, "0");
  return digits + NIF_LETTERS[Number(digits) % 23];
}

export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/acceso");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/acceso$/);
}

export function adminCredentials(): { email: string; password: string } {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;
  if (!email || !password) throw new Error("E2E admin credentials missing (global setup did not run)");
  return { email, password };
}

"use server";

import { redirect } from "next/navigation";
import { getContainer } from "@/server/container";

export async function signOutAction(): Promise<void> {
  await getContainer().identity.signOut();
  redirect("/acceso");
}

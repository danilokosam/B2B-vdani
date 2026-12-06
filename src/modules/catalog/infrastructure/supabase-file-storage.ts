import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { InfrastructureError } from "@/shared/kernel/errors";
import type { FileStorage } from "../application/ports";

/**
 * Private Supabase Storage bucket accessed only from the server with the
 * secret key. Objects are never exposed through public or signed URLs; the
 * app streams them after authorizing the viewer (ADR-0016).
 */
export class SupabaseFileStorage implements FileStorage {
  private readonly client: SupabaseClient;

  constructor(private readonly config: { url: string; secretKey: string; bucket: string }) {
    this.client = createClient(config.url, config.secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  async put(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
    const { error } = await this.bucket().upload(key, bytes, { contentType, upsert: false });
    if (error) throw new InfrastructureError("Could not store file", { cause: error });
  }

  async get(key: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
    const { data, error } = await this.bucket().download(key);
    if (error) {
      if (isNotFound(error)) return null;
      throw new InfrastructureError("Could not read file", { cause: error });
    }
    return { bytes: new Uint8Array(await data.arrayBuffer()), contentType: data.type };
  }

  async remove(key: string): Promise<void> {
    const { error } = await this.bucket().remove([key]);
    if (error) throw new InfrastructureError("Could not remove file", { cause: error });
  }

  private bucket() {
    return this.client.storage.from(this.config.bucket);
  }
}

/** Storage reports a missing object as 400/404 depending on version; match status or message. */
function isNotFound(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { status, statusCode, message } = error as { status?: number; statusCode?: string; message?: string };
  const code = status ?? Number(statusCode);
  return code === 404 || code === 400 || /not.?found/i.test(message ?? "");
}

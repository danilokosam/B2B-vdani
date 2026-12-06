/**
 * The authenticated user on whose behalf data is accessed. Repositories use it
 * to run queries under Row Level Security (ADR-0004). Authorization decisions
 * are made before, in use cases, from the full session.
 */
export interface Actor {
  readonly userId: string;
}

import { describe, expect, it } from "vitest";
import { validationError, forbiddenError } from "@/shared/kernel/errors";
import { failure, success } from "./form-state";

describe("form state", () => {
  it("translates validation issues to Spanish field messages", () => {
    const state = failure(validationError("INVALID_INPUT", "x", { taxId: "invalid_tax_id", phone: "unknown_issue" }), {});
    expect(state.status).toBe("error");
    expect(state.message).toBe("Revisa los campos marcados.");
    expect(state.fieldErrors).toEqual({ taxId: "El CIF/NIF/NIE no es válido.", phone: "Valor no válido." });
  });

  it("prefers a module-specific message for the error code", () => {
    const state = failure(forbiddenError("ADMIN_ROLE_REQUIRED", "x"), { ADMIN_ROLE_REQUIRED: "Solo administradores." });
    expect(state.message).toBe("Solo administradores.");
  });

  it("falls back to a generic message per error kind", () => {
    expect(failure(forbiddenError("SOMETHING_NEW", "x"), {}).message).toBe("No tienes permiso para realizar esta acción.");
  });

  it("builds success states", () => {
    expect(success("Guardado")).toEqual({ status: "success", message: "Guardado" });
  });
});

import { describe, expect, it } from "vitest";
import { likePattern } from "./like";

describe("likePattern", () => {
  it("wraps the search in wildcards", () => {
    expect(likePattern("chorizo")).toBe("%chorizo%");
  });

  it("escapes LIKE wildcards and the escape character so they match literally", () => {
    expect(likePattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
  });
});

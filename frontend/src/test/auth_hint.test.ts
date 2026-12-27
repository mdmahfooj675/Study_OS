import { beforeEach, describe, expect, it } from "vitest";
import { hasSessionHint } from "@/services/api";
import { useAuthStore } from "@/store/authStore";

describe("hasSessionHint", () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
    document.cookie = "studyos_csrf=; max-age=0; path=/";
  });

  it("returns false when neither cookie nor in-memory CSRF token exists", () => {
    expect(hasSessionHint()).toBe(false);
  });

  it("returns true when studyos_csrf cookie is present", () => {
    document.cookie = "studyos_csrf=abc123; path=/";
    expect(hasSessionHint()).toBe(true);
  });
});

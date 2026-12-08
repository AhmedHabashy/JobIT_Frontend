import { describe, expect, it } from "vitest";
import { isUuid } from "@/lib/ids";

describe("isUuid", () => {
  it("accepts canonical UUIDs in either case", () => {
    expect(isUuid("e30a2415-1c2d-4e3f-8a9b-0123456789ab")).toBe(true);
    expect(isUuid("E30A2415-1C2D-4E3F-8A9B-0123456789AB")).toBe(true);
  });

  it("rejects path-traversal and other crafted route params", () => {
    expect(isUuid("../me")).toBe(false);
    expect(isUuid("..%2F..%2Fupload")).toBe(false);
    expect(isUuid("e30a2415-1c2d-4e3f-8a9b-0123456789ab/../x")).toBe(false);
    expect(isUuid("e30a2415-1c2d-4e3f-8a9b-0123456789ab?x=1")).toBe(false);
    expect(isUuid("\ne30a2415-1c2d-4e3f-8a9b-0123456789ab")).toBe(false);
  });

  it("rejects malformed ids", () => {
    expect(isUuid("")).toBe(false);
    expect(isUuid("new")).toBe(false);
    expect(isUuid("e30a24151c2d4e3f8a9b0123456789ab")).toBe(false);
    expect(isUuid("g30a2415-1c2d-4e3f-8a9b-0123456789ab")).toBe(false);
  });
});

import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/aha-client", () => ({
  getFeature: vi.fn(),
  updateFeature: vi.fn(),
  updateFeatureScore: vi.fn(),
  updateFeatureWorkUnits: vi.fn(),
  updateFeatureEstimate: vi.fn(),
}));

import { PATCH } from "../route";
import { updateFeature } from "@/lib/aha-client";

const patch = (body: unknown) =>
  PATCH(
    new NextRequest("http://localhost:3000/api/aha/features/feat-1", {
      method: "PATCH",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "feat-1" }) }
  );

describe("PATCH /api/aha/features/[id]", () => {
  beforeEach(() => vi.clearAllMocks());

  it("passes the parsed changes to Aha and returns the saved feature", async () => {
    (updateFeature as Mock).mockResolvedValue({ id: "feat-1", name: "New title" });

    const res = await patch({ name: "  New title ", teamWorkflowStatusId: "ws-2" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "feat-1", name: "New title" });
    expect(updateFeature).toHaveBeenCalledWith("feat-1", { name: "New title", teamWorkflowStatusId: "ws-2" });
  });

  it.each([
    ["no changes", {}],
    ["an unknown field", { score: 3 }],
    ["a blank title", { name: "   " }],
    ["a body that isn't JSON", "not json"],
  ])("rejects %s without calling Aha", async (_label, body) => {
    const res = await patch(body);

    expect(res.status).toBe(400);
    expect(updateFeature).not.toHaveBeenCalled();
  });

  it("reports Aha's refusal as a 502 with its message", async () => {
    (updateFeature as Mock).mockRejectedValue(new Error("Name can't be blank"));

    const res = await patch({ name: "x" });

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "Name can't be blank" });
  });
});

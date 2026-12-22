import { describe, expect, it } from "vitest";
import type { AhaFeature, AhaWorkflowStatus } from "../aha-types";
import { boardPeople, buildColumns, filterByPerson, UNASSIGNED } from "../board";

function status(id: string, position: number, internal_meaning: string): AhaWorkflowStatus {
  return { id, name: id, color: "#000000", position, complete: false, internal_meaning };
}

const todo = status("todo", 1, "NOT_STARTED");
const doing = status("doing", 2, "IN_PROGRESS");
const wontDo = status("wont", 3, "WONT_DO");
const duplicate = status("dup", 4, "ALREADY_EXISTS");
const statuses = [todo, doing, wontDo, duplicate];

function feature(id: string, opts: Partial<AhaFeature> = {}): AhaFeature {
  return { id, reference_num: id, name: id, position: 0, created_at: "", ...opts };
}

const alice = { id: "u1", name: "Alice", email: "a@x" };
const bob = { id: "u2", name: "Bob", email: "b@x" };

describe("buildColumns", () => {
  it("groups cards by team status in workflow order", () => {
    const cols = buildColumns(statuses, [
      feature("a", { team_workflow_status: doing }),
      feature("b", { team_workflow_status: todo }),
    ]);
    expect(cols.map((c) => [c.status.id, c.features.map((f) => f.id)])).toEqual([
      ["todo", ["b"]],
      ["doing", ["a"]],
    ]);
  });

  it("shows a won't-do status only when a card is in it", () => {
    const cols = buildColumns(statuses, [feature("a", { team_workflow_status: wontDo })]);
    expect(cols.map((c) => c.status.id)).toEqual(["todo", "doing", "wont"]);
  });

  it("falls back to the product status, then to an Other column", () => {
    const cols = buildColumns(statuses, [
      feature("a", { workflow_status: doing }),
      feature("b", { team_workflow_status: status("elsewhere", 9, "IN_PROGRESS") }),
      feature("c"),
    ]);
    expect(cols.find((c) => c.status.id === "doing")?.features.map((f) => f.id)).toEqual(["a"]);
    expect(cols.at(-1)?.status.name).toBe("Other");
    expect(cols.at(-1)?.features.map((f) => f.id)).toEqual(["b", "c"]);
  });
});

describe("boardPeople and filterByPerson", () => {
  const features = [
    feature("a", { assigned_to_user: bob }),
    feature("b", { assigned_to_user: alice }),
    feature("c", { assigned_to_user: bob }),
    feature("d", { assigned_to_user: null }),
  ];

  it("lists assignees by name with card counts", () => {
    expect(boardPeople(features)).toEqual([
      { id: "u1", name: "Alice", count: 1 },
      { id: "u2", name: "Bob", count: 2 },
    ]);
  });

  it("filters to one person, to unassigned, or not at all", () => {
    expect(filterByPerson(features, "u2").map((f) => f.id)).toEqual(["a", "c"]);
    expect(filterByPerson(features, UNASSIGNED).map((f) => f.id)).toEqual(["d"]);
    expect(filterByPerson(features, null)).toHaveLength(4);
  });
});

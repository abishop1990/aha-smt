import type { AhaFeature, AhaWorkflowStatus } from "./aha-types";

/** Statuses that only get a column while something is in them. */
const CLOSED_MEANINGS = new Set(["WONT_DO", "ALREADY_EXISTS"]);

export const UNASSIGNED = "unassigned";

export interface BoardColumn {
  status: AhaWorkflowStatus;
  features: AhaFeature[];
}

export interface BoardPerson {
  id: string;
  name: string;
  count: number;
}

/** The status a card sits under: the team's status, else the product's. */
export function boardStatus(feature: AhaFeature): AhaWorkflowStatus | undefined {
  return feature.team_workflow_status ?? feature.workflow_status;
}

/**
 * One column per team workflow status, in workflow order. Won't-do style statuses appear only when
 * a card is in them. Cards whose status isn't in the workflow go to a trailing "Other" column.
 */
export function buildColumns(statuses: AhaWorkflowStatus[], features: AhaFeature[]): BoardColumn[] {
  const byStatus = new Map<string, AhaFeature[]>(statuses.map((s) => [s.id, []]));
  const other: AhaFeature[] = [];
  for (const feature of features) {
    const bucket = byStatus.get(boardStatus(feature)?.id ?? "");
    if (bucket) bucket.push(feature);
    else other.push(feature);
  }

  const columns = statuses
    .filter((s) => (byStatus.get(s.id)?.length ?? 0) > 0 || !CLOSED_MEANINGS.has(s.internal_meaning ?? ""))
    .map((status) => ({ status, features: byStatus.get(status.id) ?? [] }));

  if (other.length > 0) {
    columns.push({
      status: { id: "other", name: "Other", color: "#64748b", position: Infinity, complete: false },
      features: other,
    });
  }
  return columns;
}

/** Everyone with a card in the sprint, by name, with how many cards each has. */
export function boardPeople(features: AhaFeature[]): BoardPerson[] {
  const people = new Map<string, BoardPerson>();
  for (const f of features) {
    const user = f.assigned_to_user;
    if (!user) continue;
    const person = people.get(user.id) ?? { id: user.id, name: user.name, count: 0 };
    person.count++;
    people.set(user.id, person);
  }
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** `person` is a user id, UNASSIGNED, or null for everyone. */
export function filterByPerson(features: AhaFeature[], person: string | null): AhaFeature[] {
  if (!person) return features;
  if (person === UNASSIGNED) return features.filter((f) => !f.assigned_to_user);
  return features.filter((f) => f.assigned_to_user?.id === person);
}

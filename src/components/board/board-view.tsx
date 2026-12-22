"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { AhaFeature } from "@/lib/aha-types";
import { boardPeople, boardStatus, buildColumns, filterByPerson, UNASSIGNED } from "@/lib/board";
import { getPoints, formatPoints } from "@/lib/points";
import { useIterations } from "@/hooks/use-iterations";
import { useIterationFeatures } from "@/hooks/use-iteration-features";
import { useUpdateFeature } from "@/hooks/use-update-feature";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { BoardCard } from "./board-card";
import { FeatureEditDialog } from "./feature-edit-dialog";
import { cn } from "@/lib/utils";
import { Columns3 } from "lucide-react";

export function BoardView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { data: iterationsData, isLoading: iterationsLoading } = useIterations();
  const iterations = useMemo(
    () =>
      [...(iterationsData?.iterations ?? [])]
        .filter((i) => i.status !== "complete")
        .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "")),
    [iterationsData]
  );

  // ?sprint= and ?person= keep the view shareable and survive reloads.
  const sprintRef =
    searchParams.get("sprint") ??
    iterations.find((i) => i.status === "started")?.reference_num ??
    iterations[0]?.reference_num ??
    null;
  const person = searchParams.get("person");

  function setParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.replace(`${pathname}?${params}`, { scroll: false });
  }

  const { data, isLoading } = useIterationFeatures(sprintRef);
  const update = useUpdateFeature();
  const [editing, setEditing] = useState<AhaFeature | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const features = useMemo(() => data?.features ?? [], [data]);
  const statuses = useMemo(() => data?.workflowStatuses ?? [], [data]);
  const people = useMemo(() => boardPeople(features), [features]);
  const unassignedCount = features.filter((f) => !f.assigned_to_user).length;
  const columns = useMemo(
    () => buildColumns(statuses, filterByPerson(features, person)),
    [statuses, features, person]
  );

  function moveTo(featureId: string, statusId: string) {
    const feature = features.find((f) => f.id === featureId);
    const status = statuses.find((s) => s.id === statusId);
    if (!feature || !status || boardStatus(feature)?.id === statusId) return;
    update.mutate({
      featureId,
      changes: { teamWorkflowStatusId: statusId },
      optimistic: { team_workflow_status: status },
    });
  }

  if (!iterationsLoading && iterations.length === 0) {
    return (
      <EmptyState
        icon={<Columns3 className="h-10 w-10" />}
        title="No open sprints"
        description="Aha has no planning or started iterations for this team."
      />
    );
  }

  const sprintLabel = (ref: string) => {
    const it = iterations.find((i) => i.reference_num === ref);
    return it ? `${it.name}${it.status === "started" ? " (current)" : ""}` : ref;
  };

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-2 text-2xl font-bold text-text-primary">Board</h1>
        <Select value={sprintRef ?? ""} onValueChange={(v) => setParam("sprint", v)}>
          <SelectTrigger className="w-56">
            <SelectValue placeholder="Sprint">{sprintRef ? sprintLabel(sprintRef) : null}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {iterations.map((i) => (
              <SelectItem key={i.reference_num} value={i.reference_num}>
                {sprintLabel(i.reference_num)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex flex-wrap items-center gap-1.5">
          <PersonChip label="Everyone" count={features.length} active={!person} onClick={() => setParam("person", null)} />
          {people.map((p) => (
            <PersonChip
              key={p.id}
              label={p.name.split(" ")[0]}
              title={p.name}
              count={p.count}
              active={person === p.id}
              onClick={() => setParam("person", person === p.id ? null : p.id)}
            />
          ))}
          {unassignedCount > 0 && (
            <PersonChip
              label="Unassigned"
              count={unassignedCount}
              active={person === UNASSIGNED}
              onClick={() => setParam("person", person === UNASSIGNED ? null : UNASSIGNED)}
            />
          )}
        </div>
      </div>

      {isLoading || iterationsLoading ? (
        <div className="flex gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-96 w-72 shrink-0 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto pb-2">
          {columns.map(({ status, features: cards }) => (
            <section
              key={status.id}
              onDragOver={(e) => {
                if (status.id === "other") return;
                e.preventDefault();
                setDropTarget(status.id);
              }}
              onDragLeave={() => setDropTarget((t) => (t === status.id ? null : t))}
              onDrop={(e) => {
                e.preventDefault();
                setDropTarget(null);
                moveTo(e.dataTransfer.getData("text/plain"), status.id);
              }}
              className={cn(
                "flex w-72 shrink-0 flex-col rounded-lg border bg-background/60 transition-colors",
                dropTarget === status.id ? "border-primary bg-primary/5" : "border-border"
              )}
            >
              <header className="flex items-center gap-2 px-3 py-2.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: status.color }} />
                <span className="text-sm font-medium text-text-primary">{status.name}</span>
                <span className="ml-auto text-xs text-text-muted">
                  {cards.length} · {formatPoints(cards.reduce((sum, f) => sum + getPoints(f), 0))} pts
                </span>
              </header>
              <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                {cards.map((f) => (
                  <BoardCard key={f.id} feature={f} onOpen={setEditing} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <FeatureEditDialog feature={editing} statuses={statuses} onClose={() => setEditing(null)} />
    </div>
  );
}

function PersonChip({
  label,
  title,
  count,
  active,
  onClick,
}: {
  label: string;
  title?: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs transition-colors",
        active
          ? "border-primary bg-primary/15 text-text-primary"
          : "border-border text-text-secondary hover:border-primary/60 hover:text-text-primary"
      )}
    >
      {label} <span className="text-text-muted">{count}</span>
    </button>
  );
}

"use client";

import type { AhaFeature } from "@/lib/aha-types";
import { getPoints, formatPoints, isUnestimated } from "@/lib/points";
import { UserAvatar } from "@/components/shared/user-avatar";
import { cn } from "@/lib/utils";

interface BoardCardProps {
  feature: AhaFeature;
  onOpen: (feature: AhaFeature) => void;
}

export function BoardCard({ feature, onOpen }: BoardCardProps) {
  const kind = feature.workflow_kind?.name;
  const user = feature.assigned_to_user;

  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", feature.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={() => onOpen(feature)}
      className="w-full cursor-grab rounded-md border border-border bg-surface p-3 text-left transition-colors hover:border-primary/60 active:cursor-grabbing"
    >
      <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
        <span className="font-mono">{feature.reference_num}</span>
        {kind && kind !== "Feature" && (
          <span
            className={cn(
              "rounded px-1.5 py-0.5",
              /bug/i.test(kind) ? "bg-danger/15 text-danger" : "bg-background text-text-secondary"
            )}
          >
            {kind}
          </span>
        )}
      </div>
      <p className="mt-1.5 line-clamp-3 text-sm text-text-primary">{feature.name}</p>
      <div className="mt-2.5 flex items-center justify-between">
        {user ? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-text-secondary" title={user.name}>
            <UserAvatar name={user.name} size="sm" />
            <span className="truncate">{user.name.split(" ")[0]}</span>
          </span>
        ) : (
          <span className="text-xs text-text-muted">Unassigned</span>
        )}
        <span className="text-xs font-medium text-text-secondary">
          {isUnestimated(feature) ? "–" : `${formatPoints(getPoints(feature))} pts`}
        </span>
      </div>
    </button>
  );
}

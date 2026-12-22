"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { ExternalLink } from "lucide-react";
import type { AhaFeature, AhaWorkflowStatus } from "@/lib/aha-types";
import type { FeatureChanges } from "@/lib/aha-client";
import { boardStatus } from "@/lib/board";
import { useFeature } from "@/hooks/use-features";
import { useUsers } from "@/hooks/use-users";
import { useSettings } from "@/hooks/use-settings";
import { useUpdateFeature } from "@/hooks/use-update-feature";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface FeatureEditDialogProps {
  feature: AhaFeature | null;
  statuses: AhaWorkflowStatus[];
  onClose: () => void;
}

export function FeatureEditDialog({ feature, statuses, onClose }: FeatureEditDialogProps) {
  return (
    <Dialog open={!!feature} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl">
        {/* Keyed so each feature starts from a fresh form */}
        {feature && <EditForm key={feature.id} feature={feature} statuses={statuses} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({
  feature,
  statuses,
  onClose,
}: {
  feature: AhaFeature;
  statuses: AhaWorkflowStatus[];
  onClose: () => void;
}) {
  const { data: detail, isLoading: detailLoading } = useFeature(feature.id);
  const { data: usersData } = useUsers();
  const { data: settings } = useSettings();
  const update = useUpdateFeature();

  const [name, setName] = useState(feature.name);
  const [statusId, setStatusId] = useState(boardStatus(feature)?.id ?? "");
  const [assigneeId, setAssigneeId] = useState(feature.assigned_to_user?.id ?? "");
  const descriptionRef = useRef<HTMLDivElement>(null);
  const [descriptionEdited, setDescriptionEdited] = useState(false);

  // Aha's own HTML is edited in place, so formatting, tables and images survive untouched.
  const originalDescription = useMemo(
    () => DOMPurify.sanitize(detail?.description?.body ?? ""),
    [detail?.description?.body]
  );
  useEffect(() => {
    if (descriptionRef.current && !descriptionEdited) {
      descriptionRef.current.innerHTML = originalDescription;
    }
  }, [originalDescription, descriptionEdited]);

  const users = useMemo(() => {
    const list = [...(usersData?.users ?? [])];
    const current = feature.assigned_to_user;
    if (current && !list.some((u) => u.id === current.id)) list.push(current);
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [usersData, feature.assigned_to_user]);

  const domain = settings?.["ahaDomain"];
  const ahaUrl = domain ? `https://${domain}.aha.io/features/${feature.reference_num}` : null;

  function save() {
    const changes: FeatureChanges = {};
    const optimistic: Partial<AhaFeature> = {};
    const trimmed = name.trim();

    if (trimmed && trimmed !== feature.name) {
      changes.name = trimmed;
      optimistic.name = trimmed;
    }
    if (statusId && statusId !== boardStatus(feature)?.id) {
      changes.teamWorkflowStatusId = statusId;
      optimistic.team_workflow_status = statuses.find((s) => s.id === statusId);
    }
    if (assigneeId && assigneeId !== feature.assigned_to_user?.id) {
      changes.assignedToUserId = assigneeId;
      optimistic.assigned_to_user = users.find((u) => u.id === assigneeId) ?? null;
    }
    if (descriptionEdited && descriptionRef.current) {
      const html = DOMPurify.sanitize(descriptionRef.current.innerHTML);
      if (html !== originalDescription) changes.description = html;
    }

    if (Object.keys(changes).length > 0) {
      update.mutate({ featureId: feature.id, changes, optimistic });
    }
    onClose();
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 font-mono text-sm text-text-secondary">
          {feature.reference_num}
          {ahaUrl && (
            <a
              href={ahaUrl}
              target="_blank"
              rel="noreferrer"
              className="text-text-muted hover:text-primary"
              title="Open in Aha"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </DialogTitle>
      </DialogHeader>

      <div className="space-y-4">
        <Input
          aria-label="Title"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="text-base font-medium"
        />

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5 text-xs text-text-secondary">
            Status
            <Select value={statusId} onValueChange={setStatusId}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="space-y-1.5 text-xs text-text-secondary">
            Assignee
            <Select value={assigneeId} onValueChange={setAssigneeId}>
              <SelectTrigger>
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs text-text-secondary">Description</span>
          {detailLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : !detail ? (
            // An empty editor here would let a save wipe the real description.
            <p className="rounded-md border border-border p-3 text-sm text-text-muted">
              Couldn&apos;t load the description, so it can&apos;t be edited right now.
            </p>
          ) : (
            <div
              ref={descriptionRef}
              contentEditable
              suppressContentEditableWarning
              onInput={() => setDescriptionEdited(true)}
              className="aha-html-content max-h-[45vh] min-h-32 overflow-y-auto rounded-md border border-border bg-background p-3 text-sm leading-relaxed text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
            />
          )}
        </div>
      </div>

      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} disabled={!name.trim()}>
          Save
        </Button>
      </DialogFooter>
    </>
  );
}

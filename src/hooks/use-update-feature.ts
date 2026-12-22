"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { AhaFeature } from "@/lib/aha-types";
import type { FeatureChanges } from "@/lib/aha-client";
import type { IterationFeaturesResponse } from "./use-iteration-features";

interface UpdateFeatureVars {
  featureId: string;
  changes: FeatureChanges;
  /** How the feature should look once saved, shown before Aha answers. */
  optimistic: Partial<AhaFeature>;
}

const SPRINT_KEY = ["iteration-features"];

function patchSprints(
  queryClient: ReturnType<typeof useQueryClient>,
  featureId: string,
  patch: Partial<AhaFeature>
) {
  queryClient.setQueriesData<IterationFeaturesResponse>({ queryKey: SPRINT_KEY }, (old) =>
    old
      ? { ...old, features: old.features.map((f) => (f.id === featureId ? { ...f, ...patch } : f)) }
      : old
  );
}

/** Saves feature edits to Aha. Sprint views update at once and roll back if Aha refuses. */
export function useUpdateFeature() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ featureId, changes }: UpdateFeatureVars): Promise<AhaFeature> => {
      const res = await fetch(`/api/aha/features/${featureId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Failed to update feature");
      return body;
    },
    onMutate: async ({ featureId, optimistic }) => {
      await queryClient.cancelQueries({ queryKey: SPRINT_KEY });
      const previous = queryClient.getQueriesData<IterationFeaturesResponse>({ queryKey: SPRINT_KEY });
      patchSprints(queryClient, featureId, optimistic);
      return { previous };
    },
    onError: (error, _vars, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
      toast.error("Couldn't save to Aha", {
        description: error instanceof Error ? error.message : undefined,
      });
    },
    onSuccess: (saved, { featureId, changes }) => {
      // Aha's copy wins; it carries fields the optimistic patch guessed at.
      patchSprints(queryClient, featureId, saved);
      if (changes.name !== undefined || changes.description !== undefined) {
        queryClient.invalidateQueries({ queryKey: ["feature", featureId] });
      }
    },
  });
}

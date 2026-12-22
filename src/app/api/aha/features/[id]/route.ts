import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getFeature,
  updateFeature,
  updateFeatureScore,
  updateFeatureWorkUnits,
  updateFeatureEstimate,
} from "@/lib/aha-client";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const feature = await getFeature(id);
    return NextResponse.json(feature);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch feature";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    let feature;
    if (typeof body.original_estimate === "number") {
      feature = await updateFeatureEstimate(id, body.original_estimate);
    } else if (typeof body.work_units === "number") {
      feature = await updateFeatureWorkUnits(id, body.work_units);
    } else if (typeof body.score === "number") {
      feature = await updateFeatureScore(id, body.score);
    } else {
      return NextResponse.json(
        { error: "original_estimate, work_units, or score must be a number" },
        { status: 400 }
      );
    }

    return NextResponse.json(feature);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update feature";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const featureChangesSchema = z
  .object({
    name: z.string().trim().min(1).max(255).optional(),
    description: z.string().max(200_000).optional(),
    teamWorkflowStatusId: z.string().min(1).optional(),
    assignedToUserId: z.string().min(1).optional(),
  })
  .strict()
  .refine((c) => Object.keys(c).length > 0, { message: "No changes given" });

/**
 * PATCH /api/aha/features/:id
 * Edits title, description, team status or assignee in one Aha request; returns the feature as
 * the sprint query shapes it.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const parsed = featureChangesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid changes" }, { status: 400 });
  }

  try {
    return NextResponse.json(await updateFeature(id, parsed.data));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update feature";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

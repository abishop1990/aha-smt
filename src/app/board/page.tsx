"use client";

import { Suspense } from "react";
import { BoardView } from "@/components/board/board-view";

export default function BoardPage() {
  // useSearchParams needs a Suspense boundary for the static build
  return (
    <Suspense>
      <BoardView />
    </Suspense>
  );
}

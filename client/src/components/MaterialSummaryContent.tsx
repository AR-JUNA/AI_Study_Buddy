import React from "react";
import { FormattedStudyResponse } from "@/components/FormattedStudyResponse";

export function MaterialSummaryContent({ content }: { content: string }) {
  return (
    <div className="rounded-2xl bg-[#fbfdfc] p-6">
      <FormattedStudyResponse content={content} />
    </div>
  );
}

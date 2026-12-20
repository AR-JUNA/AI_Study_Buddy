import React from "react";
import { EmptyState, SoftButton } from "@/pages/shared";
import { Sparkles } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { MaterialSummaryContent } from "@/components/MaterialSummaryContent";

export function MaterialSummaryTabContent({
  isLoading,
  content,
  isGenerating,
  onGenerate,
}: {
  isLoading: boolean;
  content?: string | null;
  isGenerating: boolean;
  onGenerate: () => void;
}) {
  if (isLoading) return <Skeleton className="h-52 rounded-xl" />;
  if (content) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#e2ece9] bg-[#f6fbf9] px-4 py-3">
          <p className="text-sm leading-5 text-[#527177]">
            Need a fresh, more detailed version after updating your material?
          </p>
          <SoftButton size="sm" onClick={onGenerate} disabled={isGenerating}>
            {isGenerating ? "Refreshing..." : "Regenerate summary"}
          </SoftButton>
        </div>
        <MaterialSummaryContent content={content} />
      </div>
    );
  }

  return (
    <EmptyState
      icon={<Sparkles className="h-5 w-5" />}
      title="Turn this material into a clear brief"
      description="Generate a structured summary with key concepts and exam-ready takeaways."
      action={
        <SoftButton size="sm" onClick={onGenerate} disabled={isGenerating}>
          Generate summary
        </SoftButton>
      }
    />
  );
}

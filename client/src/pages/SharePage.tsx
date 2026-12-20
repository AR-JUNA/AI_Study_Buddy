import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import { downloadPlanPdf, downloadQuizPdf } from "@/lib/pdf";
import {
  CalendarDays,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { useRoute } from "wouter";

export default function SharePage() {
  const [, params] = useRoute("/share/:token");
  const token = params?.token ?? "";
  const shared = trpc.shares.get.useQuery(
    { token },
    { enabled: Boolean(token) }
  );
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    await navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  if (shared.isLoading)
    return (
      <div className="min-h-screen bg-[#f7f9fc] px-6 py-12">
        <div className="mx-auto max-w-3xl space-y-5">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-72 rounded-3xl" />
        </div>
      </div>
    );

  if (shared.error || !shared.data)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-6">
        <Card className="w-full max-w-md rounded-3xl border-[#e3ecea] bg-white text-center shadow-[0_18px_50px_rgba(42,54,71,0.08)]">
          <CardContent className="p-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fbe9e6] text-[#b05c4f]">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <h1 className="mt-5 text-2xl font-semibold text-[#183b46]">
              This shared link is unavailable.
            </h1>
            <p className="mt-3 text-sm leading-6 text-[#829394]">
              It may have expired, been revoked, or the original item may no
              longer exist.
            </p>
          </CardContent>
        </Card>
      </div>
    );

  const data = shared.data;
  return (
    <div className="min-h-screen bg-[#f7f9fc] px-6 py-10 sm:px-10">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
              <BrandLogo className="h-full w-full" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#183b46]">
                AI Study Buddy
              </p>
              <p className="text-xs text-[#8aa09f]">Shared learning progress</p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={copyLink}
            className="rounded-xl border-[#cfe0dd] bg-white text-[#315962]"
          >
            <Copy className="mr-2 h-4 w-4" />
            {copied ? "Link copied" : "Copy link"}
          </Button>
        </div>
        {data.type === "quiz" ? (
          <QuizShareCard result={data.result} />
        ) : (
          <PlanShareCard plan={data.plan} />
        )}
      </div>
    </div>
  );
}

function QuizShareCard({ result }: { result: any }) {
  const scorePercent = Math.round(
    (result.score / Math.max(result.total, 1)) * 100
  );
  return (
    <Card className="mt-10 overflow-hidden rounded-3xl border-[#e3ecea] bg-white shadow-[0_20px_60px_rgba(42,54,71,0.08)]">
      <CardHeader className="bg-[#183b46] p-8 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b9e3d8]">
          Quiz result
        </p>
        <CardTitle className="mt-3 text-3xl">{result.title}</CardTitle>
        <p className="mt-2 text-sm text-[#c4d6d9]">
          {result.topic || "General study"} · completed{" "}
          {new Date(result.completedAt).toLocaleDateString()}
        </p>
      </CardHeader>
      <CardContent className="p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-6xl font-semibold tracking-tight text-[#183b46]">
              {scorePercent}%
            </p>
            <p className="mt-2 text-sm text-[#829394]">
              {result.score} correct out of {result.total}
            </p>
          </div>
          <Button
            onClick={() =>
              downloadQuizPdf({
                title: result.title,
                topic: result.topic,
                score: result.score,
                total: result.total,
                completedAt: result.completedAt,
              })
            }
            className="rounded-xl bg-[#183b46] text-white hover:bg-[#234e59]"
          >
            <Download className="mr-2 h-4 w-4" />
            Download PDF
          </Button>
        </div>
        <div className="mt-8 rounded-2xl bg-[#edf5f3] p-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-[#2d8476]" />
            <p className="text-sm font-semibold text-[#315962]">
              A focused practice session, captured.
            </p>
          </div>
          <p className="mt-2 text-sm leading-6 text-[#698082]">
            This shared view shows the score and topic without exposing private
            study material or answer details.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function PlanShareCard({ plan }: { plan: any }) {
  return (
    <Card className="mt-10 overflow-hidden rounded-3xl border-[#e3ecea] bg-white shadow-[0_20px_60px_rgba(42,54,71,0.08)]">
      <CardHeader className="bg-[#fbf4e9] p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9b7247]">
          Study plan
        </p>
        <CardTitle className="mt-3 text-3xl text-[#183b46]">
          {plan.title}
        </CardTitle>
        <p className="mt-2 text-sm text-[#806f5d]">
          {new Date(plan.startDate).toLocaleDateString()} –{" "}
          {new Date(plan.endDate).toLocaleDateString()}
        </p>
      </CardHeader>
      <CardContent className="p-8">
        {plan.description && (
          <p className="text-sm leading-6 text-[#698082]">{plan.description}</p>
        )}
        <div className="mt-6 space-y-2">
          {plan.tasks.map((task: any) => (
            <div
              key={task.id}
              className="flex items-center gap-3 rounded-xl bg-[#fbfdfc] p-3"
            >
              <CalendarDays className="h-4 w-4 shrink-0 text-[#6e9f96]" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#315962]">
                  {task.title}
                </p>
                <p className="mt-1 text-xs text-[#91a19f]">
                  {new Date(task.dueAt).toLocaleString()} ·{" "}
                  {task.estimatedMinutes} min
                </p>
              </div>
              <span className="text-xs font-semibold text-[#8aa09f]">
                {task.status === "completed" ? "Done" : "Planned"}
              </span>
            </div>
          ))}
        </div>
        <Button
          onClick={() => downloadPlanPdf(plan)}
          className="mt-7 rounded-xl bg-[#183b46] text-white hover:bg-[#234e59]"
        >
          <Download className="mr-2 h-4 w-4" />
          Download PDF
        </Button>
      </CardContent>
    </Card>
  );
}

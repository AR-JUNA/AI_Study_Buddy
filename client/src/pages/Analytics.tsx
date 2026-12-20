import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import {
  Activity,
  BarChart3,
  BrainCircuit,
  Target,
  History,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader, StatCard } from "./shared";

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid #e3ecea",
  boxShadow: "0 12px 30px rgba(42,54,71,0.08)",
  fontSize: 12,
};

export default function Analytics() {
  const analytics = trpc.analytics.overview.useQuery();
  if (analytics.isLoading)
    return (
      <div className="space-y-6 px-6 py-8 sm:px-10">
        <Skeleton className="h-16 w-80" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  const data = analytics.data;
  return (
    <div className="min-h-screen bg-[#f8faf9]">
      <PageHeader
        eyebrow="Learning intelligence"
        title="See your momentum."
        description="A simple view of activity and quiz performance over the last seven days, so your next decision is easier to make."
      />
      <div className="space-y-6 px-6 py-6 sm:px-10">
        <section className="grid gap-4 md:grid-cols-3">
          <StatCard
            label="Average score"
            value={`${data?.totals.averageScore ?? 0}%`}
            detail="Across completed quizzes"
            icon={<Target className="h-4 w-4" />}
            accent="sand"
          />
          <StatCard
            label="Study actions"
            value={data?.totals.events ?? 0}
            detail="Last seven days"
            icon={<Activity className="h-4 w-4" />}
            accent="teal"
          />
          <StatCard
            label="Quizzes completed"
            value={data?.totals.quizzes ?? 0}
            detail="All-time practice"
            icon={<BrainCircuit className="h-4 w-4" />}
            accent="lilac"
          />
        </section>
        <section className="grid gap-5 xl:grid-cols-[1.4fr_0.9fr]">
          <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base text-[#183b46]">
                    Study activity
                  </CardTitle>
                  <p className="mt-1 text-xs text-[#91a19f]">
                    Materials, chats, and completed tasks
                  </p>
                </div>
                <Activity className="h-5 w-5 text-[#6e9f96]" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data?.days ?? []}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="activityFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#5ba99b"
                          stopOpacity={0.28}
                        />
                        <stop
                          offset="95%"
                          stopColor="#5ba99b"
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#edf2f1" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#94a5a4", fontSize: 11 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#94a5a4", fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      cursor={{ stroke: "#b9d8d2" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="events"
                      name="Study actions"
                      stroke="#2d8476"
                      strokeWidth={3}
                      fill="url(#activityFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base text-[#183b46]">
                    Quiz performance
                  </CardTitle>
                  <p className="mt-1 text-xs text-[#91a19f]">
                    Daily average score
                  </p>
                </div>
                <TrendingUp className="h-5 w-5 text-[#9b7247]" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data?.days ?? []}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#edf2f1" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#94a5a4", fontSize: 11 }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={value => `${value}%`}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#94a5a4", fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: number) => [
                        `${value}%`,
                        "Average score",
                      ]}
                      cursor={{ fill: "#fbf4e9" }}
                    />
                    <Bar
                      dataKey="score"
                      fill="#c7985a"
                      radius={[5, 5, 0, 0]}
                      barSize={22}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </section>
        <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
          <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base text-[#183b46]">
                    Performance by topic
                  </CardTitle>
                  <p className="mt-1 text-xs text-[#91a19f]">
                    Average and best score across your quiz attempts
                  </p>
                </div>
                <Target className="h-5 w-5 text-[#2d8476]" />
              </div>
            </CardHeader>
            <CardContent>
              {data?.topics?.length ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.topics}
                      layout="vertical"
                      margin={{ top: 10, right: 12, left: 10, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#edf2f1" horizontal={false} />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tickFormatter={value => `${value}%`}
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: "#94a5a4", fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="topic"
                        width={92}
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: "#698082", fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value: number) => [`${value}%`, "Score"]}
                      />
                      <Bar
                        dataKey="averageScore"
                        name="Average"
                        fill="#5ba99b"
                        radius={[0, 5, 5, 0]}
                        barSize={14}
                      />
                      <Bar
                        dataKey="bestScore"
                        name="Best"
                        fill="#c7985a"
                        radius={[0, 5, 5, 0]}
                        barSize={14}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="rounded-xl bg-[#fbfdfc] p-8 text-center text-sm text-[#829394]">
                  Complete quizzes to build topic-level analytics.
                </p>
              )}
            </CardContent>
          </Card>
          <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base text-[#183b46]">
                    Quiz history
                  </CardTitle>
                  <p className="mt-1 text-xs text-[#91a19f]">
                    The latest twenty completed attempts
                  </p>
                </div>
                <History className="h-5 w-5 text-[#9b7247]" />
              </div>
            </CardHeader>
            <CardContent>
              {data?.quizHistory?.length ? (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {data.quizHistory.map(attempt => {
                    const score = Math.round(
                      (attempt.score / Math.max(attempt.total, 1)) * 100
                    );
                    return (
                      <div
                        key={attempt.id}
                        className="flex items-center gap-3 rounded-xl bg-[#fbfdfc] p-3"
                      >
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${score >= 80 ? "bg-[#e0f0ed] text-[#28776d]" : "bg-[#f5eadc] text-[#9b7247]"}`}
                        >
                          {score}%
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#315962]">
                            {attempt.title}
                          </p>
                          <p className="mt-1 text-[11px] text-[#91a19f]">
                            {attempt.topic || "General study"} ·{" "}
                            {new Date(attempt.completedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="text-xs text-[#8aa09f]">
                          {attempt.score}/{attempt.total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-xl bg-[#fbfdfc] p-8 text-center text-sm text-[#829394]">
                  No quiz attempts yet.
                </p>
              )}
            </CardContent>
          </Card>
        </section>
        <Card className="rounded-xl border border-[#dce9e6] bg-[#edf5f3] shadow-none">
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#2d8476]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#183b46]">
                Use the signal, not the pressure.
              </p>
              <p className="mt-1 text-sm leading-6 text-[#698082]">
                A quiet day is information, not failure. Look for patterns
                across several days and pair your strongest study actions with
                the topics that still need practice.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

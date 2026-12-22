
"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";



type MonthlyBenchmark = {
  month: string;
  visits: number;
  customers: number;
  averageVisits: number;
  visitChange: number | null;
  customerChange: number | null;
  averageVisitChange: number | null;
  isPartialMonth: boolean;
};



type Props = {
  data: MonthlyBenchmark[];
};

type Metric = "visits" | "customers" | "averageVisits";

const metrics: { key: Metric; label: string }[] = [
  { key: "visits", label: "Service Visits" },
  { key: "customers", label: "Customers" },
  { key: "averageVisits", label: "Avg. Visits" },
];

export default function MonthlyServicePerformanceChart({
  data,
}: Props) {
  const [metric, setMetric] = useState<Metric>("visits");

  const selectedMetric = metrics.find(
    (item) => item.key === metric
  )!;

  const chartData = data.map((item) => ({
    ...item,
    label: new Date(
      `${item.month}-01T00:00:00Z`
    ).toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }),
  }));

  return (
    <section className="mt-10">
      <div className="mb-5">
        <h2 className="text-xl font-semibold">
          Monthly Service Performance
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Historical service activity across the selected
          reporting period.
        </p>
      </div>

      <div className="rounded-xl border bg-white p-6">
        <div className="mb-6 flex flex-wrap gap-2">
          {metrics.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setMetric(item.key)}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                metric === item.key
                  ? "bg-gray-900 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {chartData.length === 0 ? (
          <p className="py-12 text-center text-gray-500">
            No service activity found for this period.
          </p>
        ) : (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{
                  top: 10,
                  right: 20,
                  left: 0,
                  bottom: 10,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12 }}
                />

                <YAxis
                  tick={{ fontSize: 12 }}
                  allowDecimals={metric === "averageVisits"}
                  domain={[0, "auto"]}
                />


<Tooltip
  content={({ active, payload, label }) => {
    if (!active || !payload?.length) {
      return null;
    }

    const month = payload[0].payload as MonthlyBenchmark;

    const changeKey = {
      visits: "visitChange",
      customers: "customerChange",
      averageVisits: "averageVisitChange",
    } as const;

    const change = month[changeKey[metric]];

    const value = month[metric];

    return (
      <div className="rounded-lg border bg-white p-4 shadow-lg">
        <p className="mb-2 text-sm font-semibold text-gray-900">
          {label}
        </p>

        <p className="text-sm text-gray-700">
          {selectedMetric.label}:{" "}
          <span className="font-semibold">
            {metric === "averageVisits"
              ? value.toFixed(2)
              : value}
          </span>
        </p>


{month.isPartialMonth && (
  <p className="mt-2 text-xs font-medium text-amber-700">
    Partial Month — Reporting in Progress
  </p>
)}

<p className="mt-2 text-xs text-gray-500">
  Month-over-month:{" "}
  {month.isPartialMonth
    ? "Not available until month closes"
    : change === null
      ? "N/A"
      : `${change > 0 ? "+" : ""}${change.toFixed(1)}%`}
</p>

      </div>
    );
  }}
/>


                <Line
                  type="monotone"
                  dataKey={metric}
                  stroke="#111827"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}

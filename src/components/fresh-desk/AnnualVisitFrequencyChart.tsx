
"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type VisitFrequencyData = {
  visits: number;
  customers: number;
  percentage: number;
};

type AnnualVisitFrequencyChartProps = {
  year: string;
  data: VisitFrequencyData[];
};

export default function AnnualVisitFrequencyChart({
  year,
  data,
}: AnnualVisitFrequencyChartProps) {
  return (
    <div className="rounded-xl border bg-white p-6">
      <h3 className="mb-2 text-lg font-semibold">
        {year} Customer Visit Frequency
      </h3>

      <p className="mb-6 text-sm text-gray-500">
        Number of customers by annual service visits.
      </p>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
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
              dataKey="visits"
              allowDecimals={false}
              label={{
                value: "Annual Visits",
                position: "insideBottom",
                offset: -5,
              }}
            />

            <YAxis
              allowDecimals={false}
            />

            <Tooltip
              formatter={(value, name) => [
                value,
                name === "customers"
                  ? "Customers"
                  : String(name),
              ]}
            />

            <Bar
              dataKey="customers"
              name="Customers"
              fill="#0f766e"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type WebsiteTrafficDay = {
  date: string;
  users: number;
  sessions: number;
};

type WebsiteTrafficTrendsChartProps = {
  data: WebsiteTrafficDay[];
  days: 7 | 30 | 90;
};

function formatDate(value: string) {
  if (!/^\d{8}$/.test(value)) {
    return value;
  }

  const month = Number(value.slice(4, 6));
  const day = Number(value.slice(6, 8));

  return `${month}/${day}`;
}

export default function WebsiteTrafficTrendsChart({
  data,
  days,
}: WebsiteTrafficTrendsChartProps) {
  if (data.length === 0) {
    return (
      <p className="mt-5 text-sm text-[#5A5553]">
        Daily website traffic data is not available yet.
      </p>
    );
  }

  const chartData = data.map((day) => ({
    ...day,
    displayDate: formatDate(day.date),
  }));

  return (
    <div className="mt-6 rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6">
      <h3 className="text-lg font-semibold text-[#302C2A]">
        Website Traffic Trends
      </h3>

     <p className="mt-1 text-sm text-[#5A5553]">
  Daily website users and sessions · Previous {days} complete days
</p>

      <div className="mt-6 h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E8E2E6" />

            <XAxis
              dataKey="displayDate"
              tick={{ fontSize: 12, fill: "#5A5553" }}
              minTickGap={20}
            />

            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 12, fill: "#5A5553" }}
            />

            <Tooltip />

            <Legend />

            <Line
              type="monotone"
              dataKey="users"
              name="Website Users"
              stroke="#6D617C"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 5 }}
            />

            <Line
              type="monotone"
              dataKey="sessions"
              name="Sessions"
              stroke="#C38D85"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
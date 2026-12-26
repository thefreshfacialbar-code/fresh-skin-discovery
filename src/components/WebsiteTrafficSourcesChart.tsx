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

type TrafficSource = {
  channel: string;
  users: number;
  sessions: number;
};

type Props = {
  data: TrafficSource[];
  days: 7 | 30 | 90;
};

export default function WebsiteTrafficSourcesChart({
  data,
  days,
}: Props) {
  if (data.length === 0) {
    return (
      <p className="mt-5 text-sm text-[#5A5553]">
        Website traffic source data is not available yet.
      </p>
    );
  }

  const totalSessions = data.reduce(
    (sum, source) => sum + source.sessions,
    0
  );

  const chartData = data.slice(0, 8);

  return (
    <div className="mt-6 rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6">
      <h3 className="text-lg font-semibold text-[#302C2A]">
        Website Traffic Sources
      </h3>

      <p className="mt-1 text-sm text-[#5A5553]">
  How visitors find your website · Previous {days} complete days
</p>

      <div className="mt-6 h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 10, right: 20, left: 20, bottom: 10 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E8E2E6" />

            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fontSize: 12, fill: "#5A5553" }}
            />

            <YAxis
              type="category"
              dataKey="channel"
              width={110}
              tick={{ fontSize: 12, fill: "#5A5553" }}
            />

            <Tooltip />

            <Bar
              dataKey="sessions"
              name="Sessions"
              fill="#6D617C"
              radius={[0, 6, 6, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#DAD6DB] text-[#5A5553]">
              <th className="py-3 pr-4">Traffic Source</th>
              <th className="py-3 pr-4 text-right">Users</th>
              <th className="py-3 pr-4 text-right">Sessions</th>
              <th className="py-3 text-right">Traffic Share</th>
            </tr>
          </thead>

          <tbody>
            {data.map((source) => (
              <tr
                key={source.channel}
                className="border-b border-[#EEE9ED]"
              >
                <td className="py-3 pr-4 font-medium">
                  {source.channel}
                </td>

                <td className="py-3 pr-4 text-right">
                  {source.users.toLocaleString()}
                </td>

                <td className="py-3 pr-4 text-right">
                  {source.sessions.toLocaleString()}
                </td>

                <td className="py-3 text-right">
                  {totalSessions > 0
                    ? `${((source.sessions / totalSessions) * 100).toFixed(1)}%`
                    : "0.0%"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
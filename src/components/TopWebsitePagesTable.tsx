type WebsitePage = {
  page: string;
  views: number;
  users: number;
  averageEngagementSeconds: number;
};

type Props = {
  data: WebsitePage[];
  days: 7 | 30 | 90;
};

function formatEngagementTime(seconds: number) {
  const totalSeconds = Math.round(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;

  return `${minutes}m ${remainingSeconds.toString().padStart(2, "0")}s`;
}

export default function TopWebsitePagesTable({
  data,
  days,
}: Props) {
  if (data.length === 0) {
    return (
      <p className="mt-5 text-sm text-[#5A5553]">
        Website page analytics are not available yet.
      </p>
    );
  }

  return (
    <div className="mt-6 rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6">
      <h3 className="text-lg font-semibold text-[#302C2A]">
        Top Website Pages
      </h3>

      <p className="mt-1 text-sm text-[#5A5553]">
  Most visited pages · Previous {days} complete days
</p>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#DAD6DB] text-[#5A5553]">
              <th className="py-3 pr-4">Page</th>
              <th className="py-3 pr-4 text-right">Page Views</th>
              <th className="py-3 pr-4 text-right">Users</th>
              <th className="py-3 text-right">Avg. Engagement</th>
            </tr>
          </thead>

          <tbody>
            {data.map((page) => (
              <tr
                key={page.page}
                className="border-b border-[#EEE9ED]"
              >
                <td className="py-3 pr-4 font-medium break-all">
                  {page.page}
                </td>

                <td className="py-3 pr-4 text-right">
                  {page.views.toLocaleString()}
                </td>

                <td className="py-3 pr-4 text-right">
                  {page.users.toLocaleString()}
                </td>

                <td className="py-3 text-right">
                  {formatEngagementTime(
                    page.averageEngagementSeconds
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
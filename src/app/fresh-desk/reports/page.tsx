import "server-only";

import Link from "next/link";
import { redirect } from "next/navigation";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import {
  getWebsiteAnalytics,
  getWebsiteTrafficTrends,
  getWebsiteTrafficSources,
  getTopWebsitePages,
} from "@/lib/googleAnalytics";

import WebsiteTrafficTrendsChart from "@/components/WebsiteTrafficTrendsChart";
import WebsiteTrafficSourcesChart from "@/components/WebsiteTrafficSourcesChart";
import TopWebsitePagesTable from "@/components/TopWebsitePagesTable";
export default async function FreshDeskReportsPage() {
  const employeeSession = await requireFreshDeskOwnerAdmin();

  if (!employeeSession) {
    redirect("/fresh-desk");
  }
  const websiteAnalytics = await getWebsiteAnalytics().catch((error) => {
    console.error("Failed to load GA4 website analytics:", error);
    return null;
  });
  const skinDiscoveryAnalytics = await getWebsiteAnalytics(
  "skin-discovery"
).catch((error) => {
  console.error("Failed to load GA4 Skin Discovery analytics:", error);
  return null;
});
    const websiteTrafficTrends = await getWebsiteTrafficTrends().catch(
    (error) => {
      console.error("Failed to load GA4 website traffic trends:", error);
      return [];
    }
  );
  const skinDiscoveryTrafficTrends = await getWebsiteTrafficTrends(
  "skin-discovery"
).catch((error) => {
  console.error("Failed to load GA4 Skin Discovery traffic trends:", error);
  return [];
});
    const websiteTrafficSources = await getWebsiteTrafficSources().catch(
    (error) => {
      console.error("Failed to load GA4 website traffic sources:", error);
      return [];
    }
  );
  const skinDiscoveryTrafficSources = await getWebsiteTrafficSources(
  "skin-discovery"
).catch((error) => {
  console.error(
    "Failed to load GA4 Skin Discovery traffic sources:",
    error
  );
  return [];
});
  const topWebsitePages = await getTopWebsitePages().catch((error) => {
  console.error("Failed to load GA4 top website pages:", error);
  return [];
});
const topSkinDiscoveryPages = await getTopWebsitePages(
  "skin-discovery"
).catch((error) => {
  console.error("Failed to load GA4 Skin Discovery top pages:", error);
  return [];
});
  return (
    <main className="min-h-screen bg-[#FAF7F1] px-6 py-10 text-[#302C2A]">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/fresh-desk"
          className="text-sm font-semibold text-[#908A9B] hover:text-[#302C2A]"
        >
          ← Fresh 360
        </Link>

        <h1
          className="mt-6 text-4xl"
          style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
        >
          Reports
        </h1>

        <p className="mt-3 text-[#5A5553]">
          Fresh Desk 360 business activity and performance.
        </p>
        <section className="mt-10 grid gap-5 md:grid-cols-3">
  {[
    {
      title: "Website Analytics",
      description: "Website visitors, traffic sources, and popular pages.",
      href: "#website-analytics",
    },
    {
      title: "Fresh Desk Analytics",
      description: "Customer insights, retention, and business performance.",
      href: "#fresh-desk-analytics",
    },
    {
      title: "Skin Discovery Analytics",
      description: "Discovery engagement, activity, and conversion.",
      href: "#skin-discovery-analytics",
    },
  ].map((report) => (
    <a
      key={report.href}
      href={report.href}
      className="rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6 transition hover:border-[#908A9B] hover:shadow-sm"
    >
      <h2
        className="text-xl"
        style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
      >
        {report.title}
      </h2>

      <p className="mt-3 text-sm text-[#5A5553]">
        {report.description}
      </p>

      <p className="mt-5 text-sm font-semibold text-[#6D617C]">
        Go to Analytics ↓
      </p>
    </a>
  ))}
</section>
        <section id="website-analytics" className="mt-10 scroll-mt-8">
  <h2
    className="text-2xl"
    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
  >
    Website Analytics
  </h2>

  <p className="mt-2 text-sm text-[#5A5553]">
    Google Analytics 4 · Previous 30 complete days
  </p>
<p className="mt-2 text-xs text-slate-500">
  Users are unique within each reporting period or category.
  Adding daily users or users across traffic sources may exceed
  the overall 30-day unique-user total.
</p>
  {websiteAnalytics ? (
    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[
        {
          label: "30-Day Unique Users",
          value: websiteAnalytics.users.toLocaleString(),
        },
        {
          label: "Sessions",
          value: websiteAnalytics.sessions.toLocaleString(),
        },
        {
          label: "Engagement Rate",
          value: `${websiteAnalytics.engagementRate.toFixed(1)}%`,
        },
        {
          label: "Key Events",
          value: websiteAnalytics.keyEvents.toLocaleString(),
        },
      ].map((metric) => (
        <div
          key={metric.label}
          className="rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#908A9B]">
            {metric.label}
          </p>

          <p className="mt-3 text-3xl font-semibold">
            {metric.value}
          </p>
        </div>
      ))}
    </div>
  ) : (
    <p className="mt-5 text-sm text-[#8B5555]">
      Website analytics are temporarily unavailable.
    </p>
  )}
    <WebsiteTrafficTrendsChart data={websiteTrafficTrends} />
    <WebsiteTrafficSourcesChart data={websiteTrafficSources} />
<TopWebsitePagesTable data={topWebsitePages} />
</section>
       <section
  id="fresh-desk-analytics"
  className="mt-10 scroll-mt-8"
>
  <h2
    className="text-2xl"
    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
  >
    Fresh Desk Analytics
  </h2>

  <div className="mt-5 grid gap-5 md:grid-cols-2">

<Link
  href="/fresh-desk/customer-analytics"
  className="rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6 transition hover:border-[#908A9B] hover:shadow-sm"
>
  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#908A9B]">
    Customer Insights
  </p>

  <h2
    className="mt-3 text-2xl"
    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
  >
    Customer Analytics
  </h2>

  <p className="mt-3 text-sm text-[#5A5553]">
    Explore customer visits, retention, engagement,
    lifetime value, acquisition costs, and industry benchmarks.
  </p>

  <p className="mt-5 text-sm font-semibold text-[#6D617C]">
    View Report →
  </p>
</Link>

          
<Link
  href="/fresh-desk/sales"
  className="rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6 transition hover:border-[#908A9B] hover:shadow-sm"
>
  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#908A9B]">
    Business Performance
  </p>

  <h2
    className="mt-3 text-2xl"
    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
  >
    Sales Summary
  </h2>

  <p className="mt-3 text-sm text-[#5A5553]">
    View combined Boulevard and Shopify sales, including services,
    products, memberships, gift cards, gratuities, and events.
    Filter by date or select a reporting period.
  </p>

  <p className="mt-5 text-sm font-semibold text-[#6D617C]">
    View Report →
  </p>
</Link>
          </div>
</section>
<section
  id="skin-discovery-analytics"
  className="mt-12 scroll-mt-8"
>
  <h2
    className="text-2xl"
    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
  >
    Skin Discovery Analytics
  </h2>

  <p className="mt-2 text-sm text-[#5A5553]">
    Explore Skin Discovery website engagement, completed discoveries,
    and customer conversions.
  </p>
  {skinDiscoveryAnalytics ? (
  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {[
      {
        label: "30-Day Unique Users",
        value: skinDiscoveryAnalytics.users.toLocaleString(),
      },
      {
        label: "Sessions",
        value: skinDiscoveryAnalytics.sessions.toLocaleString(),
      },
      {
        label: "Engagement Rate",
        value: `${skinDiscoveryAnalytics.engagementRate.toFixed(1)}%`,
      },
      {
        label: "Key Events",
        value: skinDiscoveryAnalytics.keyEvents.toLocaleString(),
      },
    ].map((metric) => (
      <div
        key={metric.label}
        className="rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#908A9B]">
          {metric.label}
        </p>
        <p className="mt-3 text-3xl font-semibold">
          {metric.value}
        </p>
      </div>
    ))}
    </div>
) : (
  <p className="mt-5 text-sm text-[#8B5555]">
    Skin Discovery analytics are temporarily unavailable.
  </p>
)}

<WebsiteTrafficTrendsChart data={skinDiscoveryTrafficTrends} />
<WebsiteTrafficSourcesChart data={skinDiscoveryTrafficSources} />
<TopWebsitePagesTable data={topSkinDiscoveryPages} />
  <div className="mt-5 grid gap-5 md:grid-cols-2">
  <Link
            href="/fresh-desk/reports/skin-discovery"
            className="rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6 transition hover:border-[#908A9B] hover:shadow-sm"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#908A9B]">
              Skin Discovery
            </p>

            <h2
              className="mt-3 text-2xl"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              Skin Discovery Activity
            </h2>

            <p className="mt-3 text-sm text-[#5A5553]">
              Monitor completed discoveries, customer activity,
              experiences, and professional reviews.
            </p>

            <p className="mt-5 text-sm font-semibold text-[#6D617C]">
              View Report →
            </p>
          </Link>
          <Link
  href="/fresh-desk/reports/skin-discovery-conversion"
  className="rounded-2xl border border-[#DAD6DB] bg-[#FFFDFC] p-6 transition hover:border-[#908A9B] hover:shadow-sm"
>
  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#908A9B]">
    Skin Discovery
  </p>

  <h2
    className="mt-3 text-2xl"
    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
  >
    Skin Discovery Conversion
  </h2>

  <p className="mt-3 text-sm text-[#5A5553]">
    Track customer conversion rates and purchases following
    Skin Discovery across Boulevard and Shopify.
  </p>

  <p className="mt-5 text-sm font-semibold text-[#6D617C]">
    View Report →
  </p>
</Link>
</div>
</section>
      </div>
    </main>
  );
}
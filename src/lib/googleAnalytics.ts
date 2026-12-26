import "server-only";

import { BetaAnalyticsDataClient } from "@google-analytics/data";
export type AnalyticsSite =
  | "main-website"
  | "skin-discovery"
export type AnalyticsDateRange = 7 | 30 | 90;

function getAnalyticsDateRange(days: AnalyticsDateRange) {
  return [
    {
      startDate: `${days}daysAgo`,
      endDate: "yesterday",
    },
  ];
}
const ANALYTICS_HOSTNAMES: Record<AnalyticsSite, string[]> = {
  "main-website": [
    "www.thefreshfacialbar.com",
    "thefreshfacialbar.com",
  ],
  "skin-discovery": [
    "discovery.thefreshfacialbar.com",
  ],

};
function getHostnameFilter(site: AnalyticsSite) {
  const hostnames = ANALYTICS_HOSTNAMES[site];

  const hostnameFilter = {
    filter: {
      fieldName: "hostName",
      inListFilter: {
        values: hostnames,
        caseSensitive: false,
      },
    },
  };

  if (site === "skin-discovery") {
    return {
      andGroup: {
        expressions: [
          hostnameFilter,
          {
            notExpression: {
              filter: {
                fieldName: "pagePath",
                stringFilter: {
                  matchType: "BEGINS_WITH" as const,
                  value: "/fresh-desk",
                  caseSensitive: false,
                },
              },
            },
          },
        ],
      },
    };
  }

  return hostnameFilter;
}
function getGoogleAnalyticsClient() {
  const clientEmail = process.env.GA4_CLIENT_EMAIL;
  const privateKey = process.env.GA4_PRIVATE_KEY;

  if (!clientEmail || !privateKey) {
    throw new Error("Google Analytics credentials are not configured.");
  }

  return new BetaAnalyticsDataClient({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey.replace(/\\n/g, "\n"),
    },
  });
}

export async function getWebsiteAnalytics(
  site: AnalyticsSite = "main-website",
  days: AnalyticsDateRange = 30
) {
  const propertyId = process.env.GA4_PROPERTY_ID;

  if (!propertyId) {
    throw new Error("GA4_PROPERTY_ID is not configured.");
  }

  const client = getGoogleAnalyticsClient();

  const [response] = await client.runReport({
    property: `properties/${propertyId}`,
    dimensionFilter: getHostnameFilter(site),
  dateRanges: getAnalyticsDateRange(days),
    metrics: [
      { name: "totalUsers" },
      { name: "sessions" },
      { name: "engagementRate" },
      { name: "keyEvents" },
    ],
  });

  const values = response.rows?.[0]?.metricValues ?? [];

  return {
    users: Number(values[0]?.value ?? 0),
    sessions: Number(values[1]?.value ?? 0),
    engagementRate: Number(values[2]?.value ?? 0) * 100,
    keyEvents: Number(values[3]?.value ?? 0),
  };}
export async function getWebsiteTrafficTrends(
  site: AnalyticsSite = "main-website",
  days: AnalyticsDateRange = 30
) {
  const propertyId = process.env.GA4_PROPERTY_ID;

  if (!propertyId) {
    throw new Error("GA4_PROPERTY_ID is not configured.");
  }

  const client = getGoogleAnalyticsClient();

  const [response] = await client.runReport({
    property: `properties/${propertyId}`,
    dimensionFilter: getHostnameFilter(site),
   dateRanges: getAnalyticsDateRange(days),
    dimensions: [{ name: "date" }],
    metrics: [
      { name: "totalUsers" },
      { name: "sessions" },
    ],
    orderBys: [
      {
        dimension: {
          dimensionName: "date",
        },
      },
    ],
    limit: 100,
  });

  return (response.rows ?? []).map((row) => ({
    date: row.dimensionValues?.[0]?.value ?? "",
    users: Number(row.metricValues?.[0]?.value ?? 0),
    sessions: Number(row.metricValues?.[1]?.value ?? 0),
  }));
}
export async function getWebsiteTrafficSources(
  site: AnalyticsSite = "main-website",
  days: AnalyticsDateRange = 30
) {
  const propertyId = process.env.GA4_PROPERTY_ID;

  if (!propertyId) {
    throw new Error("GA4_PROPERTY_ID is not configured.");
  }

  const client = getGoogleAnalyticsClient();

  const [response] = await client.runReport({
    property: `properties/${propertyId}`,
    dimensionFilter: getHostnameFilter(site),
   dateRanges: getAnalyticsDateRange(days),
    dimensions: [
      { name: "sessionDefaultChannelGroup" },
    ],
    metrics: [
      { name: "totalUsers" },
      { name: "sessions" },
    ],
    orderBys: [
      {
        metric: {
          metricName: "sessions",
        },
        desc: true,
      },
    ],
    limit: 50,
  });

  return (response.rows ?? []).map((row) => ({
    channel: row.dimensionValues?.[0]?.value ?? "Unassigned",
    users: Number(row.metricValues?.[0]?.value ?? 0),
    sessions: Number(row.metricValues?.[1]?.value ?? 0),
  }));
}
export async function getTopWebsitePages(
  site: AnalyticsSite = "main-website",
  days: AnalyticsDateRange = 30
) {
  const propertyId = process.env.GA4_PROPERTY_ID;

  if (!propertyId) {
    throw new Error("GA4_PROPERTY_ID is not configured.");
  }

  const client = getGoogleAnalyticsClient();

  const [response] = await client.runReport({
    property: `properties/${propertyId}`,
    dimensionFilter: getHostnameFilter(site),
   dateRanges: getAnalyticsDateRange(days),
    dimensions: [{ name: "pagePath" }],
    metrics: [
      { name: "screenPageViews" },
      { name: "totalUsers" },
      { name: "userEngagementDuration" },
    ],
    orderBys: [
      {
        metric: { metricName: "screenPageViews" },
        desc: true,
      },
    ],
    limit: 20,
  });

  return (response.rows ?? []).map((row) => {
    const users = Number(row.metricValues?.[1]?.value ?? 0);
    const engagementSeconds = Number(
      row.metricValues?.[2]?.value ?? 0
    );

    return {
      page: row.dimensionValues?.[0]?.value ?? "/",
      views: Number(row.metricValues?.[0]?.value ?? 0),
      users,
      averageEngagementSeconds:
        users > 0 ? engagementSeconds / users : 0,
    };
  });
}
import "server-only";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireFreshDeskEmployee } from "@/lib/requireFreshDeskEmployee";

import MonthlyServicePerformanceChart from "@/components/fresh-desk/MonthlyServicePerformanceChart";

import AnnualVisitFrequencyChart from "@/components/fresh-desk/AnnualVisitFrequencyChart";

import AcquisitionSettingsForm from "./AcquisitionSettingsForm";

type CustomerAnalyticsPageProps = {
  searchParams: Promise<{
    startDate?: string;
    endDate?: string;
  }>;
};

export default async function FreshDeskCustomerAnalyticsPage({
  searchParams,
}: CustomerAnalyticsPageProps) {
  const employeeSession = await requireFreshDeskEmployee();

  if (!employeeSession) {
    redirect("/fresh-desk/login");
  }

  if (employeeSession.employee.role !== "owner_admin") {
    redirect("/fresh-desk");
  }

  const { startDate, endDate } = await searchParams;

const { data: acquisitionSettings, error: acquisitionSettingsError } =
  await supabaseAdmin
    .from("business_acquisition_settings")
    .select(`
      contribution_margin_percent,
      acquisition_allocation_percent
    `)
    .eq(
      "business_id",
      employeeSession.employee.business_id
    )
    .single();

if (acquisitionSettingsError) {
  throw new Error(
    `Could not load acquisition settings: ${acquisitionSettingsError.message}`
  );
}

const contributionMarginPercent =
  Number(acquisitionSettings.contribution_margin_percent);

const acquisitionAllocationPercent =
  Number(acquisitionSettings.acquisition_allocation_percent);

const { data: serviceVisitItems, error: serviceVisitError } =
  await supabaseAdmin
    .from("boulevard_order_items")
    .select(`
      boulevard_order_id,
      customer_id,

boulevard_orders!inner (
  customer_id,
  business_id,
  historical_order_date,
  completed_at
)

    `)
    .eq(
      "boulevard_orders.business_id",
      employeeSession.employee.business_id
    )
    .ilike("item_type", "service");

if (serviceVisitError) {
  throw new Error(
    `Could not load service visits: ${serviceVisitError.message}`
  );
}


const customerRevenueItems: Array<{
  boulevard_order_id: string;
  customer_id: string | null;
  item_type: string | null;
  initial_subtotal: number | null;
  current_subtotal: number | null;

  boulevard_orders: {
    customer_id: string | null;
    business_id: string;
    historical_order_date: string | null;
    completed_at: string | null;
  }[];

}> = [];

const revenuePageSize = 500;
let revenueOffset = 0;

while (true) {
  const { data, error } = await supabaseAdmin
    .from("boulevard_order_items")
    .select(`
      boulevard_order_id,
      customer_id,
      item_type,
      initial_subtotal,
      current_subtotal,
      boulevard_orders!inner (
        customer_id,
        business_id,
        historical_order_date,
        completed_at
      )
    `)
    .eq(
      "boulevard_orders.business_id",
      employeeSession.employee.business_id
    )
    .order("id", { ascending: true })
    .range(
      revenueOffset,
      revenueOffset + revenuePageSize - 1
    );

  if (error) {
    throw new Error(
      `Could not load customer revenue: ${error.message}`
    );
  }

  const page = data ?? [];



  customerRevenueItems.push(...page);

  if (page.length < revenuePageSize) {
    break;
  }

  revenueOffset += revenuePageSize;
}

const subtotalReductionsByOrder = new Map<string, number>();


for (const item of customerRevenueItems) {
  const reductionCents = Math.max(
    (item.initial_subtotal ?? 0) -
      (item.current_subtotal ?? 0),
    0
  );

  if (reductionCents <= 0) continue;

  const orderId = item.boulevard_order_id;

  subtotalReductionsByOrder.set(
    orderId,
    (subtotalReductionsByOrder.get(orderId) ?? 0) +
      reductionCents
  );

const itemType = (item.item_type ?? "")
  .trim()
  .toLowerCase();

}

const historicalPurchasingCustomerIds = new Set<string>();

const historicalRevenueOrderIdsForAOV = new Set<string>();

let historicalCustomerRevenueCents = 0;

let historicalRetailRevenueCents = 0;
let historicalServiceRevenueCents = 0;

for (const item of customerRevenueItems) {


const parentOrder = item.boulevard_orders as unknown as {
  customer_id: string | null;
};

const customerId =
  item.customer_id ??
  parentOrder?.customer_id ??
  null;



  if (!customerId) {
    continue;
  }

  const itemType = (item.item_type ?? "")
    .trim()
    .toLowerCase();

  if (
    ![
      "service",
      "product",
      "membership",
      "gift_card",
    ].includes(itemType)
  ) {
    continue;
  }


historicalPurchasingCustomerIds.add(customerId);

historicalRevenueOrderIdsForAOV.add(
  item.boulevard_order_id
);

historicalCustomerRevenueCents +=
  item.current_subtotal ?? 0;

if (itemType === "product") {
  historicalRetailRevenueCents +=
    item.current_subtotal ?? 0;
}

if (itemType === "service") {
  historicalServiceRevenueCents +=
    item.current_subtotal ?? 0;
}

}

const historicalPurchasingCustomerCount =
  historicalPurchasingCustomerIds.size;

const historicalCustomerRevenue =
  historicalCustomerRevenueCents / 100;

const preliminaryHistoricalCLV =
  historicalPurchasingCustomerCount > 0
    ? historicalCustomerRevenue /
      historicalPurchasingCustomerCount
    : 0;

const { data: giftCardRedemptions, error: giftCardError } =
  await supabaseAdmin
    .from("boulevard_gift_card_activity")
    .select(`
      boulevard_order_id,
      activity_type,
      amount_cents
    `)
    .eq("activity_type", "Redeemed");

if (giftCardError) {
  throw new Error(
    `Could not load gift-card redemptions: ${giftCardError.message}`
  );
}

const eligibleRedemptionRevenueByOrder =
  new Map<string, number>();

for (const item of customerRevenueItems) {
  const parentOrder = item.boulevard_orders as unknown as {
    customer_id: string | null;
  };

  const customerId =
    item.customer_id ?? parentOrder?.customer_id ?? null;

  if (!customerId) continue;

  const itemType = (item.item_type ?? "")
    .trim()
    .toLowerCase();

  if (
    !["service", "product", "membership"].includes(itemType)
  ) {
    continue;
  }

  const orderId = item.boulevard_order_id;

  eligibleRedemptionRevenueByOrder.set(
    orderId,
    (eligibleRedemptionRevenueByOrder.get(orderId) ?? 0) +
      (item.current_subtotal ?? 0)
  );
}

const giftCardRedemptionsByOrder = new Map<string, number>();

for (const redemption of giftCardRedemptions ?? []) {
  const orderId = redemption.boulevard_order_id;

  if (!orderId) continue;

  // Include only orders belonging to this business.
  if (!eligibleRedemptionRevenueByOrder.has(orderId)) {
    continue;
  }

  giftCardRedemptionsByOrder.set(
    orderId,
    (giftCardRedemptionsByOrder.get(orderId) ?? 0) +
      Math.abs(redemption.amount_cents ?? 0)
  );
}

let liveGiftCardAdjustmentCents = 0;

for (const [orderId, redeemedCents] of
  giftCardRedemptionsByOrder) {
  const eligibleCents =
    eligibleRedemptionRevenueByOrder.get(orderId) ?? 0;

  liveGiftCardAdjustmentCents += Math.min(
    redeemedCents,
    eligibleCents
  );
}


const { data: closedRefunds, error: closedRefundsError } =
  await supabaseAdmin
    .from("boulevard_refunds")
    .select(`
      boulevard_order_id,
      amount,
      boulevard_orders!inner (
        business_id,
        customer_id
      )
    `)
    .eq("refund_status", "CLOSED")
    .eq(
      "boulevard_orders.business_id",
      employeeSession.employee.business_id
    );

if (closedRefundsError) {
  throw new Error(
    `Could not load closed refunds: ${closedRefundsError.message}`
  );
}

const historicalRevenueOrderIds = new Set<string>();

for (const item of customerRevenueItems) {
  const parentOrder = item.boulevard_orders as unknown as {
    customer_id: string | null;
  };

  const customerId =
    item.customer_id ?? parentOrder?.customer_id ?? null;

  const itemType = (item.item_type ?? "")
    .trim()
    .toLowerCase();

  if (
    customerId &&
    ["service", "product", "membership", "gift_card"].includes(
      itemType
    )
  ) {
    historicalRevenueOrderIds.add(item.boulevard_order_id);
  }
}

const closedRefundAmountsByOrder = new Map<string, number>();

for (const refund of closedRefunds ?? []) {
  const orderId = refund.boulevard_order_id;

  if (!orderId) continue;

if (!historicalRevenueOrderIds.has(orderId)) {
  continue;
}

  closedRefundAmountsByOrder.set(
    orderId,
    (closedRefundAmountsByOrder.get(orderId) ?? 0) +
      (refund.amount ?? 0)
  );
}

let calculatedRefundAdjustmentCents = 0;

for (const [orderId, refundedCents] of
  closedRefundAmountsByOrder) {
  const alreadyReducedCents =
    subtotalReductionsByOrder.get(orderId) ?? 0;

  calculatedRefundAdjustmentCents += Math.max(
    refundedCents - alreadyReducedCents,
    0
  );
}

const provisionalAdjustmentCents =
  liveGiftCardAdjustmentCents +
  calculatedRefundAdjustmentCents;



const adjustedHistoricalRevenueCents =
  historicalCustomerRevenueCents -
  provisionalAdjustmentCents;

const adjustedHistoricalCLV =
  historicalPurchasingCustomerCount > 0
    ? adjustedHistoricalRevenueCents /
      100 /
      historicalPurchasingCustomerCount
    : 0;

const historicalRevenueOrderCount =
  historicalRevenueOrderIdsForAOV.size;

const historicalAverageOrderValue =
  historicalRevenueOrderCount > 0
    ? adjustedHistoricalRevenueCents /
      100 /
      historicalRevenueOrderCount
    : 0;


const adjustedRetailRevenueCents =
  historicalRetailRevenueCents -
  calculatedRefundAdjustmentCents;

const retailToServiceRevenueRatio =
  historicalServiceRevenueCents > 0
    ? adjustedRetailRevenueCents /
      historicalServiceRevenueCents
    : 0;

const estimatedCustomerContribution =
  adjustedHistoricalCLV *
  (contributionMarginPercent / 100);

const targetCustomerAcquisitionCost =
  estimatedCustomerContribution *
  (acquisitionAllocationPercent / 100);



for (const item of customerRevenueItems) {
  const parentOrder = item.boulevard_orders as unknown as {
    customer_id: string | null;
  };

  const customerId =
    item.customer_id ?? parentOrder?.customer_id ?? null;

  if (!customerId) continue;

  const itemType = (item.item_type ?? "")
    .trim()
    .toLowerCase();


}





const customerVisitKeys = new Set<string>();
const serviceCustomerIds = new Set<string>();

const monthlyVisitKeys = new Map<string, Set<string>>();
const monthlyCustomerIds = new Map<string, Set<string>>();

const annualVisitKeys = new Map<string, Set<string>>();
const annualCustomerIds = new Map<string, Set<string>>();

const serviceVisitDatesByCustomer = new Map<
  string,
  Set<string>
>();

const annualVisitsByCustomer = new Map<
  string,
  Map<string, number>
>();

const firstVisitByCustomer = new Map<string, string>();

for (const item of serviceVisitItems ?? []) {
  const order = Array.isArray(item.boulevard_orders)
    ? item.boulevard_orders[0]
    : item.boulevard_orders;

  const customerId = item.customer_id ?? order?.customer_id;

  if (!customerId) {
    continue;
  }

  const visitDate =
    order?.historical_order_date ??
    order?.completed_at?.slice(0, 10);

  if (!visitDate) {
    continue;
  }

if (!serviceVisitDatesByCustomer.has(customerId)) {
  serviceVisitDatesByCustomer.set(
    customerId,
    new Set<string>()
  );
}

serviceVisitDatesByCustomer
  .get(customerId)!
  .add(visitDate);

const previousFirstVisit =
  firstVisitByCustomer.get(customerId);

if (
  !previousFirstVisit ||
  visitDate < previousFirstVisit
) {
  firstVisitByCustomer.set(customerId, visitDate);
}

const visitYear = visitDate.slice(0, 4);

if (!annualVisitKeys.has(visitYear)) {
  annualVisitKeys.set(visitYear, new Set<string>());
}

if (!annualCustomerIds.has(visitYear)) {
  annualCustomerIds.set(visitYear, new Set<string>());
}

annualVisitKeys.get(visitYear)!.add(
  `${item.boulevard_order_id}:${customerId}`
);

annualCustomerIds.get(visitYear)!.add(customerId);

  if (startDate && visitDate < startDate) {
    continue;
  }

  if (endDate && visitDate > endDate) {
    continue;
  }

  customerVisitKeys.add(
    `${item.boulevard_order_id}:${customerId}`
  );

  serviceCustomerIds.add(customerId);

const visitMonth = visitDate.slice(0, 7);

if (!monthlyVisitKeys.has(visitMonth)) {
  monthlyVisitKeys.set(visitMonth, new Set<string>());
}

if (!monthlyCustomerIds.has(visitMonth)) {
  monthlyCustomerIds.set(visitMonth, new Set<string>());
}

monthlyVisitKeys.get(visitMonth)!.add(
  `${item.boulevard_order_id}:${customerId}`
);

monthlyCustomerIds.get(visitMonth)!.add(customerId);

}


for (const [year, visitKeys] of annualVisitKeys) {
  const customerCounts = new Map<string, number>();

  for (const visitKey of visitKeys) {
    const separatorIndex = visitKey.lastIndexOf(":");
    const customerId = visitKey.slice(separatorIndex + 1);

    customerCounts.set(
      customerId,
      (customerCounts.get(customerId) ?? 0) + 1
    );
  }

  annualVisitsByCustomer.set(year, customerCounts);
}

const allRecordedVisitDates = Array.from(
  serviceVisitDatesByCustomer.values()
).flatMap((dates) => Array.from(dates));

const latestRecordedVisitDate =
  allRecordedVisitDates.length > 0
    ? allRecordedVisitDates.sort().at(-1)!
    : null;

const ninetyDayMilliseconds =
  90 * 24 * 60 * 60 * 1000;

let eligibleNinetyDayCustomers = 0;
let returnedWithinNinetyDays = 0;

if (latestRecordedVisitDate) {
  const observationEnd = new Date(
    `${latestRecordedVisitDate}T00:00:00Z`
  ).getTime();

  for (const visitDates of serviceVisitDatesByCustomer.values()) {
    const sortedDates = Array.from(visitDates).sort();

    if (sortedDates.length === 0) {
      continue;
    }

    const firstVisit = new Date(
      `${sortedDates[0]}T00:00:00Z`
    ).getTime();

    if (
      observationEnd - firstVisit <
      ninetyDayMilliseconds
    ) {
      continue;
    }

    eligibleNinetyDayCustomers += 1;

    const returned = sortedDates.slice(1).some(
      (visitDate) => {
        const returnDate = new Date(
          `${visitDate}T00:00:00Z`
        ).getTime();

        return (
          returnDate - firstVisit <=
          ninetyDayMilliseconds
        );
      }
    );

    if (returned) {
      returnedWithinNinetyDays += 1;
    }
  }
}

const ninetyDayReturnRate =
  eligibleNinetyDayCustomers > 0
    ? (returnedWithinNinetyDays /
        eligibleNinetyDayCustomers) * 100
    : 0;

const annualCustomerRetention = Array.from(
  annualCustomerIds.keys()
)
  .sort()
  .slice(0, -1)
  .map((year) => {
    const nextYear = String(Number(year) + 1);

    const currentYearCustomers =
      annualCustomerIds.get(year) ?? new Set<string>();

    const nextYearCustomers =
      annualCustomerIds.get(nextYear);

    if (!nextYearCustomers) {
      return null;
    }

    const retainedCustomers = Array.from(
      currentYearCustomers
    ).filter((customerId) =>
      nextYearCustomers.has(customerId)
    ).length;

    const eligibleCustomers =
      currentYearCustomers.size;

    const retentionRate =
      eligibleCustomers > 0
        ? (retainedCustomers / eligibleCustomers) * 100
        : 0;

    return {
      year,
      nextYear,
      eligibleCustomers,
      retainedCustomers,
      retentionRate,
    };
  })
  .filter((row) => row !== null);

const annualVisitFrequency = Array.from(
  annualVisitsByCustomer.entries()
)
  .map(([year, customerCounts]) => {
    const totalCustomers = customerCounts.size;

    const totalVisits = Array.from(
      customerCounts.values()
    ).reduce(
      (sum, visitCount) => sum + visitCount,
      0
    );

    const averageVisits =
      totalCustomers > 0
        ? totalVisits / totalCustomers
        : 0;

    const customersWithOneVisit = Array.from(
      customerCounts.values()
    ).filter(
      (visitCount) => visitCount === 1
    ).length;

    const customersWithMultipleVisits =
      totalCustomers - customersWithOneVisit;

    return {
      year,
      totalVisits,
      totalCustomers,
      averageVisits,
      customersWithOneVisit,
      customersWithMultipleVisits,
    };
  })
  .sort((a, b) => a.year.localeCompare(b.year));

const annualVisitFrequencyDistribution = Array.from(
  annualVisitsByCustomer.entries()
)
  .map(([year, customerCounts]) => {
    const frequencyCounts = new Map<number, number>();

    for (const visitCount of customerCounts.values()) {
      frequencyCounts.set(
        visitCount,
        (frequencyCounts.get(visitCount) ?? 0) + 1
      );
    }

    const totalCustomers = customerCounts.size;

    const distribution = Array.from(
      frequencyCounts.entries()
    )
      .map(([visits, customers]) => ({
        visits,
        customers,
        percentage:
          totalCustomers > 0
            ? (customers / totalCustomers) * 100
            : 0,
      }))
      .sort((a, b) => a.visits - b.visits);

    return {
      year,
      totalCustomers,
      distribution,
    };
  })
  .sort((a, b) => a.year.localeCompare(b.year));

const recencyReferenceDate =
  latestRecordedVisitDate
    ? new Date(`${latestRecordedVisitDate}T00:00:00Z`)
    : null;

const customerVisitRecency = Array.from(
  serviceVisitDatesByCustomer.entries()
).map(([customerId, visitDates]) => {
  const latestVisitDate = Array.from(visitDates)
    .sort()
    .at(-1)!;

  const daysSinceLastVisit = recencyReferenceDate
    ? Math.round(
        (recencyReferenceDate.getTime() -
          new Date(`${latestVisitDate}T00:00:00Z`).getTime()) /
          (24 * 60 * 60 * 1000)
      )
    : 0;

  return {
    customerId,
    latestVisitDate,
    daysSinceLastVisit,
  };
});

const customerRecencySegments = [
  {
    label: "0–30 Days",
    minDays: 0,
    maxDays: 30,
  },
  {
    label: "31–60 Days",
    minDays: 31,
    maxDays: 60,
  },
  {
    label: "61–90 Days",
    minDays: 61,
    maxDays: 90,
  },
  {
    label: "91–120 Days",
    minDays: 91,
    maxDays: 120,
  },
  {
    label: "121+ Days",
    minDays: 121,
    maxDays: Infinity,
  },

].map((segment) => {
  const customers = customerVisitRecency.filter(
    (customer) =>
      customer.daysSinceLastVisit >= segment.minDays &&
      customer.daysSinceLastVisit <= segment.maxDays
  ).length;

  const percentage =
    customerVisitRecency.length > 0
      ? (customers / customerVisitRecency.length) * 100
      : 0;

  return {
    label: segment.label,
    customers,
    percentage,
  };
});

const customerFollowUpCandidates = customerVisitRecency
  .filter((customer) => customer.daysSinceLastVisit > 90)
  .sort(
    (a, b) =>
      b.daysSinceLastVisit - a.daysSinceLastVisit
  );

const customerFollowUpLinks = customerFollowUpCandidates.map(
  (customer) => ({
    ...customer,
    customerHref: `/fresh-desk/customers/${encodeURIComponent(
      customer.customerId
    )}`,
  })
);


const followUpCustomerIds = customerFollowUpLinks.map(
  (customer) => customer.customerId
);

const { data: followUpCustomerRecords, error: followUpCustomerError } =
  followUpCustomerIds.length > 0
    ? await supabaseAdmin
        .from("customers")
        .select("id, first_name, last_name")
        .eq("business_id", employeeSession.employee.business_id)
        .in("id", followUpCustomerIds)
    : {
        data: [],
        error: null,
      };

if (followUpCustomerError) {
  throw new Error(
    `Could not load follow-up customers: ${followUpCustomerError.message}`
  );
}

const followUpCustomerNames = new Map(
  (followUpCustomerRecords ?? []).map((customer) => [
    customer.id,
    [customer.first_name, customer.last_name]
      .filter(Boolean)
      .join(" ")
      .trim(),
  ])
);

const annualRepeatCustomerRates = Array.from(
  annualVisitsByCustomer.entries()
)
  .map(([year, customerCounts]) => {
    const totalCustomers = customerCounts.size;

    const repeatCustomers = Array.from(
      customerCounts.values()
    ).filter((visitCount) => visitCount >= 2).length;

    const repeatRate =
      totalCustomers > 0
        ? (repeatCustomers / totalCustomers) * 100
        : 0;

    return {
      year,
      totalCustomers,
      repeatCustomers,
      repeatRate,
    };
  })
  .sort((a, b) => a.year.localeCompare(b.year));

const annualBenchmarks = Array.from(
  annualVisitKeys.entries()
)
  .map(([year, visitKeys]) => {
    const visits = visitKeys.size;
    const customers =
      annualCustomerIds.get(year)?.size ?? 0;

    const averageVisits =
      customers > 0 ? visits / customers : 0;

    return {
      year,
      visits,
      customers,
      averageVisits,
    };
  })
  .sort((a, b) => a.year.localeCompare(b.year));

const currentReportingYear = String(new Date().getFullYear());

const annualBenchmarksWithChanges = annualBenchmarks.map(
  (year, index) => {
    const previousYear =
      index > 0 ? annualBenchmarks[index - 1] : null;

    const expectedPreviousYear = String(
      Number(year.year) - 1
    );

    const hasPreviousYear =
      previousYear?.year === expectedPreviousYear;

    const visitChange =
      hasPreviousYear && previousYear.visits > 0
        ? ((year.visits - previousYear.visits) /
            previousYear.visits) *
          100
        : null;

    const customerChange =
      hasPreviousYear && previousYear.customers > 0
        ? ((year.customers - previousYear.customers) /
            previousYear.customers) *
          100
        : null;

    const averageVisitChange =
      hasPreviousYear && previousYear.averageVisits > 0
        ? ((year.averageVisits -
            previousYear.averageVisits) /
            previousYear.averageVisits) *
          100
        : null;


return {
  ...year,
  isPartialYear: year.year === currentReportingYear,
  visitChange:
    year.year === currentReportingYear
      ? null
      : visitChange,
  customerChange:
    year.year === currentReportingYear
      ? null
      : customerChange,
  averageVisitChange:
    year.year === currentReportingYear
      ? null
      : averageVisitChange,
};

  }
);


const visitsByCustomer = new Map<string, number>();

for (const visitKey of customerVisitKeys) {
  const separatorIndex = visitKey.lastIndexOf(":");

  const customerId = visitKey.slice(separatorIndex + 1);

  visitsByCustomer.set(
    customerId,
    (visitsByCustomer.get(customerId) ?? 0) + 1
  );
}

const repeatServiceCustomers = Array.from(
  visitsByCustomer.values()
).filter((visitCount) => visitCount >= 2).length;

const customerSegments = [
  {
    name: "One-time",
    minVisits: 1,
    maxVisits: 1,
    customers: 0,
    visits: 0,
  },
  {
    name: "Occasional",
    minVisits: 2,
    maxVisits: 3,
    customers: 0,
    visits: 0,
  },
  {
    name: "Developing",
    minVisits: 4,
    maxVisits: 5,
    customers: 0,
    visits: 0,
  },
  {
    name: "Regular",
    minVisits: 6,
    maxVisits: 11,
    customers: 0,
    visits: 0,
  },
  {
    name: "Loyal",
    minVisits: 12,
    maxVisits: 19,
    customers: 0,
    visits: 0,
  },
  {
    name: "VIP / High Frequency",
    minVisits: 20,
    maxVisits: Infinity,
    customers: 0,
    visits: 0,
  },
];

for (const visitCount of visitsByCustomer.values()) {
  const segment = customerSegments.find(
    (segment) =>
      visitCount >= segment.minVisits &&
      visitCount <= segment.maxVisits
  );

  if (!segment) {
    continue;
  }

  segment.customers += 1;
  segment.visits += visitCount;
}

const monthlyBenchmarks = Array.from(
  monthlyVisitKeys.entries()
)
  .map(([month, visitKeys]) => {
    const visits = visitKeys.size;

    const customers =
      monthlyCustomerIds.get(month)?.size ?? 0;

    const averageVisits =
      customers > 0 ? visits / customers : 0;

    return {
      month,
      visits,
      customers,
      averageVisits,
    };
  })
  .sort((a, b) => a.month.localeCompare(b.month));

const today = new Date();

const currentReportingMonth = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
].join("-");

const monthlyBenchmarksWithChanges =
  monthlyBenchmarks.map((month, index) => {
    const previousMonth =
      index > 0 ? monthlyBenchmarks[index - 1] : null;

    const currentMonthDate = new Date(
      `${month.month}-01T00:00:00Z`
    );

    const expectedPreviousMonth = new Date(
      Date.UTC(
        currentMonthDate.getUTCFullYear(),
        currentMonthDate.getUTCMonth() - 1,
        1
      )
    )
      .toISOString()
      .slice(0, 7);

    const hasPreviousMonth =
      previousMonth?.month === expectedPreviousMonth;

    const visitChange =
      hasPreviousMonth && previousMonth.visits > 0
        ? ((month.visits - previousMonth.visits) /
            previousMonth.visits) *
          100
        : null;

    const customerChange =
      hasPreviousMonth && previousMonth.customers > 0
        ? ((month.customers - previousMonth.customers) /
            previousMonth.customers) *
          100
        : null;

    const averageVisitChange =
      hasPreviousMonth && previousMonth.averageVisits > 0
        ? ((month.averageVisits -
            previousMonth.averageVisits) /
            previousMonth.averageVisits) *
          100
        : null;


return {
  ...month,
  isPartialMonth: month.month === currentReportingMonth,
  visitChange:
    month.month === currentReportingMonth
      ? null
      : visitChange,
  customerChange:
    month.month === currentReportingMonth
      ? null
      : customerChange,
  averageVisitChange:
    month.month === currentReportingMonth
      ? null
      : averageVisitChange,
};

  });

const totalCustomerVisits = customerVisitKeys.size;
const uniqueServiceCustomers = serviceCustomerIds.size;

const averageVisitsPerCustomer =
  uniqueServiceCustomers > 0
    ? totalCustomerVisits / uniqueServiceCustomers
    : 0;

let newServiceCustomers = 0;
let returningServiceCustomers = 0;

for (const customerId of serviceCustomerIds) {
  const firstVisitDate =
    firstVisitByCustomer.get(customerId);

  if (!firstVisitDate) {
    continue;
  }

  const isNewCustomer =
    (!startDate || firstVisitDate >= startDate) &&
    (!endDate || firstVisitDate <= endDate);

  if (isNewCustomer) {
    newServiceCustomers += 1;
  } else {
    returningServiceCustomers += 1;
  }
}

const returningCustomerRate =
  uniqueServiceCustomers > 0
    ? (returningServiceCustomers /
        uniqueServiceCustomers) *
      100
    : 0;

const repeatCustomerRate =
  uniqueServiceCustomers > 0
    ? (repeatServiceCustomers /
        uniqueServiceCustomers) *
      100
    : 0;

const industryRepeatVisitBenchmark = {
  rate: 42,
  source: "Zenoti 2025 Beauty & Wellness Benchmark Report",
  dataYear: 2024,
  category: "Beauty & Wellness",
  comparisonType: "Directional",
};

const latestAnnualRepeatRate =
  annualRepeatCustomerRates.length > 0
    ? annualRepeatCustomerRates[
        annualRepeatCustomerRates.length - 1
      ]
    : null;

const repeatRateIndustryGap =
  latestAnnualRepeatRate
    ? latestAnnualRepeatRate.repeatRate -
      industryRepeatVisitBenchmark.rate
    : null;

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-8">

<Link
  href="/fresh-desk/reports"
  className="text-sm text-gray-500 hover:text-gray-900"
>
  ← Back to Reports
</Link>


        <h1 className="mt-4 text-3xl font-semibold">
          Customer Analytics
        </h1>

        <p className="mt-2 text-gray-600">
          Customer visits, spending, lifetime value,
          and retail purchasing behavior.
        </p>

<form
  method="GET"
  className="mt-6 flex flex-wrap items-end gap-4 rounded-xl border bg-white p-5"
>
  <div>
    <label
      htmlFor="startDate"
      className="mb-2 block text-sm font-medium text-gray-700"
    >
      Start Date
    </label>

    <input
      id="startDate"
      name="startDate"
      type="date"
      defaultValue={startDate ?? ""}
      className="rounded-lg border px-3 py-2 text-sm"
    />
  </div>

  <div>
    <label
      htmlFor="endDate"
      className="mb-2 block text-sm font-medium text-gray-700"
    >
      End Date
    </label>

    <input
      id="endDate"
      name="endDate"
      type="date"
      defaultValue={endDate ?? ""}
      className="rounded-lg border px-3 py-2 text-sm"
    />
  </div>

  <button
    type="submit"
    className="rounded-lg bg-gray-900 px-5 py-2 text-sm font-medium text-white hover:bg-gray-800"
  >
    Apply Filters
  </button>
<Link
  href={`/fresh-desk/customer-analytics?startDate=${new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
}).format(new Date())}-01-01&endDate=${new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date())}`}
  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
>
  Year to Date
</Link>
  <Link
    href="/fresh-desk/customer-analytics"
    className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900"
  >
    Clear
  </Link>
</form>

      </div>


<div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">

  <div className="rounded-xl border bg-white p-6">
    <p className="text-sm font-medium text-gray-500">
      Average Service Visits per Customer
    </p>

    <p className="mt-3 text-3xl font-semibold">
      {averageVisitsPerCustomer.toFixed(2)}
    </p>

    <p className="mt-2 text-sm text-gray-500">
      {totalCustomerVisits} visits across{" "}
      {uniqueServiceCustomers} customers
    </p>
  </div>

  <div className="rounded-xl border bg-white p-6">
    <p className="text-sm font-medium text-gray-500">
      Historical Customer Lifetime Value
    </p>

    <p className="mt-3 text-3xl font-semibold">


${adjustedHistoricalCLV.toFixed(2)}


    </p>

    <p className="mt-2 text-sm text-gray-500">
      Provisional purchaser-based CLV
    </p>

<div className="mt-4 border-t pt-3">
  <p className="text-xs font-medium text-gray-500">
    Industry Comparison
  </p>


<div className="mt-2 space-y-1">
  <p className="text-sm font-medium text-gray-700">
    Suggested Marketing Acquisition Budget
  </p>

  <p className="text-xl font-semibold">
    ${targetCustomerAcquisitionCost.toFixed(2)}
    <span className="text-xs font-normal text-gray-500">
      {" "}per new customer
    </span>
  </p>

  <p className="text-xs text-gray-500">
    Based on {contributionMarginPercent}% contribution
    margin and {acquisitionAllocationPercent}% acquisition
    allocation.
  </p>

  <p className="text-xs italic text-gray-500">
    Internal planning guideline based on observed
    customer revenue, not an industry benchmark.
  </p>
</div>

</div>

  </div>

<div className="rounded-xl border bg-white p-6">
  <p className="text-sm font-medium text-gray-500">
    Historical Average Order Value
  </p>

  <p className="mt-3 text-3xl font-semibold">
    ${historicalAverageOrderValue.toFixed(2)}
  </p>

  <p className="mt-2 text-sm text-gray-500">
    Adjusted purchaser-attributed revenue per eligible order
  </p>

<div className="mt-4 border-t pt-3">
  <p className="text-xs font-medium text-gray-500">
    Industry Comparison
  </p>


<div className="mt-2 space-y-1">
  <p className="text-sm font-medium text-gray-700">
    Non-Membership Spas: $103
  </p>

  <p className="text-sm font-medium text-gray-700">
    Membership Spas: $144
  </p>

  <p className="text-xs text-gray-500">
    Zenoti 2026 Beauty & Wellness Benchmark Report
    — 2025 data, median ticket values.
  </p>

  <p className="text-xs italic text-gray-500">
    Directional comparison: spa ticket values are
    not directly equivalent to revenue per eligible order.
  </p>
</div>

</div>

</div>

<div className="rounded-xl border bg-white p-6">
  <p className="text-sm font-medium text-gray-500">
    Retail-to-Service Revenue Ratio
  </p>

  <p className="mt-3 text-3xl font-semibold">
    {(retailToServiceRevenueRatio * 100).toFixed(2)}%
  </p>

  <p className="mt-2 text-sm text-gray-500">
    Refund-adjusted retail revenue relative to service revenue
  </p>

<div className="mt-4 border-t pt-3">
  <p className="text-xs font-medium text-gray-500">
    Industry Comparison
  </p>


<div className="mt-2 space-y-1">
  <p className="text-sm font-medium text-gray-700">
    Facial Spa Reference: 21–30%
  </p>

  <p className="text-xs text-gray-500">
    ISPA 2024 Retail Survey — facial retail-to-service
    ratio band reported by 20% of surveyed spas.
  </p>

  <p className="text-xs italic text-gray-500">
    Directional comparison; not an industry average.
  </p>
</div>

</div>

</div>

<div className="rounded-xl border bg-white p-6">
  <p className="text-sm font-medium text-gray-500">
    Target Customer Acquisition Cost
  </p>

  <p className="mt-3 text-3xl font-semibold">
    ${targetCustomerAcquisitionCost.toFixed(2)}
  </p>

  <p className="mt-2 text-sm text-gray-500">
    Based on {contributionMarginPercent}% contribution
    margin and {acquisitionAllocationPercent}% acquisition
    allocation
  </p>

</div>

</div>
<AcquisitionSettingsForm
  contributionMarginPercent={contributionMarginPercent}
  acquisitionAllocationPercent={acquisitionAllocationPercent}
/>
<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Customer Engagement Segments
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      Service visit frequency by customer.
      Annual benchmarks apply to full-year reporting periods.
    </p>
  </div>

  <div className="overflow-hidden rounded-xl border bg-white">
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50 text-left text-gray-600">
          <tr>
            <th className="px-5 py-4 font-medium">
              Segment
            </th>
            <th className="px-5 py-4 font-medium">
              Customers
            </th>
            <th className="px-5 py-4 font-medium">
              Visits
            </th>
            <th className="px-5 py-4 font-medium">
              % of Customers
            </th>
            <th className="px-5 py-4 font-medium">
              % of Visits
            </th>
          </tr>
        </thead>

        <tbody className="divide-y">
          {customerSegments.map((segment) => (
            <tr key={segment.name}>
              <td className="px-5 py-4 font-medium">
                {segment.name}
              </td>

              <td className="px-5 py-4">
                {segment.customers}
              </td>

              <td className="px-5 py-4">
                {segment.visits}
              </td>

              <td className="px-5 py-4">
                {uniqueServiceCustomers > 0
                  ? (
                      (segment.customers /
                        uniqueServiceCustomers) *
                      100
                    ).toFixed(2)
                  : "0.00"}
                %
              </td>

              <td className="px-5 py-4">
                {totalCustomerVisits > 0
                  ? (
                      (segment.visits /
                        totalCustomerVisits) *
                      100
                    ).toFixed(2)
                  : "0.00"}
                %
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
</section>




<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Customer Retention Overview
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      New and returning service customers within the
      selected reporting period.
    </p>
  </div>

  <div className="grid gap-6 md:grid-cols-3">
    <div className="rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-500">
        New Customers
      </p>
      <p className="mt-2 text-3xl font-semibold">
        {newServiceCustomers}
      </p>
    </div>

    <div className="rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-500">
        Returning Customers
      </p>
      <p className="mt-2 text-3xl font-semibold">
        {returningServiceCustomers}
      </p>
    </div>

    <div className="rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-500">
        Returning Customer Share
      </p>
      <p className="mt-2 text-3xl font-semibold">
        {returningCustomerRate.toFixed(1)}%
      </p>
    </div>

<div className="rounded-xl border bg-white p-6">
  <p className="text-sm text-gray-500">
    Repeat Customer Rate
  </p>

  <p className="mt-2 text-3xl font-semibold">
    {repeatCustomerRate.toFixed(1)}%
  </p>

  <p className="mt-2 text-xs text-gray-500">
    {repeatServiceCustomers} customers with 2+
    visits during the selected period
  </p>

  <div className="mt-4 border-t pt-3">
    <p className="text-sm text-gray-600">
      Industry Benchmark:{" "}
      <span className="font-semibold">
        {industryRepeatVisitBenchmark.rate}%
      </span>
    </p>

    <p className="mt-1 text-xs text-gray-500">
      {industryRepeatVisitBenchmark.category} ·{" "}
      {industryRepeatVisitBenchmark.dataYear}
    </p>

    <p className="mt-1 text-xs text-gray-400">
      Directional comparison ·{" "}
      {industryRepeatVisitBenchmark.source}
    </p>
  </div>
</div>

  </div>
</section>


<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Customer Visit Recency
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      Customers grouped by the number of days since
      their most recent completed service visit.
    </p>

    <p className="mt-2 text-xs text-gray-500">
      Reference date:{" "}
      {latestRecordedVisitDate ?? "No service history"}
    </p>
  </div>

  <div className="grid gap-4 md:grid-cols-5">
    {customerRecencySegments.map((segment) => (
      <div
        key={segment.label}
        className="rounded-xl border bg-white p-5"
      >
        <p className="text-sm text-gray-500">
          {segment.label}
        </p>

        <p className="mt-2 text-3xl font-semibold">
          {segment.customers}
        </p>

        <p className="mt-2 text-sm font-medium">
          {segment.percentage.toFixed(1)}%
        </p>

        <p className="mt-1 text-xs text-gray-500">
          of service customers
        </p>
      </div>
    ))}
  </div>

  <p className="mt-4 text-xs text-gray-500">
    Recency is calculated from the latest recorded
    Boulevard service date, not today's date.
    These categories indicate time since last visit,
    not whether a customer is overdue for treatment.
  </p>
</section>

<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Customer Follow-Up Opportunities
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      Customers whose last recorded service visit
      was more than 90 days before the reference date.
    </p>
  </div>

  <div className="overflow-x-auto rounded-xl border bg-white">
    <table className="w-full text-left text-sm">
      <thead className="border-b bg-gray-50">
        <tr>
          <th className="p-4">Customer</th>
          <th className="p-4">Last Service</th>
          <th className="p-4">Days Since Visit</th>
          <th className="p-4">Profile</th>
        </tr>
      </thead>

      <tbody>
        {customerFollowUpLinks.map((customer) => (
          <tr
            key={customer.customerId}
            className="border-b last:border-b-0"
          >

<td className="p-4">
  {followUpCustomerNames.get(customer.customerId) ||
    customer.customerId}
</td>


            <td className="p-4">
              {customer.latestVisitDate}
            </td>

            <td className="p-4">
              {customer.daysSinceLastVisit}
            </td>

            <td className="p-4">
              <Link
                href={customer.customerHref}
                className="font-medium text-teal-700 hover:underline"
              >
                View Customer
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>

  <p className="mt-4 text-xs text-gray-500">
    Based on recorded Boulevard service history.
    Customers are potential follow-up opportunities,
    not necessarily overdue for treatment.
  </p>
</section>

<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Annual Visit Frequency Distribution
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      Number and percentage of customers by annual
      service visit frequency.
    </p>
  </div>


{annualVisitFrequencyDistribution.map((yearData) => (
  <div key={yearData.year} className="mb-8">
    <AnnualVisitFrequencyChart
      year={yearData.year}
      data={yearData.distribution}
    />

    <div
      key={yearData.year}
      className="mb-6 overflow-x-auto rounded-xl border bg-white"
    >
      <div className="border-b bg-gray-50 p-4">
        <h3 className="font-semibold">
          {yearData.year}
          {yearData.year === currentReportingYear
            ? " — Partial Year"
            : ""}
        </h3>
        <p className="mt-1 text-xs text-gray-500">
          {yearData.totalCustomers} service customers
        </p>
      </div>

      <table className="w-full text-left text-sm">
        <thead className="border-b">
          <tr>
            <th className="p-4">Annual Visits</th>
            <th className="p-4">Customers</th>
            <th className="p-4">Share of Customers</th>
          </tr>
        </thead>

        <tbody>
          {yearData.distribution.map((row) => (
            <tr
              key={row.visits}
              className="border-b last:border-b-0"
            >
              <td className="p-4">
                {row.visits}
              </td>

              <td className="p-4">
                {row.customers}
              </td>

              <td className="p-4">
                {row.percentage.toFixed(1)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>

    </div>
  </div>
))}


  <p className="mt-4 text-xs text-gray-500">
    Based on distinct Boulevard service orders.
    Customer percentages total approximately 100%
    per year, subject to rounding.
  </p>
</section>

<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Annual Visit Frequency
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      Service visit frequency and customer behavior
      by calendar year.
    </p>
  </div>

  <div className="overflow-x-auto rounded-xl border bg-white">
    <table className="w-full text-left text-sm">
      <thead className="border-b bg-gray-50">
        <tr>
          <th className="p-4">Year</th>
          <th className="p-4">Service Visits</th>
          <th className="p-4">Customers</th>
          <th className="p-4">Avg. Visits</th>
          <th className="p-4">One Visit</th>
          <th className="p-4">Multiple Visits</th>
          <th className="p-4">Status</th>
        </tr>
      </thead>

      <tbody>
        {annualVisitFrequency.map((row) => (
          <tr
            key={row.year}
            className="border-b last:border-b-0"
          >
            <td className="p-4 font-medium">
              {row.year}
            </td>

            <td className="p-4">
              {row.totalVisits}
            </td>

            <td className="p-4">
              {row.totalCustomers}
            </td>

            <td className="p-4 font-semibold">
              {row.averageVisits.toFixed(2)}
            </td>

            <td className="p-4">
              {row.customersWithOneVisit}
            </td>

            <td className="p-4">
              {row.customersWithMultipleVisits}
            </td>

            <td className="p-4">
              {row.year === currentReportingYear
                ? "Partial Year"
                : "Completed"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>

  <p className="mt-4 text-xs text-gray-500">
    Based on distinct Boulevard service orders.
    Current-year figures are year-to-date.
    Historical results depend on available imported data.
  </p>
</section>

<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Annual Customer Retention
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      Measures customers who received a service in one
      calendar year and returned in the following year.
    </p>
  </div>

  {annualCustomerRetention.length === 0 ? (
    <div className="rounded-xl border bg-white p-6">
      <p className="text-lg font-semibold">
        Awaiting Multi-Year Service History
      </p>

      <p className="mt-2 text-sm text-gray-500">
        Annual customer retention will become available
        when service visits are recorded across
        consecutive calendar years.
      </p>
    </div>
  ) : (
    <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-gray-50">
          <tr>
            <th className="p-4">Period</th>
            <th className="p-4">Prior-Year Customers</th>
            <th className="p-4">Retained Customers</th>
            <th className="p-4">Retention Rate</th>
            <th className="p-4">Status</th>
          </tr>
        </thead>

        <tbody>
          {annualCustomerRetention.map((row) => {
            const isPartialYear =
              row.nextYear === currentReportingYear;

            return (
              <tr
                key={`${row.year}-${row.nextYear}`}
                className="border-b last:border-b-0"
              >
                <td className="p-4">
                  {row.year}–{row.nextYear}
                </td>

                <td className="p-4">
                  {row.eligibleCustomers}
                </td>

                <td className="p-4">
                  {row.retainedCustomers}
                </td>

                <td className="p-4 font-semibold">
                  {row.retentionRate.toFixed(1)}%
                </td>

                <td className="p-4">
                  {isPartialYear
                    ? "In Progress"
                    : "Completed"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  )}

  <p className="mt-4 text-xs text-gray-500">
    Retention is based on completed Boulevard service
    history. Current-year retention is preliminary
    until the reporting year is complete.
  </p>
</section>

<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Customer Return Performance
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      Measures customers who returned for another
      service within 90 days of their first recorded visit.
    </p>
  </div>

  <div className="grid gap-6 md:grid-cols-3">
    <div className="rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-500">
        90-Day Return Rate
      </p>

      <p className="mt-2 text-3xl font-semibold">
        {eligibleNinetyDayCustomers > 0
          ? `${ninetyDayReturnRate.toFixed(1)}%`
          : "N/A"}
      </p>

      <p className="mt-2 text-xs text-gray-500">
        Eligible customer cohort
      </p>
    </div>

    <div className="rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-500">
        Returned Within 90 Days
      </p>

      <p className="mt-2 text-3xl font-semibold">
        {returnedWithinNinetyDays}
      </p>

      <p className="mt-2 text-xs text-gray-500">
        Customers with a subsequent service visit
      </p>
    </div>

    <div className="rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-500">
        Eligible Customers
      </p>

      <p className="mt-2 text-3xl font-semibold">
        {eligibleNinetyDayCustomers}
      </p>

      <p className="mt-2 text-xs text-gray-500">
        At least 90 days of observable history
      </p>
    </div>
  </div>

  <p className="mt-4 text-xs text-gray-500">
    Based on distinct service dates from Boulevard
    history. Customers without a complete 90-day
    observation window are excluded. Results reflect
    first recorded visits, which may not be first-ever visits.
  </p>
</section>

<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Fresh Facial Bar vs. Industry
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      Annual repeat customer performance compared with
      published beauty and wellness industry research.
    </p>
  </div>

  <div className="grid gap-6 md:grid-cols-3">
    <div className="rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-500">
        Fresh Facial Bar
      </p>

      <p className="mt-2 text-3xl font-semibold">
        {latestAnnualRepeatRate
          ? `${latestAnnualRepeatRate.repeatRate.toFixed(1)}%`
          : "N/A"}
      </p>

      <p className="mt-2 text-xs text-gray-500">
        {latestAnnualRepeatRate
          ? `${latestAnnualRepeatRate.year} repeat customer rate (2+ visits)`
          : "No annual service history available"}
      </p>
    </div>

    <div className="rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-500">
        Industry Benchmark
      </p>

      <p className="mt-2 text-3xl font-semibold">
        {industryRepeatVisitBenchmark.rate.toFixed(1)}%
      </p>

      <p className="mt-2 text-xs text-gray-500">
        {industryRepeatVisitBenchmark.category} —
        {" "}{industryRepeatVisitBenchmark.dataYear}
      </p>
    </div>

    <div className="rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-500">
        Difference vs. Industry
      </p>

      <p className="mt-2 text-3xl font-semibold">
        {repeatRateIndustryGap === null
          ? "N/A"
          : `${repeatRateIndustryGap > 0 ? "+" : ""}${repeatRateIndustryGap.toFixed(1)} pp`}
      </p>

      <p className="mt-2 text-xs text-gray-500">
        Percentage-point difference
      </p>
    </div>
  </div>

  <p className="mt-4 text-xs text-gray-500">
    Source: {industryRepeatVisitBenchmark.source}.
    Comparison: {industryRepeatVisitBenchmark.comparisonType}.
    Industry results include a broader business mix.
    Current-year figures may be incomplete.
  </p>
</section>

<MonthlyServicePerformanceChart
  data={monthlyBenchmarksWithChanges}
/>

<section className="mt-10">
  <div className="mb-5">
    <h2 className="text-xl font-semibold">
      Annual Customer Visit Benchmarks
    </h2>

    <p className="mt-1 text-sm text-gray-500">
      Historical annual service activity, independent
      of the selected reporting period.
    </p>
  </div>

  <div className="overflow-x-auto rounded-xl border bg-white">
    <table className="min-w-full text-sm">
      <thead className="bg-gray-50 text-left text-gray-600">

<tr>
  <th className="px-5 py-4 font-medium">
    Year
  </th>
  <th className="px-5 py-4 font-medium">
    Service Visits
  </th>
  <th className="px-5 py-4 font-medium">
    Visits YoY
  </th>
  <th className="px-5 py-4 font-medium">
    Service Customers
  </th>
  <th className="px-5 py-4 font-medium">
    Customers YoY
  </th>
  <th className="px-5 py-4 font-medium">
    Avg. Visits
  </th>
  <th className="px-5 py-4 font-medium">
    Avg. Visits YoY
  </th>
</tr>

      </thead>

      <tbody className="divide-y">

{annualBenchmarksWithChanges.map((year) => (

          <tr key={year.year}>

<td className="px-5 py-4 font-medium">
  <div className="flex flex-wrap items-center gap-2">
    <span>{year.year}</span>

    {year.isPartialYear && (
      <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
        Partial Year
      </span>
    )}
  </div>
</td>


<td className="px-5 py-4">
  {year.visits}
</td>

<td className="px-5 py-4">
  {year.visitChange === null
    ? "N/A"
    : `${year.visitChange > 0 ? "+" : ""}${year.visitChange.toFixed(1)}%`}
</td>

<td className="px-5 py-4">
  {year.customers}
</td>

<td className="px-5 py-4">
  {year.customerChange === null
    ? "N/A"
    : `${year.customerChange > 0 ? "+" : ""}${year.customerChange.toFixed(1)}%`}
</td>

<td className="px-5 py-4">
  {year.averageVisits.toFixed(2)}
</td>

<td className="px-5 py-4">
  {year.averageVisitChange === null
    ? "N/A"
    : `${year.averageVisitChange > 0 ? "+" : ""}${year.averageVisitChange.toFixed(1)}%`}
</td>

          </tr>
        ))}
      </tbody>
    </table>
  </div>
</section>




    </main>
  );
}
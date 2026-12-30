import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireFreshDeskEmployee } from "@/lib/requireFreshDeskEmployee";

type SalesPageProps = {
  searchParams: Promise<{
    startDate?: string;
    endDate?: string;
  }>;
};

export default async function FreshDeskSalesPage({
  searchParams,
}: SalesPageProps) {
  const employeeSession = await requireFreshDeskEmployee();

  if (!employeeSession) {
    redirect("/fresh-desk/login");
  }

  if (employeeSession.employee.role !== "owner_admin") {
    redirect("/fresh-desk");
  }
  const { data: productCostRecords, error: productCostError } =
  await supabaseAdmin
    .from("products")
    .select(
  "id, name, brand, category, boulevard_product_id, shopify_variant_id, unit_cost"
)
    .eq("business_id", employeeSession.employee.business_id);

if (productCostError) {
  throw new Error(
    `Could not load product costs: ${productCostError.message}`
  );
}
type ProductSalesClassification = {
  brand: string;
  category: string;
};

const productClassificationByName = new Map<
  string,
  ProductSalesClassification | null
>();

for (const product of productCostRecords ?? []) {
  const normalizedName = product.name?.trim().toLowerCase();

  if (!normalizedName) {
    continue;
  }

  if (productClassificationByName.has(normalizedName)) {
    // Duplicate product names cannot be matched reliably.
    productClassificationByName.set(normalizedName, null);
    continue;
  }

  productClassificationByName.set(normalizedName, {
    brand: product.brand?.trim() || "Unknown Brand",
    category: product.category?.trim() || "Uncategorized",
  });
}
const productCostByName = new Map<
  string,
  number | null
>();

for (const product of productCostRecords ?? []) {
  const normalizedName = product.name?.trim().toLowerCase();

  if (!normalizedName) {
    continue;
  }

  if (productCostByName.has(normalizedName)) {
    // Avoid selecting an arbitrary cost when names are duplicated.
    productCostByName.set(normalizedName, null);
    continue;
  }

  productCostByName.set(
    normalizedName,
    product.unit_cost === null
      ? null
      : Number(product.unit_cost)
  );
}
const productClassificationByShopifyVariantId = new Map<
  string,
  ProductSalesClassification | null
>();

for (const product of productCostRecords ?? []) {
  const variantId = product.shopify_variant_id?.trim();

  if (!variantId) {
    continue;
  }

  if (productClassificationByShopifyVariantId.has(variantId)) {
    // Duplicate variant IDs cannot be classified reliably.
    productClassificationByShopifyVariantId.set(variantId, null);
    continue;
  }

  productClassificationByShopifyVariantId.set(variantId, {
    brand: product.brand?.trim() || "Unknown Brand",
    category: product.category?.trim() || "Uncategorized",
  });
}
const productCostByShopifyVariantId = new Map<
  string,
  number | null
>();

for (const product of productCostRecords ?? []) {
  const variantId = product.shopify_variant_id?.trim();

  if (!variantId) {
    continue;
  }

  if (productCostByShopifyVariantId.has(variantId)) {
    // Duplicate variant IDs are ambiguous.
    productCostByShopifyVariantId.set(variantId, null);
    continue;
  }

  productCostByShopifyVariantId.set(
    variantId,
    product.unit_cost === null
      ? null
      : Number(product.unit_cost)
  );
}
const boulevardOrders: {
  id: string;
  completed_at: string | null;
  historical_order_date: string | null;
}[] = [];

const boulevardPageSize = 500;

for (let offset = 0; ; offset += boulevardPageSize) {
  const { data, error } = await supabaseAdmin
    .from("boulevard_orders")
    .select("id, completed_at, historical_order_date")
    .eq("business_id", employeeSession.employee.business_id)
    .order("id", { ascending: true })
    .range(offset, offset + boulevardPageSize - 1);

  if (error) {
    throw new Error(
      `Could not load Boulevard sales: ${error.message}`
    );
  }

  boulevardOrders.push(...(data ?? []));

  if ((data?.length ?? 0) < boulevardPageSize) {
    break;
  }
}


console.log(
  "Sales Summary Boulevard orders loaded:",
  boulevardOrders?.length ?? 0
);
const params = await searchParams;

const isValidDate = (value?: string) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`)
    .toISOString()
    .slice(0, 10) === value;

const reportStartDate = isValidDate(params.startDate)
  ? params.startDate!
  : "2026-12-01";

const reportEndDate = isValidDate(params.endDate)
  ? params.endDate!
  : "2026-12-14";

const boulevardOrderIds = (boulevardOrders ?? [])
  .filter((order) => {
    const saleDate = order.historical_order_date
      ? order.historical_order_date
      : order.completed_at
        ? new Date(order.completed_at).toLocaleDateString("en-CA", {
            timeZone: "America/New_York",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          })
        : null;

    if (!saleDate) return false;

    return (
      saleDate >= reportStartDate &&
      saleDate <= reportEndDate
    );
  })
  .map((order) => order.id);

const boulevardItems: {
  boulevard_order_id: string;
  item_type: string | null;
  item_name: string | null;
  quantity: number | null;
  current_subtotal: number | null;
}[] = [];

const boulevardItemPageSize = 500;
const boulevardOrderBatchSize = 100;

for (
  let batchStart = 0;
  batchStart < boulevardOrderIds.length;
  batchStart += boulevardOrderBatchSize
) {
  const orderIdBatch = boulevardOrderIds.slice(
    batchStart,
    batchStart + boulevardOrderBatchSize
  );

  for (
    let offset = 0;
    ;
    offset += boulevardItemPageSize
  ) {
    const { data, error } = await supabaseAdmin
      .from("boulevard_order_items")
      .select(
  "boulevard_order_id, item_type, item_name, quantity, current_subtotal"
)
      .in("boulevard_order_id", orderIdBatch)
      .order("boulevard_order_id", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + boulevardItemPageSize - 1);

    if (error) {
      throw new Error(
        `Could not load Boulevard line items: ${error.message}`
      );
    }

    boulevardItems.push(...(data ?? []));

    if ((data?.length ?? 0) < boulevardItemPageSize) {
      break;
    }
  }
}



console.log(
  "Sales Summary Boulevard line items loaded:",
  boulevardItems?.length ?? 0
);
type SalesItemSummary = {
  category: string;
  itemName: string;
  productBrand?: string;
  productCategory?: string;
  quantity: number;
  totalSales: number;
  source: "Boulevard" | "Shopify";

  unitCost?: number | null;
  totalCost?: number | null;
  grossProfit?: number | null;
  grossMarginPercent?: number | null;
};
const salesByItem: SalesItemSummary[] = [];
const boulevardSales = {
  service: 0,
  product: 0,
  membership: 0,
  gift_card: 0,
  gratuity: 0,
};

for (const item of boulevardItems ?? []) {
  const category = item.item_type as keyof typeof boulevardSales;

  if (category in boulevardSales) {
  boulevardSales[category] += Number(item.current_subtotal ?? 0);

  const itemName = item.item_name?.trim() || "Unnamed Item";
  const quantity = Number(item.quantity ?? 0);
  const totalSales = Number(item.current_subtotal ?? 0) / 100;
const normalizedItemName = itemName.toLowerCase();
const productClassification =
  category === "product"
    ? productClassificationByName.get(normalizedItemName)
    : null;

const productBrand =
  category === "product"
    ? productClassification?.brand ?? "Unknown Brand"
    : undefined;
if (category === "product" && productBrand === "Unknown Brand") {
  
}
const productCategory =
  category === "product"
    ? productClassification?.category ?? "Uncategorized"
    : undefined;
const unitCost =
  category === "product"
    ? (productCostByName.get(normalizedItemName) ?? null)
    : null;
  const existingItem = salesByItem.find(
  (entry) =>
    entry.source === "Boulevard" &&
    entry.category === category &&
    entry.itemName === itemName &&
    entry.productBrand === productBrand &&
    entry.productCategory === productCategory
);

  if (existingItem) {
  existingItem.quantity += quantity;
  existingItem.totalSales += totalSales;
} else {
  salesByItem.push({
    source: "Boulevard",
    category,
    itemName,
    productBrand,
    productCategory,
    quantity,
    totalSales,
    unitCost,
  });
}
}
}

for (const category of Object.keys(boulevardSales) as Array<
  keyof typeof boulevardSales
>) {
  boulevardSales[category] =
    Math.round(boulevardSales[category]) / 100;
}

console.log("Sales Summary Boulevard totals:", boulevardSales);
const getEasternMidnightUTC = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);

  const utcMidnight = new Date(
    Date.UTC(year, month - 1, day)
  );

  const easternTime = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "2-digit",
    hourCycle: "h23",
  }).format(utcMidnight);

  const offsetHours = Number(easternTime) === 19 ? 5 : 4;

  return new Date(
    utcMidnight.getTime() + offsetHours * 60 * 60 * 1000
  ).toISOString();
};

const endDateExclusive = new Date(
  `${reportEndDate}T00:00:00Z`
);

endDateExclusive.setUTCDate(
  endDateExclusive.getUTCDate() + 1
);
for (const entry of salesByItem) {
  if (entry.source !== "Boulevard" || entry.category !== "product") {
    continue;
  }

  entry.totalCost =
    entry.unitCost === null || entry.unitCost === undefined
      ? null
      : entry.quantity * entry.unitCost;
      entry.grossProfit =
  entry.totalCost === null
    ? null
    : entry.totalSales - entry.totalCost;

entry.grossMarginPercent =
  entry.grossProfit === null || entry.totalSales === 0
    ? null
    : (entry.grossProfit / entry.totalSales) * 100;
}
const shopifyStartUTC =
  getEasternMidnightUTC(reportStartDate);

const shopifyEndUTC =
  getEasternMidnightUTC(
    endDateExclusive.toISOString().slice(0, 10)
  );
const shopifyOrders: {
  id: string;
  financial_status: string | null;
  subtotal: number | null;
  total_tax: number | null;
  total_price: number | null;
  order_created_at: string | null;
}[] = [];

const shopifyPageSize = 500;

for (let offset = 0; ; offset += shopifyPageSize) {
  const { data, error } = await supabaseAdmin
    .from("shopify_orders")
    .select(
      "id, financial_status, subtotal, total_tax, total_price, order_created_at"
    )
    .eq("business_id", employeeSession.employee.business_id)
    .gte("order_created_at", shopifyStartUTC)
    .lt("order_created_at", shopifyEndUTC)
    .order("id", { ascending: true })
    .range(offset, offset + shopifyPageSize - 1);

  if (error) {
    throw new Error(
      `Could not load Shopify sales: ${error.message}`
    );
  }

  shopifyOrders.push(...(data ?? []));

  if ((data?.length ?? 0) < shopifyPageSize) {
    break;
  }
}



console.log(
  "Sales Summary Shopify orders loaded:",
  shopifyOrders?.length ?? 0
);
const shopifyOrderIds = (shopifyOrders ?? []).map(
  (order) => order.id
);

const shopifyItems: {
  shopify_order_id: string;
  shopify_variant_id: string | null;
  item_type: string | null;
  product_name: string | null;
  variant_name: string | null;
  quantity: number | null;
  current_quantity: number | null;
  total_price: number | null;
}[] = [];

const shopifyItemPageSize = 500;
const shopifyOrderBatchSize = 100;

for (
  let batchStart = 0;
  batchStart < shopifyOrderIds.length;
  batchStart += shopifyOrderBatchSize
) {
  const orderIdBatch = shopifyOrderIds.slice(
    batchStart,
    batchStart + shopifyOrderBatchSize
  );

  for (let offset = 0; ; offset += shopifyItemPageSize) {
    const { data, error } = await supabaseAdmin
      .from("shopify_order_items")
.select(
  "shopify_order_id, shopify_variant_id, item_type, product_name, variant_name, quantity, current_quantity, total_price"
)
      .in("shopify_order_id", orderIdBatch)
      .order("shopify_order_id", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + shopifyItemPageSize - 1);

    if (error) {
      throw new Error(
        `Could not load Shopify line items: ${error.message}`
      );
    }

    shopifyItems.push(...(data ?? []));

    if ((data?.length ?? 0) < shopifyItemPageSize) {
      break;
    }
  }
}



console.log(
  "Sales Summary Shopify line items loaded:",
  shopifyItems?.length ?? 0
);
console.log("Sales Summary data volume:", {
  boulevardOrders: boulevardOrders?.length ?? 0,
  boulevardItems: boulevardItems?.length ?? 0,
  shopifyOrders: shopifyOrders?.length ?? 0,
  shopifyItems: shopifyItems?.length ?? 0,
});
const shopifySales = {
  product: 0,
  event: 0,
  gift_card: 0,
};

for (const order of shopifyOrders ?? []) {
  if (order.financial_status?.toUpperCase() !== "PAID") {
    continue;
  }

  const orderItems = (shopifyItems ?? []).filter(
    (item) => item.shopify_order_id === order.id
  );

  const categories = new Set(
    orderItems.map((item) => item.item_type)
  );

  if (categories.size !== 1) {
    console.warn(
      "Skipping Shopify order with mixed or missing categories:",
      order.id
    );
    continue;
  }

  const category = orderItems[0]
    .item_type as keyof typeof shopifySales;

  if (category in shopifySales) {
  shopifySales[category] += Number(order.total_price ?? 0);

  const eligibleItems = orderItems.filter(
    (item) => item.item_type === category
  );

  const lineTotal = eligibleItems.reduce(
    (sum, item) => sum + Number(item.total_price ?? 0),
    0
  );

  const orderTotal = Number(order.total_price ?? 0);

  for (const item of eligibleItems) {
    const productName =
      item.product_name?.trim() || "Unnamed Item";

    const variantName = item.variant_name?.trim();

    const itemName =
      variantName &&
      variantName.toLowerCase() !== "default title"
        ? `${productName} — ${variantName}`
        : productName;

    const quantity = Number(
      item.current_quantity ?? item.quantity ?? 0
    );
const shopifyVariantId = item.shopify_variant_id?.trim();
const productClassification =
  category === "product" && shopifyVariantId
    ? productClassificationByShopifyVariantId.get(shopifyVariantId)
    : null;

const productBrand =
  category === "product"
    ? productClassification?.brand ?? "Unknown Brand"
    : undefined;

const productCategory =
  category === "product"
    ? productClassification?.category ?? "Uncategorized"
    : undefined;
const unitCost =
  category === "product" && shopifyVariantId
    ? (productCostByShopifyVariantId.get(shopifyVariantId) ?? null)
    : null;
    const itemTotalCost =
  category === "product" && unitCost !== null
    ? quantity * unitCost
    : null;
    // Allocate the existing order total proportionally
    // across its line items to preserve reconciliation.
    const itemSales =
      lineTotal !== 0
        ? (Number(item.total_price ?? 0) / lineTotal) *
          orderTotal
        : eligibleItems.length > 0
          ? orderTotal / eligibleItems.length
          : 0;

    const existingItem = salesByItem.find(
  (entry) =>
    entry.source === "Shopify" &&
    entry.category === category &&
    entry.itemName === itemName &&
    entry.productBrand === productBrand &&
    entry.productCategory === productCategory
);

 if (existingItem) {
  existingItem.quantity += quantity;
  existingItem.totalSales += itemSales;

  // Preserve unknown costs rather than treating them as zero.
  existingItem.totalCost =
    existingItem.totalCost == null || itemTotalCost === null
      ? null
      : existingItem.totalCost + itemTotalCost;

  // A grouped product has a known unit cost only
  // when all its order lines have the same cost.
  if (existingItem.unitCost !== unitCost) {
    existingItem.unitCost = null;
  }
} else {
  salesByItem.push({
  source: "Shopify",
  category,
  itemName,
  quantity,
  totalSales: itemSales,
  unitCost,
  totalCost: itemTotalCost,
});
}
  }
}
}
for (const entry of salesByItem) {
  if (entry.source !== "Shopify" || entry.category !== "product") {
    continue;
  }

  entry.grossProfit =
    entry.totalCost == null
      ? null
      : entry.totalSales - entry.totalCost;

  entry.grossMarginPercent =
    entry.grossProfit === null || entry.totalSales === 0
      ? null
      : (entry.grossProfit / entry.totalSales) * 100;
}
console.log("Sales Summary Shopify totals:", shopifySales);


const combinedSales = {
  service: boulevardSales.service,
  product: boulevardSales.product + shopifySales.product,
  membership: boulevardSales.membership,
  gift_card: boulevardSales.gift_card + shopifySales.gift_card,
  gratuity: boulevardSales.gratuity,
  event: shopifySales.event,
};

const combinedTotal = Math.round(
  Object.values(combinedSales).reduce(
    (sum, amount) => sum + amount,
    0
  ) * 100
) / 100;

console.log("Sales Summary Combined totals:", {
  ...combinedSales,
  total: combinedTotal,
});
const salesCategories = [
  { key: "service", label: "Services" },
  { key: "product", label: "Products" },
  { key: "membership", label: "Memberships" },
  { key: "gift_card", label: "Gift Cards" },
  { key: "gratuity", label: "Gratuities" },
  { key: "event", label: "Events" },
] as const;
const unknownBrandItems = salesByItem.filter(
  (item) =>
    item.category === "product" &&
    (item.productBrand || "Unknown Brand") === "Unknown Brand"
);


const unknownBrandProductDetails = salesByItem
  .filter(
    (item) =>
      item.category === "product" &&
      (item.productBrand || "Unknown Brand") === "Unknown Brand"
  )
  .sort((a, b) => b.totalSales - a.totalSales);

const unknownBrandProductTotal =
  unknownBrandProductDetails.reduce(
    (total, item) => total + item.totalSales,
    0
  );
const productSalesByBrandMap = new Map<string, number>();

for (const item of salesByItem) {
  if (item.category !== "product") {
    continue;
  }

  const brand = item.productBrand || "Unknown Brand";

  productSalesByBrandMap.set(
    brand,
    (productSalesByBrandMap.get(brand) ?? 0) + item.totalSales
  );
}

const productSalesByBrand = Array.from(
  productSalesByBrandMap,
  ([brand, totalSales]) => ({
    brand,
    totalSales,
  })
).sort((a, b) => b.totalSales - a.totalSales);

const productSalesByBrandTotal = productSalesByBrand.reduce(
  (sum, item) => sum + item.totalSales,
  0
);
const productSalesByCategoryMap = new Map<string, number>();

for (const item of salesByItem) {
  if (item.category !== "product") {
    continue;
  }

  const productCategory =
    item.productCategory || "Uncategorized";

  productSalesByCategoryMap.set(
    productCategory,
    (productSalesByCategoryMap.get(productCategory) ?? 0) +
      item.totalSales
  );
}

const productSalesByCategory = Array.from(
  productSalesByCategoryMap,
  ([category, totalSales]) => ({
    category,
    totalSales,
  })
).sort((a, b) => b.totalSales - a.totalSales);

const productSalesByCategoryTotal =
  productSalesByCategory.reduce(
    (sum, item) => sum + item.totalSales,
    0
  );
const sortedSalesByItem = [...salesByItem].sort((a, b) => {
  if (a.category !== b.category) {
    return a.category.localeCompare(b.category);
  }

  if (a.quantity !== b.quantity) {
    return b.quantity - a.quantity;
  }

  return b.totalSales - a.totalSales;
});
  return (
    <main className="min-h-screen bg-[#FAF7F1] px-6 py-10 text-[#302C2A]">
      <div className="mx-auto max-w-6xl">
        <Link
  href="/fresh-desk/reports"
  className="text-sm font-semibold text-[#908A9B] hover:underline"
>
  ← Back to Reports
</Link>

        <div className="mt-8">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#908A9B]">
            Fresh Facial Bar
          </p>

          <h1 className="mt-3 text-3xl font-semibold">
            Sales Summary
          </h1>

          <p className="mt-3 text-[#6F6966]">
            Combined Boulevard and Shopify sales reporting.
          </p>
          <form
  method="GET"
  action="/fresh-desk/sales"
  className="mt-8 flex flex-wrap items-end gap-4 rounded-2xl border border-[#E8E1D9] bg-white p-5"
>
  <div>
    <label
      htmlFor="startDate"
      className="mb-2 block text-sm font-semibold text-[#6F6966]"
    >
      Start Date
    </label>

    <input
      id="startDate"
      name="startDate"
      type="date"
      defaultValue={reportStartDate}
      className="rounded-lg border border-[#D8D1C9] px-3 py-2 text-[#302C2A]"
    />
  </div>

  <div>
    <label
      htmlFor="endDate"
      className="mb-2 block text-sm font-semibold text-[#6F6966]"
    >
      End Date
    </label>

    <input
      id="endDate"
      name="endDate"
      type="date"
      defaultValue={reportEndDate}
      className="rounded-lg border border-[#D8D1C9] px-3 py-2 text-[#302C2A]"
    />
  </div>

  <button
    type="submit"
    className="rounded-lg bg-[#302C2A] px-5 py-2 font-semibold text-white hover:bg-[#4A4440]"
  >
    Apply Dates
  </button>
</form>
<div className="mt-4 flex flex-wrap gap-3">
  <Link
    href={`/fresh-desk/sales?startDate=${new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: "America/New_York",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).format(new Date())}&endDate=${new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: "America/New_York",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).format(new Date())}`}
    className="rounded-lg border border-[#D8D1C9] bg-white px-4 py-2 text-sm font-semibold text-[#302C2A] hover:bg-[#F3EEE8]"
  >
    Today
  </Link>
  <Link
  href={(() => {
    const easternToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const yesterday = new Date(`${easternToday}T12:00:00Z`);

    yesterday.setUTCDate(yesterday.getUTCDate() - 1);

    const date = yesterday.toISOString().slice(0, 10);

    return `/fresh-desk/sales?startDate=${date}&endDate=${date}`;
  })()}
  className="rounded-lg border border-[#D8D1C9] bg-white px-4 py-2 text-sm font-semibold text-[#302C2A] hover:bg-[#F3EEE8]"
>
  Yesterday
</Link>
<Link
  href={(() => {
    const easternToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const firstDay = `${easternToday.slice(0, 7)}-01`;

    return `/fresh-desk/sales?startDate=${firstDay}&endDate=${easternToday}`;
  })()}
  className="rounded-lg border border-[#D8D1C9] bg-white px-4 py-2 text-sm font-semibold text-[#302C2A] hover:bg-[#F3EEE8]"
>
  This Month
</Link>
<Link
  href={(() => {
    const easternToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const [year, month] = easternToday
      .split("-")
      .map(Number);

    const firstDayOfThisMonth = new Date(
      Date.UTC(year, month - 1, 1)
    );

    const lastDayOfPreviousMonth = new Date(
      firstDayOfThisMonth.getTime() - 24 * 60 * 60 * 1000
    );

    const firstDayOfPreviousMonth = new Date(
      Date.UTC(
        lastDayOfPreviousMonth.getUTCFullYear(),
        lastDayOfPreviousMonth.getUTCMonth(),
        1
      )
    );

    const startDate = firstDayOfPreviousMonth
      .toISOString()
      .slice(0, 10);

    const endDate = lastDayOfPreviousMonth
      .toISOString()
      .slice(0, 10);

    return `/fresh-desk/sales?startDate=${startDate}&endDate=${endDate}`;
  })()}
  className="rounded-lg border border-[#D8D1C9] bg-white px-4 py-2 text-sm font-semibold text-[#302C2A] hover:bg-[#F3EEE8]"
>
  Last Month
</Link>
<Link
  href={(() => {
    const easternToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const start = new Date(`${easternToday}T12:00:00Z`);

    start.setUTCDate(start.getUTCDate() - 6);

    const startDate = start.toISOString().slice(0, 10);

    return `/fresh-desk/sales?startDate=${startDate}&endDate=${easternToday}`;
  })()}
  className="rounded-lg border border-[#D8D1C9] bg-white px-4 py-2 text-sm font-semibold text-[#302C2A] hover:bg-[#F3EEE8]"
>
  Last 7 Days
</Link>
<Link
  href={(() => {
    const easternToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const year = easternToday.slice(0, 4);
    const startDate = `${year}-01-01`;

    return `/fresh-desk/sales?startDate=${startDate}&endDate=${easternToday}`;
  })()}
  className="rounded-lg border border-[#D8D1C9] bg-white px-4 py-2 text-sm font-semibold text-[#302C2A] hover:bg-[#F3EEE8]"
>
  Year to Date
</Link>
</div>
          <div className="mt-8 rounded-2xl border border-[#E8E1D9] bg-white p-6 shadow-sm">
  <p className="text-sm font-semibold uppercase tracking-wider text-[#908A9B]">
    Combined Sales
  </p>

  <p className="mt-2 text-sm text-[#6F6966]">
  {new Date(`${reportStartDate}T12:00:00Z`).toLocaleDateString(
    "en-US",
    {
      timeZone: "UTC",
      month: "long",
      day: "numeric",
      year: "numeric",
    }
  )}

  {reportStartDate !== reportEndDate && (
    <>
      {" – "}
      {new Date(`${reportEndDate}T12:00:00Z`).toLocaleDateString(
        "en-US",
        {
          timeZone: "UTC",
          month: "long",
          day: "numeric",
          year: "numeric",
        }
      )}
    </>
  )}
</p>

  <p className="mt-4 text-4xl font-semibold text-[#302C2A]">
    {combinedTotal.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
    })}
  </p>

  <p className="mt-3 text-sm text-[#6F6966]">
    Boulevard + Shopify
  </p>
</div>
<div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
  {[
    { label: "Services", amount: combinedSales.service },
    { label: "Products", amount: combinedSales.product },
    { label: "Memberships", amount: combinedSales.membership },
    { label: "Gift Cards", amount: combinedSales.gift_card },
    { label: "Gratuities", amount: combinedSales.gratuity },
    { label: "Events", amount: combinedSales.event },
  ].map((category) => (
    <div
      key={category.label}
      className="rounded-2xl border border-[#E8E1D9] bg-white p-5 shadow-sm"
    >
      <p className="text-sm font-medium text-[#908A9B]">
        {category.label}
      </p>

      <p className="mt-3 text-2xl font-semibold text-[#302C2A]">
        {category.amount.toLocaleString("en-US", {
          style: "currency",
          currency: "USD",
        })}
      </p>
    </div>
  ))}
</div>
<section className="mt-8">
  <h2 className="mb-4 text-xl font-semibold text-[#302C2A]">
    Sales by Item
  </h2>

  <div className="space-y-4">
    {salesCategories.map((category) => {
      const items = sortedSalesByItem.filter(
        (item) => item.category === category.key
      );

      return (
        <details
          key={category.key}
          className="rounded-2xl border border-[#E8E1D9] bg-white shadow-sm"
        >
          <summary className="cursor-pointer p-5 font-semibold text-[#302C2A]">
            {category.label} ({items.length} items)
          </summary>

          <div className="overflow-x-auto px-5 pb-5">
            <table
  className={`w-full text-left text-sm ${
    category.key === "product" ? "min-w-[800px]" : ""
  }`}
>
              <thead>
  <tr className="border-b border-[#E8E1D9]">
    <th className="py-3">Item</th>
    <th className="py-3">Source</th>
    <th className="py-3 text-right">Quantity</th>
    <th className="py-3 text-right">Sales</th>

    {category.key === "product" && (
      <>
        <th className="py-3 pl-4 text-right whitespace-nowrap">
          Total Cost
        </th>
        <th className="py-3 pl-4 text-right whitespace-nowrap">
          Gross Profit
        </th>
        <th className="py-3 pl-4 text-right whitespace-nowrap">
          Gross Margin
        </th>
      </>
    )}
  </tr>
</thead>

              <tbody>
                {items.map((item) => (
                  <tr
                    key={`${item.source}-${item.category}-${item.itemName}`}
                    className="border-b border-[#F1ECE6]"
                  >
                    <td className="py-3">{item.itemName}</td>
                    <td className="py-3">{item.source}</td>
                    <td className="py-3 text-right">
                      {item.quantity.toLocaleString("en-US")}
                    </td>
                    <td className="py-3 text-right">
                      {item.totalSales.toLocaleString("en-US", {
                        style: "currency",
                        currency: "USD",
                      })}
                    </td>
                    {category.key === "product" && (
  <td className="py-3 text-right">
    {item.totalCost == null
      ? "—"
      : item.totalCost.toLocaleString("en-US", {
          style: "currency",
          currency: "USD",
        })}
  </td>
)}
{category.key === "product" && (
  <td className="py-3 text-right">
    {item.grossProfit == null
      ? "—"
      : item.grossProfit.toLocaleString("en-US", {
          style: "currency",
          currency: "USD",
        })}
  </td>
)}
{category.key === "product" && (
  <td className="py-3 text-right">
    {item.grossMarginPercent == null
      ? "—"
      : `${item.grossMarginPercent.toFixed(1)}%`}
  </td>
)}
                  </tr>
                ))}
              </tbody>
              <tfoot>
  <tr className="border-t-2 border-[#E8E1D9] bg-[#FAF8F5] font-semibold text-[#302C2A]">
    <td className="py-4 pl-2">Category Total</td>
    <td className="py-4"></td>
    <td className="py-4 pr-6 text-right whitespace-nowrap">
  {items
    .reduce((sum, item) => sum + item.quantity, 0)
    .toLocaleString("en-US")}
</td>
    <td className="py-4 pl-6 pr-2 text-right whitespace-nowrap">
  {items
    .reduce((sum, item) => sum + item.totalSales, 0)
    .toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
    })}
</td>
    {category.key === "product" && (
  <td className="py-4 pl-4 text-right whitespace-nowrap">
    {items.some((item) => item.totalCost == null)
      ? "—"
      : items
          .reduce((sum, item) => sum + (item.totalCost ?? 0), 0)
          .toLocaleString("en-US", {
            style: "currency",
            currency: "USD",
          })}
  </td>
)}
{category.key === "product" && (
  <td className="py-4 text-right">
    {items.some((item) => item.grossProfit == null)
      ? "—"
      : items
          .reduce((sum, item) => sum + (item.grossProfit ?? 0), 0)
          .toLocaleString("en-US", {
            style: "currency",
            currency: "USD",
          })}
  </td>
)}
{category.key === "product" && (
  <td className="py-4 pr-2 text-right">
    {items.some((item) => item.grossProfit == null) ||
    items.reduce((sum, item) => sum + item.totalSales, 0) === 0
      ? "—"
      : `${(
          (items.reduce(
            (sum, item) => sum + (item.grossProfit ?? 0),
            0
          ) /
            items.reduce(
              (sum, item) => sum + item.totalSales,
              0
            )) *
          100
        ).toFixed(1)}%`}
  </td>
)}
  </tr>
</tfoot>
            </table>

            {items.length === 0 && (
              <p className="py-4 text-sm text-[#908A9B]">
                No items sold during this date range.
              </p>
            )}
          </div>
        </details>
      );
    })}
  </div>
</section>
<section className="mt-8 rounded-2xl border border-[#E8E1D9] bg-white p-6 shadow-sm">
  <h2 className="text-xl font-semibold text-[#302C2A]">
    Product Sales by Brand
  </h2>

  <p className="mt-2 text-sm text-[#6F6966]">
    Product revenue by brand across Boulevard and Shopify.
  </p>

  <div className="mt-6 overflow-x-auto">
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-[#E8E1D9] text-[#6F6966]">
          <th className="py-3">Brand</th>
          <th className="py-3 text-right">Total Sales</th>
        </tr>
      </thead>

      <tbody>
        {productSalesByBrand.map((item) => (
          <tr
            key={item.brand}
            className="border-b border-[#F1ECE6]"
          >
            <td className="py-3">{item.brand}</td>
            <td className="py-3 text-right">
              {item.totalSales.toLocaleString("en-US", {
                style: "currency",
                currency: "USD",
              })}
            </td>
          </tr>
        ))}
      </tbody>

      <tfoot>
        <tr className="border-t-2 border-[#E8E1D9] bg-[#FAF8F5] font-semibold">
          <td className="py-4 pl-2">Grand Total</td>
          <td className="py-4 pr-2 text-right">
            {productSalesByBrandTotal.toLocaleString("en-US", {
              style: "currency",
              currency: "USD",
            })}
          </td>
        </tr>
      </tfoot>
    </table>

    {productSalesByBrand.length === 0 && (
      <p className="py-4 text-sm text-[#908A9B]">
        No product sales during this date range.
      </p>
    )}
  </div>
</section>
{unknownBrandProductDetails.length > 0 && (
  <section className="mt-6 rounded-2xl border border-[#E8E1D9] bg-white p-6 shadow-sm">
    <details>
      <summary className="cursor-pointer list-none">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#302C2A]">
              Unknown Brand — Product Details
            </h2>

            <p className="mt-2 text-sm text-[#6F6966]">
              Products, samples, kits, bundles, and promotional
              gift cards without a single assigned brand.
            </p>
          </div>

          <div className="text-right">
            <p className="text-xl font-semibold text-[#302C2A]">
              {unknownBrandProductTotal.toLocaleString("en-US", {
                style: "currency",
                currency: "USD",
              })}
            </p>

            <p className="text-xs text-[#908A9B]">
              {unknownBrandProductDetails.length} products
              · Click to expand
            </p>
          </div>
        </div>
      </summary>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#E8E1D9] text-[#6F6966]">
              <th className="py-3">Source</th>
              <th className="py-3">Product</th>
              <th className="py-3 text-right">Quantity</th>
              <th className="py-3 text-right">Sales</th>
            </tr>
          </thead>

          <tbody>
            {unknownBrandProductDetails.map((item, index) => (
              <tr
                key={`${item.source}-${item.itemName}-${index}`}
                className="border-b border-[#F1ECE6]"
              >
                <td className="py-3 pr-4">{item.source}</td>

                <td className="py-3 pr-4">{item.itemName}</td>

                <td className="py-3 text-right">
                  {item.quantity.toLocaleString("en-US")}
                </td>

                <td className="py-3 text-right">
                  {item.totalSales.toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD",
                  })}
                </td>
              </tr>
            ))}
          </tbody>

          <tfoot>
            <tr className="border-t-2 border-[#E8E1D9] bg-[#FAF8F5] font-semibold">
              <td colSpan={3} className="py-4 pl-2">
                Total Unknown Brand Sales
              </td>

              <td className="py-4 pr-2 text-right">
                {unknownBrandProductTotal.toLocaleString("en-US", {
                  style: "currency",
                  currency: "USD",
                })}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </details>
  </section>
)}
<section className="mt-8 rounded-2xl border border-[#E8E1D9] bg-white p-6 shadow-sm">
  <h2 className="text-xl font-semibold text-[#302C2A]">
    Product Sales by Category
  </h2>

  <p className="mt-2 text-sm text-[#6F6966]">
    Product revenue by category across Boulevard and Shopify.
  </p>

  <div className="mt-6 overflow-x-auto">
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-[#E8E1D9] text-[#6F6966]">
          <th className="py-3">Category</th>
          <th className="py-3 text-right">Total Sales</th>
        </tr>
      </thead>

      <tbody>
        {productSalesByCategory.map((item) => (
          <tr
            key={item.category}
            className="border-b border-[#F1ECE6]"
          >
            <td className="py-3">{item.category}</td>
            <td className="py-3 text-right">
              {item.totalSales.toLocaleString("en-US", {
                style: "currency",
                currency: "USD",
              })}
            </td>
          </tr>
        ))}
      </tbody>

      <tfoot>
        <tr className="border-t-2 border-[#E8E1D9] bg-[#FAF8F5] font-semibold">
          <td className="py-4 pl-2">Grand Total</td>
          <td className="py-4 pr-2 text-right">
            {productSalesByCategoryTotal.toLocaleString("en-US", {
              style: "currency",
              currency: "USD",
            })}
          </td>
        </tr>
      </tfoot>
    </table>

    {productSalesByCategory.length === 0 && (
      <p className="py-4 text-sm text-[#908A9B]">
        No product sales during this date range.
      </p>
    )}
  </div>
</section>
<div className="mt-8 grid gap-4 sm:grid-cols-2">
  {[
    {
      label: "Boulevard Sales",
      amount: Object.values(boulevardSales).reduce(
        (sum, value) => sum + value,
        0
      ),
    },
    {
      label: "Shopify Sales",
      amount: Object.values(shopifySales).reduce(
        (sum, value) => sum + value,
        0
      ),
    },
  ].map((source) => (
    <div
      key={source.label}
      className="rounded-2xl border border-[#E8E1D9] bg-white p-6 shadow-sm"
    >
      <p className="text-sm font-semibold text-[#908A9B]">
        {source.label}
      </p>

      <p className="mt-3 text-3xl font-semibold text-[#302C2A]">
        {source.amount.toLocaleString("en-US", {
          style: "currency",
          currency: "USD",
        })}
      </p>
    </div>
  ))}
</div>
        </div>
      </div>
    </main>
  );
}
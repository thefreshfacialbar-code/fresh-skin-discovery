
import { NextResponse } from "next/server";
import { requireFreshDeskEmployee } from "@/lib/requireFreshDeskEmployee";

import { supabaseAdmin } from "@/lib/supabaseAdmin";


export async function POST(request: Request) {

  const employeeSession = await requireFreshDeskEmployee();

  if (!employeeSession) {
    return NextResponse.json(
      { success: false, error: "Unauthorized." },
      { status: 401 }
    );
  }

  if (employeeSession.employee.role !== "owner_admin") {
    return NextResponse.json(
      { success: false, error: "Forbidden." },
      { status: 403 }
    );
  }


let body: unknown;

try {
  body = await request.json();
} catch {
  return NextResponse.json(
    { success: false, error: "Invalid JSON body." },
    { status: 400 }
  );
}

if (
  typeof body !== "object" ||
  body === null ||
  Array.isArray(body)
) {
  return NextResponse.json(
    { success: false, error: "Invalid settings data." },
    { status: 400 }
  );
}

const settings = body as Record<string, unknown>;

const contributionMarginPercent =
  settings.contributionMarginPercent;

const acquisitionAllocationPercent =
  settings.acquisitionAllocationPercent;

const validPercentage = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 100;

if (
  !validPercentage(contributionMarginPercent) ||
  !validPercentage(acquisitionAllocationPercent)
) {
  return NextResponse.json(
    {
      success: false,
      error: "Both percentages must be between 0 and 100.",
    },
    { status: 400 }
  );
}


const { data: savedSettings, error: saveError } =
  await supabaseAdmin
    .from("business_acquisition_settings")
    .update({
      contribution_margin_percent:
        contributionMarginPercent,
      acquisition_allocation_percent:
        acquisitionAllocationPercent,
      updated_at: new Date().toISOString(),
    })
    .eq(
      "business_id",
      employeeSession.employee.business_id
    )
    .select(`
      contribution_margin_percent,
      acquisition_allocation_percent
    `)
    .single();

if (saveError) {
  return NextResponse.json(
    {
      success: false,
      error: "Could not save acquisition settings.",
    },
    { status: 500 }
  );
}

return NextResponse.json({
  success: true,
  settings: {
    contributionMarginPercent: Number(
      savedSettings.contribution_margin_percent
    ),
    acquisitionAllocationPercent: Number(
      savedSettings.acquisition_allocation_percent
    ),
  },
});


}

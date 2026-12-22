
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type AcquisitionSettingsFormProps = {
  contributionMarginPercent: number;
  acquisitionAllocationPercent: number;
};

export default function AcquisitionSettingsForm({
  contributionMarginPercent,
  acquisitionAllocationPercent,
}: AcquisitionSettingsFormProps) {

const router = useRouter();

const [isSaving, setIsSaving] = useState(false);
const [saveMessage, setSaveMessage] = useState("");

async function handleSave() {
  if (
    !Number.isFinite(margin) ||
    !Number.isFinite(allocation) ||
    margin < 0 ||
    margin > 100 ||
    allocation < 0 ||
    allocation > 100
  ) {
    setSaveMessage("Both percentages must be between 0 and 100.");
    return;
  }

  setIsSaving(true);
  setSaveMessage("");

  try {
    const response = await fetch(
      "/api/fresh-desk/acquisition-settings",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contributionMarginPercent: margin,
          acquisitionAllocationPercent: allocation,
        }),
      }
    );

    if (!response.ok) {
      throw new Error("Could not save acquisition settings.");
    }

    setSaveMessage("Settings saved successfully.");
    router.refresh();
  } catch {
    setSaveMessage("Unable to save settings. Please try again.");
  } finally {
    setIsSaving(false);
  }
}

  const [margin, setMargin] = useState(
    contributionMarginPercent
  );

  const [allocation, setAllocation] = useState(
    acquisitionAllocationPercent
  );

  return (
    <section className="mt-10 rounded-xl border bg-white p-6">
      <h2 className="text-xl font-semibold">
        Customer Acquisition Calculator Settings
      </h2>

      <p className="mt-2 text-sm text-gray-500">
        Adjust the contribution margin and the share
        allocated to acquiring new customers.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <label
            htmlFor="contributionMargin"
            className="block text-sm font-medium text-gray-700"
          >
            Contribution Margin (%)
          </label>

          <input
            id="contributionMargin"
            type="number"
            min="0"
            max="100"
            step="0.5"
            value={margin}
            onChange={(event) =>
              setMargin(Number(event.target.value))
            }
            className="mt-2 w-full rounded-lg border px-3 py-2"
          />
        </div>

        <div>
          <label
            htmlFor="acquisitionAllocation"
            className="block text-sm font-medium text-gray-700"
          >
            Acquisition Allocation (%)
          </label>

          <input
            id="acquisitionAllocation"
            type="number"
            min="0"
            max="100"
            step="0.5"
            value={allocation}
            onChange={(event) =>
              setAllocation(Number(event.target.value))
            }
            className="mt-2 w-full rounded-lg border px-3 py-2"
          />
        </div>
      </div>

<div className="mt-6 flex justify-end">
  <button
    type="button"
     onClick={handleSave}
  disabled={isSaving}
    className="rounded-lg bg-gray-900 px-5 py-2 text-sm font-medium text-white hover:bg-gray-800"
  >
    {isSaving ? "Saving..." : "Save Acquisition Settings"}
  </button>
</div>

{saveMessage && (
  <p className="mt-3 text-sm text-gray-600" role="status">
    {saveMessage}
  </p>
)}

    </section>
  );
}

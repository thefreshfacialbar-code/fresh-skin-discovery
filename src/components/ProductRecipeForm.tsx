"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type ProductRecipeFormProps = {
  recipe?: {
    id: string;
    product_type: string | null;
    product_name: string;
    recipe_description: string;
  };
};

export default function ProductRecipeForm({
  recipe,
}: ProductRecipeFormProps) {
    const [productType, setProductType] = useState(
  recipe?.product_type ?? ""
);

const [productName, setProductName] = useState(
  recipe?.product_name ?? ""
);

const [recipeDescription, setRecipeDescription] = useState(
  recipe?.recipe_description ?? ""
);
const [productImage, setProductImage] = useState<File | null>(null);
const productImageInputRef = useRef<HTMLInputElement>(null);
const router = useRouter();

const [saving, setSaving] = useState(false);
const [savedRecipeId, setSavedRecipeId] = useState<string | null>(null);
const [message, setMessage] = useState("");
async function uploadRecipeImage(recipeId: string) {
  if (!productImage) return;

  const formData = new FormData();

  formData.append("recipeId", recipeId);
  formData.append("image", productImage);

  const response = await fetch(
    "/api/fresh-desk/product-recipes/image",
    {
      method: "POST",
      body: formData,
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.error || "Unable to upload product picture."
    );
  }

  setProductImage(null);
  if (productImageInputRef.current) {
  productImageInputRef.current.value = "";
}
}
async function handleSave(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();

  if (!productName.trim() || saving) return;

  setSaving(true);
  setMessage("");

  try {
    const currentRecipeId = recipe?.id ?? savedRecipeId;

const response = await fetch("/api/fresh-desk/product-recipes", {
  method: currentRecipeId ? "PATCH" : "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    recipeId: currentRecipeId,
    productType,
    productName,
    recipeDescription,
  }),
});

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Unable to save recipe.");
    }
const uploadedRecipeId = recipe?.id ?? savedRecipeId ?? result.recipeId;

if (!recipe && !savedRecipeId) {
  setSavedRecipeId(uploadedRecipeId);
}

if (productImage) {
  await uploadRecipeImage(uploadedRecipeId);
}
    if (!recipe) {
  setProductType("");
  setProductName("");
  setRecipeDescription("");
  setSavedRecipeId(null);
}

setMessage(
  recipe
    ? "Recipe updated successfully!"
    : "Recipe saved successfully!"
);

    router.refresh();
  } catch (error) {
    setMessage(
      error instanceof Error ? error.message : "Unable to save recipe."
    );
  } finally {
    setSaving(false);
  }
}
  return (
    <form onSubmit={handleSave} className="space-y-5">
        <div>
  <label
    htmlFor="productType"
    className="block text-sm font-semibold text-[#302C2A]"
  >
    Product Type
  </label>

  <input
    id="productType"
    type="text"
    value={productType}
    onChange={(event) => setProductType(event.target.value)}
    placeholder="e.g., Facial Cleanser, Serum, Moisturizer, Beard Oil"
    className="mt-2 w-full rounded-lg border border-[#DAD6DB] bg-white px-4 py-3 text-sm"
  />
</div>
      <div>
        <label
          htmlFor="productName"
          className="block text-sm font-semibold text-[#302C2A]"
        >
          Product Name
        </label>

        <input
          id="productName"
          type="text"
          value={productName}
          onChange={(event) => setProductName(event.target.value)}
          placeholder="Enter product name"
          required
          className="mt-2 w-full rounded-lg border border-[#DAD6DB] bg-white px-4 py-3 text-sm"
        />
      </div>

      <div>
        <label
          htmlFor="recipeDescription"
          className="block text-sm font-semibold text-[#302C2A]"
        >
          Recipe / Description
        </label>

        <textarea
          id="recipeDescription"
          value={recipeDescription}
          onChange={(event) => setRecipeDescription(event.target.value)}
          placeholder="Enter ingredients, measurements, instructions, and notes..."
          rows={10}
          className="mt-2 w-full rounded-lg border border-[#DAD6DB] bg-white px-4 py-3 text-sm"
        />
      </div>
<div>
  <label
    htmlFor="productImage"
    className="block text-sm font-semibold text-[#302C2A]"
  >
    Product Picture (Optional)
  </label>

  <input
    ref={productImageInputRef}
    id="productImage"
    type="file"
    accept="image/jpeg,image/png,image/webp"
    onChange={(event) => {
      setProductImage(event.target.files?.[0] ?? null);
    }}
    className="mt-2 block w-full rounded-lg border border-[#DAD6DB] bg-white px-4 py-3 text-sm"
  />

  <p className="mt-2 text-xs text-[#77716D]">
    JPG, PNG, or WebP. Maximum file size: 5 MB.
  </p>

  {productImage && (
    <p className="mt-2 text-sm text-[#5A5553]">
      Selected: {productImage.name}
    </p>
  )}
</div>
      <button
  type="submit"
  disabled={saving || !productName.trim()}
  className="rounded-lg bg-[#302C2A] px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
>
  {saving
  ? "Saving..."
  : recipe
    ? "Save Changes"
    : "Save Recipe"}
</button>

{message && (
  <p role="status" className="text-sm text-[#5A5553]">
    {message}
  </p>
)}
    </form>
  );
}
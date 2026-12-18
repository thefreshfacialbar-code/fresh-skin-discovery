import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import ProductRecipeForm from "@/components/ProductRecipeForm";

type EditRecipePageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditRecipePage({
  params,
}: EditRecipePageProps) {
  const employeeSession = await requireFreshDeskOwnerAdmin();

  if (!employeeSession) {
    redirect("/fresh-desk");
  }

  const { id } = await params;

  const { data: recipe, error } = await supabaseAdmin
    .from("product_recipes")
    .select("id, product_type, product_name, recipe_description, image_path")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Unable to load product recipe:", error.message);

    throw new Error("Unable to load product recipe.");
  }

  if (!recipe) {
    notFound();
  }
let imageUrl: string | null = null;

if (recipe.image_path) {
  const { data, error: imageError } = await supabaseAdmin.storage
    .from("product-recipe-images")
    .createSignedUrl(recipe.image_path, 60 * 60);

  if (!imageError && data?.signedUrl) {
    imageUrl = data.signedUrl;
  }
}
  return (
    <main className="min-h-screen bg-[#F8F5F0] px-6 py-10">
      <Link
        href="/fresh-desk/product-recipes"
        className="text-sm text-[#5A5553]"
      >
        ← Back to Product Recipes
      </Link>

      <h1 className="mt-8 text-4xl font-semibold text-[#302C2A]">
        Edit Recipe
      </h1>

      <p className="mt-4 text-[#77716D]">
        Update the product details and formulation.
      </p>

      <section className="mt-8 rounded-2xl border border-[#E5DFD8] bg-white p-6">
  {imageUrl && (
    <div className="mb-6">
      <p className="mb-2 text-sm font-semibold text-[#302C2A]">
        Current Product Picture
      </p>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt={recipe.product_name}
        className="h-48 w-48 rounded-lg border border-[#E5DFD8] object-cover"
      />
    </div>
  )}

  <ProductRecipeForm recipe={recipe} />
</section>
    </main>
  );
}
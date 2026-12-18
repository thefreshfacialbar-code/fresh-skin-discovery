import Link from "next/link";
import { redirect } from "next/navigation";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import ProductRecipeForm from "@/components/ProductRecipeForm";

export default async function ProductRecipesPage() {
  const employeeSession = await requireFreshDeskOwnerAdmin();

  if (!employeeSession) {
    redirect("/fresh-desk");
  }

  const { data: recipes, error } = await supabaseAdmin
    .from("product_recipes")
    .select("id, product_type, product_name, recipe_description, image_path, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Unable to load product recipes:", error.message);
  }
const recipesWithImages = await Promise.all(
  (recipes ?? []).map(async (recipe) => {
    let imageUrl: string | null = null;

    if (recipe.image_path) {
      const { data, error: imageError } = await supabaseAdmin.storage
        .from("product-recipe-images")
        .createSignedUrl(recipe.image_path, 60 * 60);

      if (!imageError && data?.signedUrl) {
        imageUrl = data.signedUrl;
      }
    }

    return {
      ...recipe,
      imageUrl,
    };
  })
);
  return (
    <main className="min-h-screen bg-[#F8F5F0] px-6 py-10">
      <Link href="/fresh-desk" className="text-sm text-[#5A5553]">
        ← Back to Fresh 360
      </Link>

      <h1 className="mt-8 text-4xl font-semibold text-[#302C2A]">
        Product Recipes
      </h1>

      <p className="mt-4 text-[#77716D]">
        Private recipes and formulations for products in development.
      </p>
<section className="mt-8 rounded-2xl border border-[#E5DFD8] bg-white p-6">
  <h2 className="text-xl font-semibold text-[#302C2A]">
    Add New Recipe
  </h2>

  <p className="mt-2 text-sm text-[#77716D]">
    Enter the product name, ingredients, measurements, and formulation instructions.
  </p>

  <div className="mt-6">
    <ProductRecipeForm />
  </div>
</section>
      <section className="mt-8 rounded-2xl border border-[#E5DFD8] bg-white p-6">
        <h2 className="text-xl font-semibold text-[#302C2A]">
          Recipe Library
        </h2>

        {error ? (
          <p className="mt-4 text-red-700">
            Unable to load product recipes.
          </p>
        ) : recipes?.length === 0 ? (
          <p className="mt-4 text-[#77716D]">
            No recipes saved yet.
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            {recipesWithImages.map((recipe) => (
              <div
                key={recipe.id}
                className="rounded-xl border border-[#E5DFD8] p-5"
              >
                {recipe.imageUrl && (
  <img
    src={recipe.imageUrl}
    alt={recipe.product_name}
    className="mb-4 h-40 w-40 rounded-lg border border-[#E5DFD8] object-cover"
  />
)}
                <h3 className="font-semibold text-[#302C2A]">
                  {recipe.product_name}
                </h3>
<Link
  href={`/fresh-desk/product-recipes/${recipe.id}/edit`}
  className="mt-3 inline-flex rounded-lg border border-[#DAD6DB] bg-[#FFFDFC] px-4 py-2 text-sm font-semibold text-[#5A5553] transition hover:bg-[#F4F0EA]"
>
  Edit Recipe
</Link>
                <p className="mt-2 whitespace-pre-wrap text-sm text-[#77716D]">
                  {recipe.recipe_description}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
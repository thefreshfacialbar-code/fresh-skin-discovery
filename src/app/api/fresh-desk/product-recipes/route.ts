import { NextResponse } from "next/server";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
function isValidRecipeImagePath(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(
    value
  );
}
export async function POST(request: Request) {
  try {
    const employeeSession = await requireFreshDeskOwnerAdmin();

    if (!employeeSession) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();

    const productType =
      typeof body.productType === "string"
        ? body.productType.trim()
        : "";

    const productName =
      typeof body.productName === "string"
        ? body.productName.trim()
        : "";

    const recipeDescription =
      typeof body.recipeDescription === "string"
        ? body.recipeDescription.trim()
        : "";
        
const imagePath =
  typeof body.imagePath === "string"
    ? body.imagePath.trim()
    : null;
    if (imagePath !== null && !isValidRecipeImagePath(imagePath)) {
  return NextResponse.json(
    { error: "Invalid product picture path." },
    { status: 400 }
  );
}
async function recipeImageExists(imagePath: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin.storage
    .from("product-recipe-images")
    .info(imagePath);

  return !error && data !== null;
}
if (imagePath !== null && !(await recipeImageExists(imagePath))) {
  return NextResponse.json(
    { error: "Product picture was not found in storage." },
    { status: 400 }
  );
}
    if (!productName) {
      return NextResponse.json(
        { error: "Product name is required." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("product_recipes")
      .insert({
  product_type: productType,
  product_name: productName,
  recipe_description: recipeDescription,
  image_path: imagePath,
})
      .select("id")
      .single();

    if (error) {
      console.error("Unable to save product recipe:", error.message);

      return NextResponse.json(
        { error: "Unable to save product recipe." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      recipeId: data.id,
    });
  } catch (error) {
    console.error("Product recipe API error:", error);

    return NextResponse.json(
      { error: "Unable to process recipe." },
      { status: 500 }
    );
  }
}
export async function PATCH(request: Request) {
  try {
    const employeeSession = await requireFreshDeskOwnerAdmin();

    if (!employeeSession) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();

    const recipeId =
      typeof body.recipeId === "string"
        ? body.recipeId.trim()
        : "";

    const productType =
      typeof body.productType === "string"
        ? body.productType.trim()
        : "";

    const productName =
      typeof body.productName === "string"
        ? body.productName.trim()
        : "";

    const recipeDescription =
      typeof body.recipeDescription === "string"
        ? body.recipeDescription.trim()
        : "";
const imagePath =
  typeof body.imagePath === "string"
    ? body.imagePath.trim()
    : undefined;
    if (
  imagePath !== undefined &&
  !isValidRecipeImagePath(imagePath)
) {
  return NextResponse.json(
    { error: "Invalid product picture path." },
    { status: 400 }
  );
}
if (
  imagePath !== undefined &&
  !(await recipeImageExists(imagePath))
) {
  return NextResponse.json(
    { error: "Product picture was not found in storage." },
    { status: 400 }
  );
}
async function recipeImageExists(imagePath: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin.storage
    .from("product-recipe-images")
    .info(imagePath);

  if (error || !data) {
    return false;
  }

  return true;
}
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(recipeId)) {
      return NextResponse.json(
        { error: "A valid recipe ID is required." },
        { status: 400 }
      );
    }

    if (!productName) {
      return NextResponse.json(
        { error: "Product name is required." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("product_recipes")
      .update({
  product_type: productType,
  product_name: productName,
  recipe_description: recipeDescription,
  ...(imagePath !== undefined ? { image_path: imagePath } : {}),
  updated_at: new Date().toISOString(),
})
      .eq("id", recipeId)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Unable to update recipe:", error.message);

      return NextResponse.json(
        { error: "Unable to update recipe." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Recipe not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      recipeId: data.id,
    });
  } catch (error) {
    console.error("Product recipe update error:", error);

    return NextResponse.json(
      { error: "Unable to process recipe update." },
      { status: 500 }
    );
  }
}
import { NextResponse } from "next/server";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const BUCKET = "product-recipe-images";
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  try {
    const employeeSession = await requireFreshDeskOwnerAdmin();

    if (!employeeSession) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("image");
    const recipeId = formData.get("recipeId");

if (
  typeof recipeId !== "string" ||
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(recipeId)
) {
  return NextResponse.json(
    { error: "A valid recipe ID is required." },
    { status: 400 }
  );
}
const { data: recipe, error: recipeError } = await supabaseAdmin
  .from("product_recipes")
  .select("id, image_path")
  .eq("id", recipeId)
  .maybeSingle();

if (recipeError) {
  console.error("Unable to verify product recipe:", recipeError.message);

  return NextResponse.json(
    { error: "Unable to verify product recipe." },
    { status: 500 }
  );
}

if (!recipe) {
  return NextResponse.json(
    { error: "Product recipe not found." },
    { status: 404 }
  );
}
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "An image is required." },
        { status: 400 }
      );
    }

    const extension = ALLOWED_TYPES[file.type];

    if (!extension) {
      return NextResponse.json(
        { error: "Only JPG, PNG, and WebP images are allowed." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Image must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const imagePath = `${crypto.randomUUID()}.${extension}`;

    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(imagePath, file, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("Product recipe image upload failed:", error.message);

      return NextResponse.json(
        { error: "Unable to upload product picture." },
        { status: 500 }
      );
    }
let updateQuery = supabaseAdmin
  .from("product_recipes")
  .update({
    image_path: imagePath,
    updated_at: new Date().toISOString(),
  })
  .eq("id", recipeId);

if (recipe.image_path === null) {
  updateQuery = updateQuery.is("image_path", null);
} else {
  updateQuery = updateQuery.eq("image_path", recipe.image_path);
}

const { data: updatedRecipe, error: updateError } =
  await updateQuery.select("id").maybeSingle();

if (updateError) {
  console.error(
    "Unable to associate picture with recipe:",
    updateError.message
  );

  await supabaseAdmin.storage
    .from(BUCKET)
    .remove([imagePath]);

  return NextResponse.json(
    { error: "Picture uploaded, but could not be saved to the recipe." },
    { status: 500 }
  );
}
if (!updatedRecipe) {
  await supabaseAdmin.storage
    .from(BUCKET)
    .remove([imagePath]);

  return NextResponse.json(
    {
      error:
        "This recipe's picture was changed by another upload. Refresh the page and try again.",
    },
    { status: 409 }
  );
}
if (recipe.image_path && recipe.image_path !== imagePath) {
  const { count, error: referenceError } = await supabaseAdmin
    .from("product_recipes")
    .select("id", { count: "exact", head: true })
    .eq("image_path", recipe.image_path);

  if (referenceError) {
    console.error(
      "Unable to check previous picture references:",
      referenceError.message
    );
  } else if (count === 0) {
    const { error: removeError } = await supabaseAdmin.storage
      .from(BUCKET)
      .remove([recipe.image_path]);

    if (removeError) {
      console.error(
        "Unable to remove previous product picture:",
        removeError.message
      );
    }
  }
}
    return NextResponse.json({
      success: true,
      imagePath,
    });
  } catch (error) {
    console.error("Product recipe image API error:", error);

    return NextResponse.json(
      { error: "Unable to process picture upload." },
      { status: 500 }
    );
  }
}
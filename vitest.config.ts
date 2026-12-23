import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    exclude: [
      "**/node_modules/**",
      "src/emails/emailTemplates.test.ts",
      "src/lib/cgcProductRecommendationEngine.test.ts",
      "src/lib/enhancementRecommendationEngine.test.ts",
      "src/lib/recommendationEngine.test.ts",
      "src/lib/skinDiscoveryRecommendations.test.ts",
      "src/lib/email/sendSkinDiscoveryEmails.test.ts",
    ],
  },
});

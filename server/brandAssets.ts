import type { Express } from "express";
import { storageGetSignedUrl } from "./storage";

export const BRAND_ASSET_DEFINITIONS = {
  logo: {
    storageKey: "ai-study-buddy-original-user-logo_a9e9d2cb.png",
    contentType: "image/png",
  },
  favicon: {
    storageKey: "ai-study-buddy-favicon_1e420764.png",
    contentType: "image/png",
  },
} as const;

type BrandAssetName = keyof typeof BRAND_ASSET_DEFINITIONS;

function isBrandAssetName(value: string): value is BrandAssetName {
  return value === "logo" || value === "favicon";
}

/**
 * Keep browser-critical brand requests on the application origin. The storage
 * service signs a fresh internal download for each request, while the browser
 * receives a normal image response instead of a cross-origin redirect.
 */
export function registerBrandAssetRoutes(app: Express) {
  app.get("/api/brand/:asset.png", async (req, res) => {
    const assetName = req.params.asset;
    if (!isBrandAssetName(assetName)) {
      res.status(404).send("Brand asset not found");
      return;
    }

    const asset = BRAND_ASSET_DEFINITIONS[assetName];
    try {
      const signedUrl = await storageGetSignedUrl(asset.storageKey);
      const assetResponse = await fetch(signedUrl);
      if (!assetResponse.ok) {
        console.error(`[BrandAssets] Failed to fetch ${assetName}: ${assetResponse.status}`);
        res.status(502).send("Brand asset unavailable");
        return;
      }

      const bytes = Buffer.from(await assetResponse.arrayBuffer());
      res.set({
        "Cache-Control": "public, max-age=604800, stale-while-revalidate=86400",
        "Content-Type": asset.contentType,
        "X-Content-Type-Options": "nosniff",
      });
      res.send(bytes);
    } catch (error) {
      console.error(`[BrandAssets] Failed to serve ${assetName}:`, error);
      res.status(502).send("Brand asset unavailable");
    }
  });
}

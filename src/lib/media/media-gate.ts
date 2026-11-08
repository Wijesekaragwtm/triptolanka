export interface ProductionMediaAsset {
  id: string;
  url: string;
  label?: string;
  isSample?: boolean;
}

export interface MediaSafetyEvaluation {
  allowedInProduction: boolean;
  violation?: string;
}

/**
 * Evaluates whether a media asset is permitted in production releases (Blueprint §8, V3 Prompt, Item 6).
 * Invariants:
 * 1. Blocks any asset marked with `isSample: true`, or having "SAMPLE" in label or URL.
 * 2. Blocks third-party placeholder hosts (e.g. `images.unsplash.com`).
 * 3. Permits verified production CDN assets and local relative paths (`/assets/...`).
 */
export function evaluateProductionMediaSafety(asset: ProductionMediaAsset): MediaSafetyEvaluation {
  // 1. Block any asset marked with SAMPLE flag or label
  if (
    asset.isSample === true ||
    (asset.label && /SAMPLE/i.test(asset.label)) ||
    /sample/i.test(asset.url)
  ) {
    return {
      allowedInProduction: false,
      violation: `SAMPLE_MEDIA_BLOCKED: Media '${asset.id}' is flagged as SAMPLE and cannot be deployed to production.`,
    };
  }

  // 2. Block third-party placeholder hosts (e.g. Unsplash) in production media catalogs
  try {
    const parsed = new URL(asset.url);
    if (
      parsed.hostname === "images.unsplash.com" ||
      parsed.hostname.endsWith(".unsplash.com")
    ) {
      return {
        allowedInProduction: false,
        violation: `UNSPLASH_HOST_BLOCKED: Production media cannot rely on placeholder host '${parsed.hostname}'. Production assets must be hosted on production CDN/storage.`,
      };
    }
  } catch {
    // Relative URLs like /assets/... are allowed
  }

  return { allowedInProduction: true };
}

import { z } from "zod";

export const ALLOWED_PACKAGE_IDS = [
  "pkg-cultural-triangle",
  "pkg-wildlife-coast",
  "pkg-heritage-classic",
] as const;

export const ALLOWED_DESTINATION_IDS = [
  "dest-1",
  "dest-2",
  "dest-3",
  "dest-4",
  "dest-5",
  "dest-6",
] as const;

export const PlanQuerySchema = z.object({
  package: z.enum(ALLOWED_PACKAGE_IDS).optional(),
  addDestination: z.enum(ALLOWED_DESTINATION_IDS).optional(),
});

export type PlanQueryParams = z.infer<typeof PlanQuerySchema>;

/**
 * Validates ?package= and ?addDestination= against real allow-lists (Item 7).
 * Strictly ignores or rejects malformed or unallowed query parameter values.
 */
export function parsePlanQueryParams(
  searchParams: Record<string, string | string[] | undefined> | URLSearchParams
): PlanQueryParams {
  const raw: Record<string, unknown> = {};

  if (searchParams instanceof URLSearchParams) {
    const pkg = searchParams.get("package");
    const dest = searchParams.get("addDestination");
    if (pkg) raw.package = pkg;
    if (dest) raw.addDestination = dest;
  } else {
    if (typeof searchParams.package === "string") {
      raw.package = searchParams.package;
    }
    if (typeof searchParams.addDestination === "string") {
      raw.addDestination = searchParams.addDestination;
    }
  }

  const result = PlanQuerySchema.safeParse(raw);
  if (!result.success) {
    return {};
  }
  return result.data;
}

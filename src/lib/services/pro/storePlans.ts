import { PRO_PLANS, ProPlanId } from "@/lib/services/pro/proPlans";

/**
 * The plan a store product belongs to. Play reports subscriptions as "<product>:<base plan>"
 * (e.g. "xp_pro_monthly:monthly"); the App Store and one-time products use the bare id.
 */
export function planOfStoreProduct(productId: string): ProPlanId | null {
  const baseId = productId.split(":")[0];
  const match = (Object.keys(PRO_PLANS) as ProPlanId[]).find((id) => PRO_PLANS[id].storeProductId === baseId);
  return match ?? null;
}

/** The store's packages keyed by plan; unknown products are dropped and the first package per plan wins. */
export function offersByPlan<T extends { productId: string }>(packages: T[]): Partial<Record<ProPlanId, T>> {
  const result: Partial<Record<ProPlanId, T>> = {};
  for (const pkg of packages) {
    const plan = planOfStoreProduct(pkg.productId);
    const isNewPlan = plan !== null && !result[plan];
    if (isNewPlan) result[plan as ProPlanId] = pkg;
  }
  return result;
}

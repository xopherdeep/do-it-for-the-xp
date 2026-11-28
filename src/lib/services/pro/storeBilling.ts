import { Capacitor } from "@capacitor/core";
import type { PurchasesPackage } from "@revenuecat/purchases-capacitor";
import { offersByPlan } from "@/lib/services/pro/storePlans";
import { ProPlanId } from "@/lib/services/pro/proPlans";
import debug from "@/lib/utils/debug";

/**
 * Store purchases (Google Play, App Store) through RevenueCat. Native only.
 * The app never unlocks from the SDK's result: the RevenueCat webhook reports to Gatekeeper,
 * and the Pro store claims the licence from there.
 */

/** Public SDK keys (safe in the bundle). */
const apiKey = (): string => {
  const platform = Capacitor.getPlatform?.() ?? "web";
  if (platform === "android") return process.env.VUE_APP_RC_ANDROID_KEY ?? "";
  if (platform === "ios") return process.env.VUE_APP_RC_IOS_KEY ?? "";
  return "";
};

/** True on a native build that has its store key: the Go Pro page sells through the store. */
export const storeBillingAvailable = (): boolean => Capacitor.isNativePlatform() && apiKey() !== "";

export interface StoreOffer {
  productId: string;
  priceLabel: string;
  hasTrial: boolean;
  pkg: PurchasesPackage;
}

export type StorePurchaseResult = "purchased" | "cancelled";

let configuredFor: string | null = null;

async function sdk() {
  const { Purchases } = await import("@revenuecat/purchases-capacitor");
  return Purchases;
}

/** Configure once per family; a later family (restore with a key, a linked phone) logs in instead. */
export async function connectStore(familyId: string): Promise<void> {
  if (!storeBillingAvailable()) return;
  const Purchases = await sdk();
  if (configuredFor === null) {
    await Purchases.configure({ apiKey: apiKey(), appUserID: familyId });
    configuredFor = familyId;
    return;
  }
  const isAnotherFamily = configuredFor !== familyId;
  if (isAnotherFamily) {
    await Purchases.logIn({ appUserID: familyId });
    configuredFor = familyId;
  }
}

/** The current offering's packages keyed by plan, with the store's localized prices. */
export async function storeOffers(familyId: string): Promise<Partial<Record<ProPlanId, StoreOffer>>> {
  await connectStore(familyId);
  const Purchases = await sdk();
  const offerings = await Purchases.getOfferings();
  const packages = offerings.current?.availablePackages ?? [];
  return offersByPlan(
    packages.map((pkg) => ({
      productId: pkg.product.identifier,
      priceLabel: pkg.product.priceString,
      hasTrial: Boolean(pkg.product.introPrice) || hasFreeTrialOption(pkg),
      pkg,
    }))
  );
}

function hasFreeTrialOption(pkg: PurchasesPackage): boolean {
  const options = pkg.product.subscriptionOptions ?? [];
  return options.some((option) => Boolean(option.freePhase));
}

/** Open the store's purchase sheet. A cancel resolves "cancelled"; any other failure throws. */
export async function purchaseOffer(familyId: string, offer: StoreOffer): Promise<StorePurchaseResult> {
  await connectStore(familyId);
  const Purchases = await sdk();
  try {
    await Purchases.purchasePackage({ aPackage: offer.pkg });
    return "purchased";
  } catch (error) {
    const isCancel = (error as { userCancelled?: boolean | null }).userCancelled === true;
    if (isCancel) return "cancelled";
    debug.warn("[storeBilling] purchase failed", error);
    throw error;
  }
}

/** Ask the store to re-send this account's purchases (RevenueCat then reports them to Gatekeeper). */
export async function restoreStorePurchases(familyId: string): Promise<void> {
  await connectStore(familyId);
  const Purchases = await sdk();
  await Purchases.restorePurchases();
}

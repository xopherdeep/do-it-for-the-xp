import { offersByPlan, planOfStoreProduct } from "@/lib/services/pro/storePlans";

describe("planOfStoreProduct", () => {
  it("maps Play subscription ids with a base plan", () => {
    expect(planOfStoreProduct("xp_pro_monthly:monthly")).toBe("monthly");
    expect(planOfStoreProduct("xp_pro_yearly:p1y")).toBe("yearly");
  });

  it("maps bare ids (App Store, one-time products)", () => {
    expect(planOfStoreProduct("xp_pro_lifetime")).toBe("lifetime");
    expect(planOfStoreProduct("xp_pro_yearly")).toBe("yearly");
  });

  it("returns null for products that are not XP Pro", () => {
    expect(planOfStoreProduct("gems_100")).toBeNull();
    expect(planOfStoreProduct("")).toBeNull();
  });
});

describe("offersByPlan", () => {
  it("keys packages by plan, drops strangers and keeps the first per plan", () => {
    const result = offersByPlan([
      { productId: "xp_pro_monthly:monthly", tag: "a" },
      { productId: "gems_100", tag: "x" },
      { productId: "xp_pro_monthly:monthly-alt", tag: "b" },
      { productId: "xp_pro_lifetime", tag: "c" },
    ]);
    expect(result.monthly?.tag).toBe("a");
    expect(result.lifetime?.tag).toBe("c");
    expect(result.yearly).toBeUndefined();
  });
});

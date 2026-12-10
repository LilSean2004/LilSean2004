import { pageRequire } from "@/lib/guards";

export const dynamic = "force-dynamic";

export default async function SellerPage() {
  await pageRequire({ role: "SELLER" });
  return <h1 className="text-2xl font-semibold">Seller dashboard</h1>;
}

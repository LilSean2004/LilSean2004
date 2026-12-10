import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getCurrentUser } from "@/server/auth/session";
import { LogoutButton } from "@/components/logout-button";

export const metadata: Metadata = {
  title: { default: "Zimbabwe Marketplace", template: "%s | Zimbabwe Marketplace" },
  description: "Buy and sell from verified Zimbabwean sellers.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser().catch(() => null);
  return (
    <html lang="en">
      <body className="font-sans min-h-screen flex flex-col">
        <header className="border-b border-line bg-white">
          <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="font-semibold text-field">Zimbabwe Marketplace</Link>
            <div className="flex items-center gap-4 text-sm">
              {user ? (
                <>
                  <Link href="/account">Account</Link>
                  {user.permissions.has("admin.access") && <Link href="/admin">Admin</Link>}
                  {user.roles.has("SELLER") && <Link href="/seller">Seller</Link>}
                  <LogoutButton />
                </>
              ) : (
                <>
                  <Link href="/login">Sign in</Link>
                  <Link href="/register" className="rounded bg-field px-3 py-1.5 text-white">Create account</Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}

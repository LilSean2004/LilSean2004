import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="mb-6 text-center text-2xl font-semibold">Sign in</h1>
      <AuthForm mode="login" next={next} />
    </>
  );
}

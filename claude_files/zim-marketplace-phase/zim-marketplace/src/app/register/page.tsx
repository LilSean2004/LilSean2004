import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-6 text-center text-2xl font-semibold">Create your account</h1>
      <AuthForm mode="register" />
    </>
  );
}

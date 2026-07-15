import { Suspense } from "react";
import Image from "next/image";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { SiteHeader } from "@/components/site-header";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect("/admin");

  return (
    <>
      <SiteHeader right={<span />} />
      <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-16">
        <Image
          src="/brand/logo.png"
          alt="Parke Games"
          width={960}
          height={523}
          priority
          className="h-20 w-auto rounded-2xl ring-1 ring-white/10"
        />
        <Suspense>
          <LoginForm />
        </Suspense>
      </main>
    </>
  );
}

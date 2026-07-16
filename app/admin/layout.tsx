import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/session";
import { SiteHeader } from "@/components/site-header";
import { AdminNav } from "@/components/admin/admin-nav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?redirect=/admin");

  return (
    <>
      <SiteHeader right={<AdminNav isAdmin={viewer.isAdmin} />} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        {children}
      </main>
    </>
  );
}

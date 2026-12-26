import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import LoginClient from "@/components/LoginClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }
  return <LoginClient />;
}

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import BolForm from "@/components/BolForm";

export const dynamic = "force-dynamic";

export default async function BolPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <BolForm />;
}

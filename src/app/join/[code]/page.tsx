import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// QR kod tarandığında doğrudan buraya gelinir: /join/473821
export default async function JoinByCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_session_by_code", {
    p_code: code,
  });

  if (error || !data || data.length === 0) {
    notFound();
  }

  redirect(`/s/${data[0].id}`);
}

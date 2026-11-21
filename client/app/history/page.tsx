import { redirect } from "next/navigation";

export default function HistoryRedirect() {
  redirect("/dashboard?tab=history#sessions-history");
}


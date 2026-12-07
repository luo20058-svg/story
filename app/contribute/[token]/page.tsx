import { notFound } from "next/navigation";
import { GuestContribution } from "@/components/GuestContribution";

export const metadata = { title: "同行记录", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{48}$/.test(token)) notFound();
  return <GuestContribution token={token} />;
}

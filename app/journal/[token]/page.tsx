import { notFound } from "next/navigation";
import { SharedJournalView } from "@/components/SharedJournalView";

export const metadata = {
  title: "旅行手账 · Travel Story",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SharedJournal({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{48}$/.test(token)) notFound();
  return <SharedJournalView key={token} token={token} />;
}

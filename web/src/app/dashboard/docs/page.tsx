import { DocsContent } from "@/components/docs-content";
import { FadeIn } from "@/components/ui/feedback";

export const metadata = { title: "Docs — VELTRIX" };

export default function DashboardDocsPage() {
  return (
    <FadeIn>
      <DocsContent />
    </FadeIn>
  );
}

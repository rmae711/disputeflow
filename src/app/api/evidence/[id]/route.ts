import { getCaseById } from "@/lib/data";
import { buildEvidencePdf } from "@/lib/evidencePdf";
import { canGenerate } from "@/lib/generate";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const c = getCaseById(params.id);
  if (!c) {
    return new Response("Case not found", { status: 404 });
  }
  if (!canGenerate(c)) {
    return new Response(
      "Evidence generator currently supports INR and Unauthorized only",
      { status: 400 },
    );
  }

  const pdf = await buildEvidencePdf(c);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="evidence-${c.caseRef}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}

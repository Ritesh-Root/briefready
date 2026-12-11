import { analyzeRequest } from "../../../lib/review/analyze";
import { reviewInputSchema } from "../../../lib/review/schema";
import { getGeminiProposal } from "../../../lib/server/provider";

export const maxDuration = 35;

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => null);
  const input = reviewInputSchema.safeParse(body);
  if (!input.success) {
    return Response.json(
      { error: "Enter a client request of 1 to 5,000 characters and choose a valid project type." },
      { status: 400, headers },
    );
  }

  const proposal = await getGeminiProposal(input.data, request.signal);
  return Response.json(analyzeRequest(input.data, proposal), { headers });
}

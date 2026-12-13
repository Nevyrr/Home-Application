import { fetchWithAuth } from "../utils/authClient.ts";
import { readApiResponse, type ApiEnvelope } from "../utils/api.ts";

export type Person = { id: string; name: string };
export type Chore = { title: string; weight: number };
export type Plan = { days: number; start: string; members: string[]; chores: Chore[] };
export type Board = {
  manage: boolean;
  needsOwner: boolean;
  revision: number;
  days: number;
  chores: Chore[];
  period: {
    upcoming: boolean;
    start: string;
    nextStart: string;
    rows: (Person & { current: number[]; next: number[]; load: number })[];
  };
  accounts?: Person[];
  members?: string[];
  start?: string;
  missing?: boolean;
};

export async function readBoard(signal: AbortSignal) {
  const res = await fetchWithAuth("/api/chores", { signal });
  const result = await readApiResponse<ApiEnvelope<Board>>(res, "Planning indisponible.");
  if (!result.data) throw new Error("Planning indisponible.");
  return result.data;
}

export async function updateBoard(revision: number, plan: Plan) {
  const res = await fetchWithAuth("/api/chores", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ revision, plan }),
  });
  await readApiResponse(res, "Impossible de modifier le planning.");
}

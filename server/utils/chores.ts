import { z } from "zod";

export const planSchema = z.object({
  start: z.iso.date().refine(day => day >= "1900-01-01" && day <= "9998-12-31"),
  days: z.number().int().min(1).max(365),
  members: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(50).refine(ids => new Set(ids).size === ids.length),
  chores: z.array(z.object({
    title: z.string().trim().min(1).max(80),
    weight: z.number().int().min(1).max(5),
  })).max(200),
}).refine(plan => !plan.chores.length || plan.members.length > 0);
export type Plan = z.infer<typeof planSchema>;

export function managerId(admins: string[], pinned?: string, configured?: string) {
  const id = configured || pinned || (admins.length === 1 ? admins[0] : null);
  return id && admins.includes(id) ? id : null;
}

type StoredPlan = Partial<Omit<Plan, "chores">> & {
  chores: { title: string; weight?: number; members?: string[]; start?: string }[];
};

// Existing boards have a different member list and start date on each chore.
// Project them on read only. The first admin save persists the new format.
export function readPlan(board: StoredPlan | null, today: string): Plan {
  const chores = board?.chores ?? [];
  return {
    days: board?.days ?? 7,
    start: board?.start ?? chores[0]?.start ?? today,
    members: board?.members ?? [...new Set(chores.flatMap(item => item.members ?? []))],
    chores: chores.map(({ title, weight }) => ({ title, weight: weight ?? 1 })),
  };
}

function distribute({ members, chores }: Plan) {
  const groups = members.map(() => ({ items: [] as number[], load: 0 }));
  if (!groups.length) return groups;
  const order = chores.map((_, i) => i).sort((a,b) => chores[b].weight - chores[a].weight);
  // One assignment per person per round. Heaviest remaining items go to the lightest groups.
  for (let i = 0; i < order.length; i += groups.length) {
    const lightest = [...groups].sort((a,b) => a.load - b.load);
    order.slice(i, i + groups.length).forEach((index, position) => {
      lightest[position].items.push(index);
      lightest[position].load += chores[index].weight;
    });
  }

  // Each swap strictly reduces the sum of squared loads while preserving the counts.
  let improved = true;
  while (improved) {
    improved = false;
    search: for (const heavy of groups) {
      for (const light of groups) {
        const gap = heavy.load - light.load;
        if (gap < 2) continue;
        for (const [i, a] of heavy.items.entries()) {
          for (const [j, b] of light.items.entries()) {
            const diff = chores[a].weight - chores[b].weight;
            if (diff <= 0 || diff >= gap) continue;
            heavy.items[i] = b;
            light.items[j] = a;
            heavy.load -= diff;
            light.load += diff;
            improved = true;
            break search;
          }
        }
      }
    }
  }
  return groups;
}

export function allocation(plan: Plan, today: string) {
  const groups = distribute(plan);
  const origin = Date.parse(plan.start);
  const step = plan.days * 86_400_000;
  const turn = Math.max(0, Math.floor((Date.parse(today) - origin) / step));
  const day = (offset: number) => new Date(origin + (turn + offset) * step).toISOString().slice(0,10);
  const group = (i: number) => groups[(i + groups.length - turn % groups.length) % groups.length];
  return {
    upcoming: today < plan.start,
    start: day(0),
    nextStart: day(1),
    rows: plan.members.map((id,i) => ({
      id, current: group(i).items, load: group(i).load, next: group(i - 1).items,
    })),
  };
}

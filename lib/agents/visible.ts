import type { Agent } from "@/lib/demo/data";
import { SHOW_SAAS_FEATURES } from "@/lib/feature-flags";

const FRONT_DESK = "ön büro";
/** The other starter agents (lib/agents/starter.ts) — never stand in for the front desk by choice. */
const OTHER_STARTERS = ["hasta danışmanı", "randevu masası", "mesai dışı"];

const key = (a: Agent) => a.name.trim().toLocaleLowerCase("tr");

/**
 * The agents the panel shows. With SHOW_SAAS_FEATURES off that is only the
 * front desk; the rest stay in the database and keep working as they were.
 *
 * Names are editable, so a clinic may have renamed "Ön Büro". Then its active
 * agent is shown instead — the page must never lock a clinic out of its line.
 */
export function visibleAgents(agents: Agent[]): Agent[] {
  if (SHOW_SAAS_FEATURES || agents.length === 0) return agents;
  const custom = agents.filter((a) => !OTHER_STARTERS.includes(key(a)));
  const pick =
    agents.find((a) => key(a) === FRONT_DESK) ??
    custom.find((a) => a.active) ??
    agents.find((a) => a.active) ??
    custom[0] ??
    agents[0];
  return [pick];
}

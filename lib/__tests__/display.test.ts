import { describe, expect, it } from "vitest";
import { callerLabel, noteFor } from "@/lib/calls/display";
import { visibleAgents } from "@/lib/agents/visible";
import { SHOW_SAAS_FEATURES } from "@/lib/feature-flags";
import { STARTER_AGENTS } from "@/lib/agents/starter";

const NOTE =
  "Randevu saati görüşmede netleşmedi — takvime yazılmadı. Ajanda check_availability/book_appointment araçlarının tanımlı olduğunu doğrulayın.";

describe("panel display rules", () => {
  it("names a nameless caller in Turkish", () => {
    expect(callerLabel("Unknown", "tr")).toBe("Bilinmeyen numara");
    expect(callerLabel("Ayşe Yıldırım", "tr")).toBe("Ayşe Yıldırım");
  });

  it("always shows the operator the full note", () => {
    expect(noteFor(NOTE, true)).toBe(NOTE);
  });

  it.skipIf(SHOW_SAAS_FEATURES)("keeps the setup advice from the clinic", () => {
    expect(noteFor(NOTE, false)).toBe("Randevu saati görüşmede netleşmedi — takvime yazılmadı.");
  });

  it.skipIf(SHOW_SAAS_FEATURES)("shows only the front desk, or the active agent if it was renamed", () => {
    const shuffled = [...STARTER_AGENTS].reverse();
    expect(visibleAgents(shuffled).map((a) => a.name)).toEqual(["Ön Büro"]);
    const renamed = shuffled.map((a) => (a.name === "Ön Büro" ? { ...a, name: "Resepsiyon" } : { ...a, active: true }));
    expect(visibleAgents(renamed).map((a) => a.name)).toEqual(["Resepsiyon"]);
    expect(visibleAgents([])).toEqual([]);
  });
});

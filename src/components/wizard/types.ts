import type { ReferenceData } from "@/lib/calc/reference";
import type { KejadianLocal } from "@/lib/db/local";
import type { StepErrors } from "@/lib/schemas/kejadian";

export interface StepProps {
  k: KejadianLocal;
  update: (patch: Partial<KejadianLocal>) => void;
  reference: ReferenceData;
  errors?: StepErrors;
}

import { Badge } from "@/components/ui/badge";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/constants";
import type { EquipmentStatus } from "@/generated/prisma/enums";

const VARIANT: Record<EquipmentStatus, "default" | "secondary" | "success" | "warning" | "danger" | "outline"> = {
  IN_ARMORY: "secondary",
  WITH_SOLDIER: "success",
  IN_REPAIR: "warning",
  STORED: "outline",
  MISSING: "danger",
  AT_DEPOT: "outline",
};

export function EquipmentStatusBadge({ status }: { status: EquipmentStatus }) {
  return (
    <Badge variant={VARIANT[status]} className={status === "AT_DEPOT" ? "text-muted-foreground border-dashed" : undefined}>
      {EQUIPMENT_STATUS_LABELS[status]}
    </Badge>
  );
}

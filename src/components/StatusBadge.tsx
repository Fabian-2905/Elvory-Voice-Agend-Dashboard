import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status?: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const normalizedStatus = status?.toLowerCase() || "pending";
  
  const getStatusStyles = () => {
    switch (normalizedStatus) {
      case "confirmed":
        return "bg-success/20 text-success border-success/30";
      case "canceled":
      case "cancelled":
        return "bg-destructive/20 text-destructive border-destructive/30";
      case "pending":
      default:
        return "bg-warning/20 text-warning border-warning/30";
    }
  };

  return (
    <Badge variant="outline" className={cn("capitalize", getStatusStyles())}>
      {status || "Pending"}
    </Badge>
  );
}

import clsx from "clsx";
import { formatProfitRate, formatSigned } from "@/lib/finance/utils";

// "Lãi +2.000.000 ₫ (+10%)", màu theo lãi/lỗ.
export default function ProfitText({
  profit,
  capital,
  className,
}: {
  profit: number;
  capital: number;
  className?: string;
}) {
  const rate = formatProfitRate(profit, capital);

  return (
    <span
      className={clsx(
        "font-bold tabular-nums",
        profit > 0 ? "text-income-soft" : profit < 0 ? "text-expense-soft" : "text-text-muted",
        className
      )}
    >
      {profit > 0 ? "Lãi " : profit < 0 ? "Lỗ " : "Hoà vốn "}
      {formatSigned(profit)}
      {rate && ` (${rate})`}
    </span>
  );
}

import { Ring } from "./charts";

export function ScoreRing({ score, size = 44 }: { score: number | null; size?: number }) {
  const color = score === null ? "#cbd5e1" : score >= 70 ? "#059669" : score >= 40 ? "#2563eb" : "#94a3b8";
  return (
    <Ring value={(score ?? 0) / 100} size={size} stroke={size > 60 ? 9 : 5} color={color}>
      <span className={size > 60 ? "text-xl font-extrabold text-navy-900" : "text-[11px] font-bold text-navy-900"}>
        {score ?? "–"}
      </span>
    </Ring>
  );
}

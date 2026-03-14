import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { formatTokenAmount } from "../lib/utils";

const COLORS = ["#10b981", "#ef4444", "#94a3b8"];

export default function VoteChart({ votes }) {
  const forVotes = BigInt(votes?.for || "0");
  const againstVotes = BigInt(votes?.against || "0");
  const abstainVotes = BigInt(votes?.abstain || "0");
  const total = forVotes + againstVotes + abstainVotes;

  if (total === 0n) {
    return (
      <div className="flex items-center justify-center h-40 text-slate-400 text-sm">
        No votes cast yet
      </div>
    );
  }

  const data = [
    { name: "For", value: Number(forVotes / BigInt(10 ** 15)) / 1000 },
    { name: "Against", value: Number(againstVotes / BigInt(10 ** 15)) / 1000 },
    { name: "Abstain", value: Number(abstainVotes / BigInt(10 ** 15)) / 1000 },
  ].filter((d) => d.value > 0);

  return (
    <div>
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={55}
            outerRadius={80}
            paddingAngle={3}
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={COLORS[["For", "Against", "Abstain"].indexOf(entry.name)]}
              />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => [`${value.toLocaleString()} GOV`, ""]}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>

      <div className="grid grid-cols-3 gap-2 mt-2 text-center text-xs">
        <div>
          <p className="font-semibold text-emerald-700">
            {formatTokenAmount(votes.for)}
          </p>
          <p className="text-slate-500">For</p>
        </div>
        <div>
          <p className="font-semibold text-red-700">
            {formatTokenAmount(votes.against)}
          </p>
          <p className="text-slate-500">Against</p>
        </div>
        <div>
          <p className="font-semibold text-slate-700">
            {formatTokenAmount(votes.abstain)}
          </p>
          <p className="text-slate-500">Abstain</p>
        </div>
      </div>
    </div>
  );
}

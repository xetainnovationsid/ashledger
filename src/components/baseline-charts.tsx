"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardHeader } from "@/components/ui";
import { formatNumber } from "@/lib/labels";
import { formatRupiah, formatRupiahRingkas } from "@/lib/money";

export interface BaselinePoint {
  label: string;
  kejadian: number;
  taksiran: number;
}

function Chart({
  eyebrow,
  title,
  data,
  dataKey,
  name,
  color,
  format,
}: {
  eyebrow: string;
  title: string;
  data: BaselinePoint[];
  dataKey: "kejadian" | "taksiran";
  name: string;
  color: string;
  format: (n: number) => string;
}) {
  return (
    <Card className="space-y-4">
      <CardHeader eyebrow={eyebrow} title={title} />
      <div role="img" aria-label={`Grafik ${title}`} className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#254396" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "#b3c4eb" }}
              interval="preserveStartEnd"
              axisLine={{ stroke: "#254396" }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={format}
              width={dataKey === "taksiran" ? 88 : 40}
              tick={{ fontSize: 12, fill: "#b3c4eb" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "rgba(124, 164, 255, 0.1)" }}
              contentStyle={{
                backgroundColor: "#0f266e",
                borderColor: "#254396",
                borderRadius: "3px",
                color: "#f4f6fc",
                fontSize: "13px",
              }}
              formatter={(v) =>
                dataKey === "taksiran"
                  ? [formatRupiah(Number(v)), name]
                  : [`${formatNumber(Number(v))} kejadian`, name]
              }
            />
            <Legend wrapperStyle={{ fontSize: "12px", color: "#b3c4eb", paddingTop: "8px" }} />
            <Bar dataKey={dataKey} name={name} fill={color} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="border-t border-border/60 pt-3 text-xs text-muted sm:text-sm">
        Tabel lengkap per bulan tersedia di bagian bawah halaman.
      </p>
    </Card>
  );
}

export function BaselineCharts({ data }: { data: BaselinePoint[] }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Chart
        eyebrow="Tren Bulanan · 01"
        title="Jumlah kejadian per bulan"
        data={data}
        dataKey="kejadian"
        name="Jumlah kejadian"
        color="#7ca4ff"
        format={(n) => String(n)}
      />
      <Chart
        eyebrow="Tren Bulanan · 02"
        title="Taksiran kerugian per bulan"
        data={data}
        dataKey="taksiran"
        name="Taksiran kerugian"
        color="#facc15"
        format={formatRupiahRingkas}
      />
    </div>
  );
}

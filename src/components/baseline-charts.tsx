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
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "var(--muted)" }}
              interval="preserveStartEnd"
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={format}
              width={dataKey === "taksiran" ? 88 : 40}
              tick={{ fontSize: 12, fill: "var(--muted)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "color-mix(in srgb, var(--primary) 12%, transparent)" }}
              contentStyle={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--border)",
                borderRadius: "3px",
                color: "var(--foreground)",
                fontSize: "13px",
              }}
              formatter={(v) =>
                dataKey === "taksiran"
                  ? [formatRupiah(Number(v)), name]
                  : [`${formatNumber(Number(v))} kejadian`, name]
              }
            />
            <Legend wrapperStyle={{ fontSize: "12px", color: "var(--muted)", paddingTop: "8px" }} />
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
        color="var(--primary)"
        format={(n) => String(n)}
      />
      <Chart
        eyebrow="Tren Bulanan · 02"
        title="Taksiran kerugian per bulan"
        data={data}
        dataKey="taksiran"
        name="Taksiran kerugian"
        color="var(--accent-gold)"
        format={formatRupiahRingkas}
      />
    </div>
  );
}

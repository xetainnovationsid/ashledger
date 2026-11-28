"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui";
import { formatRupiah, formatRupiahRingkas } from "@/lib/money";

export interface BaselinePoint {
  label: string;
  kejadian: number;
  taksiran: number;
}

function Chart({ title, data, dataKey, name, format }: {
  title: string; data: BaselinePoint[]; dataKey: "kejadian" | "taksiran"; name: string; format: (n: number) => string;
}) {
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div role="img" aria-label={`Grafik ${title}`} className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#254396" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#b3c4eb" }} interval="preserveStartEnd" />
            <YAxis tickFormatter={format} width={dataKey === "taksiran" ? 90 : 40} tick={{ fontSize: 12, fill: "#b3c4eb" }} />
            <Tooltip
              contentStyle={{ backgroundColor: "#0f266e", borderColor: "#254396", borderRadius: "2px", color: "#f4f6fc" }}
              formatter={(v) => (dataKey === "taksiran" ? formatRupiah(Number(v)) : String(v))}
            />
            <Bar dataKey={dataKey} name={name} fill="#7ca4ff" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-sm text-muted">Tabel lengkap per bulan tersedia di bagian bawah halaman.</p>
    </Card>
  );
}

export function BaselineCharts({ data }: { data: BaselinePoint[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Chart title="Jumlah kejadian per bulan" data={data} dataKey="kejadian" name="Kejadian" format={(n) => String(n)} />
      <Chart title="Taksiran kerugian per bulan" data={data} dataKey="taksiran" name="Taksiran kerugian" format={formatRupiahRingkas} />
    </div>
  );
}

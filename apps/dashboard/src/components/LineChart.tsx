"use client";

import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip, type ChartOptions,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip);

interface LineChartProps {
  label: string;
  labels: string[];
  values: (number | null)[];
  min?: number;
  max?: number;
  unit?: string;
  reference?: { label: string; value: number };
}

export function LineChart({ label, labels, values, min = 0, max = 10, unit = "", reference }: LineChartProps) {
  const font = { family: "Space Grotesk, system-ui, sans-serif", size: 12 };

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#1f292b",
        titleColor: "#eef7f6",
        bodyColor: "#eef7f6",
        titleFont: font,
        bodyFont: font,
        displayColors: false,
        callbacks: { label: (item) => `${item.dataset.label}: ${item.formattedValue}${unit}` },
      },
    },
    scales: {
      x: { ticks: { color: "#afc1c3", font, maxTicksLimit: 7, maxRotation: 0 }, grid: { display: false }, border: { color: "#46575a" } },
      y: { min, max, ticks: { color: "#afc1c3", font, stepSize: max > 20 ? 40 : 2, callback: (v) => `${v}${unit}` }, grid: { color: "#1f292b" }, border: { display: false } },
    },
  };

  const data = {
    labels,
    datasets: [
      { label, data: values, borderColor: "#79bbc3", backgroundColor: "#79bbc3", borderWidth: 2, pointRadius: values.filter((v) => v !== null).length < 3 ? 4 : 0, pointHoverRadius: 4 },
      ...(reference
        ? [{ label: reference.label, data: labels.map(() => reference.value), borderColor: "#8fa2a4", backgroundColor: "#8fa2a4", borderDash: [4, 4], borderWidth: 1, pointRadius: 0, pointHoverRadius: 0 }]
        : []),
    ],
  };

  const summary = labels.map((l, i) => `${l} ${values[i] ?? "no data"}`).join(", ");
  return (
    <div className="h-48">
      <Line data={data} options={options} role="img" aria-label={`${label}: ${summary}`} />
    </div>
  );
}

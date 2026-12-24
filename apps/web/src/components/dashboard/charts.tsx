"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyPanel } from "@/components/ui/state-panel";

export function ChartCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

interface SeriesDef<T> {
  key: keyof T & string;
  label: string;
  color: string;
}

/** Responsive grouped bar chart for any date-indexed aggregation series. */
export function TimeSeriesChart<T extends { date: string }>({
  title,
  description,
  points,
  series,
  format,
}: {
  title: string;
  description?: string;
  points: T[];
  series: SeriesDef<T>[];
  format: (value: number) => string;
}) {
  const max = Math.max(
    1,
    ...points.flatMap((point) => series.map((s) => Number(point[s.key] ?? 0))),
  );

  return (
    <ChartCard title={title} description={description}>
      {points.length === 0 ? (
        <EmptyPanel title="No activity in this range" />
      ) : (
        <div>
          <div className="mb-4 flex flex-wrap gap-4 text-xs text-slate-400">
            {series.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                {s.label}
              </span>
            ))}
          </div>
          <div className="flex h-44 items-end gap-1 overflow-x-auto pb-2 sm:gap-2">
            {points.map((point) => (
              <div
                key={point.date}
                className="group flex h-full min-w-8 flex-1 flex-col items-center justify-end gap-1"
              >
                <div className="flex h-full w-full items-end justify-center gap-0.5">
                  {series.map((s) => {
                    const value = Number(point[s.key] ?? 0);
                    return (
                      <div
                        key={s.key}
                        title={`${point.date} · ${s.label}: ${format(value)}`}
                        className="w-full max-w-4 rounded-t transition-opacity group-hover:opacity-80"
                        style={{
                          height: `${Math.max(value > 0 ? 3 : 0, (value / max) * 100)}%`,
                          backgroundColor: s.color,
                        }}
                      />
                    );
                  })}
                </div>
                <span className="w-full truncate text-center text-[10px] text-slate-500">
                  {point.date.slice(5)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-slate-500">
            <span>{points.at(0)?.date ?? ""}</span>
            <span>{points.at(-1)?.date ?? ""}</span>
          </div>
        </div>
      )}
    </ChartCard>
  );
}

export interface BarItem {
  label: string;
  value: number;
  display?: string;
}

/** Horizontal bars for revenues, statuses, ratings and distributions. */
export function HorizontalBars({
  title,
  description,
  items,
  color = "bg-brand-400",
}: {
  title: string;
  description?: string;
  items: BarItem[];
  color?: string;
}) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ChartCard title={title} description={description}>
      {items.length === 0 ? (
        <EmptyPanel title="No data yet" />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.label}>
              <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                <span className="truncate capitalize text-slate-300">{item.label}</span>
                <span className="shrink-0 font-medium text-white">
                  {item.display ?? item.value}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/5">
                <div
                  className={`h-full rounded-full ${color}`}
                  style={{ width: `${(item.value / max) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </ChartCard>
  );
}

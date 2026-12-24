"use client";

import type { PaginatedTable } from "@pixelmart/shared";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";

export interface TableColumn<T> {
  header: string;
  cell: (row: T) => React.ReactNode;
  align?: "left" | "right";
  className?: string;
}

/** One reusable, mobile-friendly table with loading, empty, error and pagination states. */
export function DataTable<T>({
  title,
  description,
  columns,
  table,
  loading,
  error,
  onPageChange,
  onRetry,
  emptyTitle = "Nothing to show",
  emptyDescription,
}: {
  title: string;
  description?: string;
  columns: TableColumn<T>[];
  table: PaginatedTable<T> | null;
  loading: boolean;
  error: string | null;
  onPageChange: (page: number) => void;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {error && !table ? (
          <ErrorPanel message={error} onRetry={onRetry} />
        ) : loading && !table ? (
          <LoadingPanel label="Loading table…" />
        ) : !table || table.items.length === 0 ? (
          <EmptyPanel title={emptyTitle} description={emptyDescription} />
        ) : (
          <>
            {error && <p className="mb-3 text-xs text-amber-300">{error}</p>}
            <div className="overflow-x-auto rounded-lg border border-white/10">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                  <tr>
                    {columns.map((column) => (
                      <th
                        key={column.header}
                        className={`px-4 py-3 font-medium ${column.align === "right" ? "text-right" : "text-left"} ${column.className ?? ""}`}
                      >
                        {column.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {table.items.map((row, index) => (
                    <tr key={index} className="transition-colors hover:bg-white/[0.02]">
                      {columns.map((column) => (
                        <td
                          key={column.header}
                          className={`px-4 py-3 align-top text-slate-200 ${column.align === "right" ? "text-right" : "text-left"} ${column.className ?? ""}`}
                        >
                          {column.cell(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <span>
                {table.total} total · page {table.page} of {table.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={table.page <= 1 || loading}
                  onClick={() => onPageChange(table.page - 1)}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={table.page >= table.totalPages || loading}
                  onClick={() => onPageChange(table.page + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

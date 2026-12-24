"use client";

import { useRef } from "react";
import { RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FilterInput, FilterSelect } from "@/components/products/filter-field";
import type { Role } from "@pixelmart/shared";
import type { DashboardRangeValue } from "@/lib/dashboard-api";
import { DEFAULT_FILTERS, type DashboardFilters } from "@/lib/dashboard-filters";

const RANGE_OPTIONS: ReadonlyArray<{ value: DashboardRangeValue; label: string }> = [
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "12m", label: "Last 12 months" },
];

const RATING_OPTIONS = [
  { value: "", label: "Any rating" },
  { value: "5", label: "5 stars" },
  { value: "4", label: "4+ stars" },
  { value: "3", label: "3+ stars" },
  { value: "2", label: "2+ stars" },
  { value: "1", label: "1+ stars" },
];

const ROLE_OPTIONS: ReadonlyArray<{ value: Role | ""; label: string }> = [
  { value: "", label: "All roles" },
  { value: "buyer", label: "Buyer" },
  { value: "seller", label: "Seller" },
  { value: "admin", label: "Admin" },
];

export interface StatusOption {
  value: string;
  label: string;
}

/** Shared filter toolbar; all changes reset pagination and sync to the URL. */
export function DashboardFilterBar({
  filters,
  statusOptions,
  statusLabel,
  showRole = false,
  onChange,
}: {
  filters: DashboardFilters;
  statusOptions: StatusOption[];
  statusLabel: string;
  showRole?: boolean;
  onChange: (patch: Partial<DashboardFilters>) => void;
}) {
  const searchRef = useRef<HTMLInputElement>(null);

  const activeStatus =
    filters.tab === "orders"
      ? filters.orderStatus
      : filters.tab === "products"
        ? filters.productStatus
        : filters.tab === "reviews"
          ? filters.reviewStatus
          : filters.userStatus;

  function setStatus(value: string): void {
    const key =
      filters.tab === "orders"
        ? "orderStatus"
        : filters.tab === "products"
          ? "productStatus"
          : filters.tab === "reviews"
            ? "reviewStatus"
            : "userStatus";
    onChange({ [key]: value });
  }

  function submitSearch(): void {
    onChange({ q: (searchRef.current?.value ?? "").trim() });
  }

  return (
    <div className="rounded-xl border border-white/10 bg-ink-900/60 p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelect
          label="Date range"
          value={filters.range}
          options={RANGE_OPTIONS}
          onChange={(range) => onChange({ range })}
        />
        <FilterSelect
          label={statusLabel}
          value={activeStatus}
          options={[{ value: "", label: "All statuses" }, ...statusOptions]}
          onChange={setStatus}
        />
        {showRole && (
          <FilterSelect
            label="Role"
            value={filters.userRole}
            options={ROLE_OPTIONS}
            onChange={(userRole) => onChange({ userRole })}
          />
        )}
        <FilterSelect
          label="Minimum rating"
          value={filters.rating}
          options={RATING_OPTIONS}
          onChange={(rating) => onChange({ rating })}
        />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <label htmlFor="dashboard-search" className="text-xs text-slate-500">
            Search
          </label>
          <div className="mt-1 flex gap-2">
            <Input
              key={filters.q}
              ref={searchRef}
              id="dashboard-search"
              aria-label="Search dashboard table"
              defaultValue={filters.q}
              onKeyDown={(event) => {
                if (event.key === "Enter") submitSearch();
              }}
              placeholder="Search table…"
            />
            <Button
              type="button"
              variant="outline"
              aria-label="Apply search"
              onClick={submitSearch}
              className="h-10 w-10 shrink-0 px-0"
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="lg:col-span-2">
          <FilterInput
            label="From"
            type="date"
            value={filters.from}
            onChange={(from) =>
              onChange({ from, to: filters.to && from > filters.to ? "" : filters.to })
            }
          />
        </div>
        <div className="lg:col-span-2">
          <FilterInput
            label="To"
            type="date"
            value={filters.to}
            onChange={(to) =>
              onChange({ to, from: filters.from && to < filters.from ? "" : filters.from })
            }
          />
        </div>
        <div className="flex items-end lg:col-span-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-10 w-full"
            onClick={() => onChange({ ...DEFAULT_FILTERS, tab: filters.tab, range: filters.range })}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset filters
          </Button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminCategoryView } from "@pixelmart/shared";
import { PageIntro } from "@/components/management/page-intro";
import { StatusBadge } from "@/components/management/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { ApiError } from "@/lib/api";
import { adminApi } from "@/lib/management-api";

export function CategoryManager() {
  const [categories, setCategories] = useState<AdminCategoryView[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [edits, setEdits] = useState<Record<string, { name: string; slug: string }>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await adminApi.categories();
      setCategories(list);
      setEdits(
        Object.fromEntries(
          list.map((category) => [category.id, { name: category.name, slug: category.slug }]),
        ),
      );
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not load categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminApi
      .categories()
      .then((list) => {
        if (!active) return;
        setCategories(list);
        setEdits(
          Object.fromEntries(
            list.map((category) => [category.id, { name: category.name, slug: category.slug }]),
          ),
        );
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof ApiError ? cause.message : "Could not load categories.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function create(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.createCategory({ name, slug, ...(description ? { description } : {}) });
      setName("");
      setSlug("");
      setDescription("");
      setNotice("Category created.");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not create the category.");
    } finally {
      setBusy(false);
    }
  }

  async function save(category: AdminCategoryView): Promise<void> {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.updateCategory(
        category.id,
        edits[category.id] ?? {
          name: category.name,
          slug: category.slug,
        },
      );
      setNotice("Category updated.");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not update the category.");
    } finally {
      setBusy(false);
    }
  }

  async function deactivate(category: AdminCategoryView): Promise<void> {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.deactivateCategory(category.id);
      setNotice("Category deactivated and removed from the public list.");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not deactivate the category.");
    } finally {
      setBusy(false);
    }
  }

  async function activate(category: AdminCategoryView): Promise<void> {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.activateCategory(category.id);
      setNotice("Category activated and added back to public browsing.");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not activate the category.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      <PageIntro
        title="Categories"
        description="Organise the catalogue. Deactivating a category removes it from public browsing."
      />

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <ErrorPanel message={error} />}
      {loading && <LoadingPanel label="Loading categoriesâ€¦" />}

      {!loading && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Add category</CardTitle>
              <CardDescription>Lowercase hyphenated slugs keep URLs clean.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={create}>
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    minLength={2}
                    maxLength={80}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="slug">Slug</Label>
                  <Input
                    id="slug"
                    value={slug}
                    onChange={(event) => setSlug(event.target.value)}
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    required
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="description">Description (optional)</Label>
                  <Input
                    id="description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={1000}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" disabled={busy}>
                    Add category
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {categories.length === 0 ? (
            <EmptyPanel title="No categories yet" description="Add one to get started." />
          ) : (
            <div className="space-y-3">
              {categories.map((category) => (
                <Card key={category.id}>
                  <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-end">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={category.isActive ? "active" : "inactive"} />
                        <span className="text-xs text-slate-500">
                          {category.productCount} public products
                        </span>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label htmlFor={`name-${category.id}`}>Name</Label>
                          <Input
                            id={`name-${category.id}`}
                            value={edits[category.id]?.name ?? ""}
                            onChange={(event) =>
                              setEdits((current) => ({
                                ...current,
                                [category.id]: {
                                  name: event.target.value,
                                  slug: current[category.id]?.slug ?? category.slug,
                                },
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`slug-${category.id}`}>Slug</Label>
                          <Input
                            id={`slug-${category.id}`}
                            value={edits[category.id]?.slug ?? ""}
                            onChange={(event) =>
                              setEdits((current) => ({
                                ...current,
                                [category.id]: {
                                  name: current[category.id]?.name ?? category.name,
                                  slug: event.target.value,
                                },
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" disabled={busy} onClick={() => void save(category)}>
                        Save
                      </Button>
                      {category.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void deactivate(category)}
                        >
                          Deactivate
                        </Button>
                      )}
                      {!category.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void activate(category)}
                        >
                          Activate
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}

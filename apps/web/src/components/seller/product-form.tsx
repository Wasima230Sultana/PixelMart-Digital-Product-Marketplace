"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AllowedAssetMimeType, CategorySummary } from "@pixelmart/shared";
import { StatusBadge } from "@/components/management/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { ApiError } from "@/lib/api";
import {
  sellerProductApi,
  uploadApi,
  type DigitalAssetInput,
  type ProductInput,
  type ProductPatch,
} from "@/lib/management-api";
import { publicGet } from "@/lib/public-api";

const splitList = (value: string): string[] =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tags, setTags] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [gallery, setGallery] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [currentAsset, setCurrentAsset] = useState<string | null>(null);
  const [currentStatus, setCurrentStatus] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [discountPrice, setDiscountPrice] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([
      publicGet<CategorySummary[]>("/api/categories"),
      productId ? sellerProductApi.get(productId) : Promise.resolve(null),
    ])
      .then(([list, product]) => {
        if (!active) return;
        setCategories(list);
        setCategoryId((product?.categoryId ?? list[0]?.id ?? "") as string);
        if (product) {
          setTitle(product.title);
          setShortDescription(product.shortDescription);
          setDescription(product.description);
          setPrice(String(product.price / 100));
          setTags(product.tags.join(", "));
          setCoverImageUrl(product.coverImageUrl ?? "");
          setGallery(product.galleryImageUrls.join(", "));
          setCurrentAsset(`${product.asset.fileName} · ${product.asset.sizeBytes} bytes`);
          setCurrentStatus(product.status);
        }
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof ApiError ? cause.message : "Could not load the editor.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  async function uploadAsset(selected: File): Promise<DigitalAssetInput> {
    const mimeType = (selected.type || "application/octet-stream") as AllowedAssetMimeType;
    const ticket = await uploadApi.sign({
      fileName: selected.name,
      mimeType,
      sizeBytes: selected.size,
    });
    const response = await fetch(ticket.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body: selected,
    });
    if (!response.ok) throw new Error("The file upload failed. Please try again.");
    return {
      fileKey: ticket.fileKey,
      fileName: selected.name,
      mimeType,
      sizeBytes: selected.size,
    };
  }

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const asset = file ? await uploadAsset(file) : null;
      const fields = {
        categoryId,
        title,
        shortDescription,
        description,
        price: Math.round(Number(price) * 100),
        tags: splitList(tags),
        galleryImageUrls: splitList(gallery),
        ...(coverImageUrl ? { coverImageUrl } : {}),
      };

      if (productId) {
        const patch: ProductPatch = {
          ...fields,
          ...(asset ? { digitalAsset: asset } : {}),
        };
        const saved = await sellerProductApi.update(productId, patch);
        setCurrentStatus(saved.status);
        setNotice("Changes saved.");
      } else {
        if (!asset) throw new Error("Choose the digital file to sell.");
        const input: ProductInput = { ...fields, digitalAsset: asset };
        await sellerProductApi.create(input);
        router.push("/seller/products");
        router.refresh();
      }
    } catch (cause) {
      setError(
        cause instanceof ApiError || cause instanceof Error ? cause.message : "Save failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingPanel label="Loading the product editor…" />;
  if (error && !categories.length) return <ErrorPanel message={error} />;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {currentStatus && (
        <div className="flex items-center gap-2 text-sm text-slate-400">
          Status <StatusBadge status={currentStatus} />
        </div>
      )}
      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <ErrorPanel message={error} />}

      <Card>
        <CardHeader>
          <CardTitle>{productId ? "Edit product" : "New product"}</CardTitle>
          <CardDescription>
            New products start as drafts. Submit them for review when everything looks right.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={submit}>
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                minLength={3}
                maxLength={160}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select
                id="category"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                required
              >
                <option value="" disabled>
                  Choose a category
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="discountPrice">Discount Price (USD)</Label>
              <Input
                id="discountPrice"
                type="number"
                min="0"
                step="0.01"
                value={discountPrice}
                onChange={(event) => setDiscountPrice(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shortDescription">Short description</Label>
              <Input
                id="shortDescription"
                value={shortDescription}
                onChange={(event) => setShortDescription(event.target.value)}
                minLength={10}
                maxLength={300}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                minLength={20}
                maxLength={20000}
                rows={7}
                required
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="price">Price (USD)</Label>
                <Input
                  id="price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tags">Tags (comma separated)</Label>
                <Input
                  id="tags"
                  value={tags}
                  onChange={(event) => setTags(event.target.value)}
                  placeholder="react, dashboard, template"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cover">Cover image URL (optional)</Label>
              <Input
                id="cover"
                type="url"
                value={coverImageUrl}
                onChange={(event) => setCoverImageUrl(event.target.value)}
                placeholder="https://…"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gallery">Preview image URLs (comma separated, optional)</Label>
              <Input
                id="gallery"
                value={gallery}
                onChange={(event) => setGallery(event.target.value)}
                placeholder="https://…, https://…"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="asset">Digital file</Label>
              <Input
                id="asset"
                type="file"
                accept=".zip,.pdf,.epub,.txt,application/zip,application/pdf,application/epub+zip,text/plain,application/octet-stream"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                required={!productId}
              />
              <p className="text-xs text-slate-500">
                {currentAsset
                  ? `Current file: ${currentAsset}. Choose a new file only to replace it.`
                  : "Stored privately. Up to 100 MiB."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : productId ? "Save changes" : "Create draft"}
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/seller/products">Back to products</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

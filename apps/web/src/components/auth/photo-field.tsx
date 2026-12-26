"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { LoaderCircle, Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { apiUpload } from "@/lib/api";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type PhotoFieldBaseProps = {
  value: string;
  id?: string;
  name?: string;
  disabled?: boolean;
};

type PhotoFieldProps = PhotoFieldBaseProps &
  (
    | {
        deferUpload?: false;
        onChange: (url: string) => void;
        onFileSelected?: never;
      }
    | {
        deferUpload: true;
        onChange?: never;
        onFileSelected: (file: File) => void;
      }
  );

export function PhotoField(props: PhotoFieldProps) {
  const {
    value,
    id = "photo",
    name = "",
    disabled = false,
  } = props;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    // Allow selecting the same file again.
    event.target.value = "";

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      toast.error("Please choose a JPG, PNG, or WebP image.");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be smaller than 5 MB.");
      return;
    }

    if (props.deferUpload === true) {
      props.onFileSelected(file);
      setPreviewUrl(URL.createObjectURL(file));
      return;
    }

    const formData = new FormData();
    formData.append("image", file);

    setUploading(true);

    try {
      const result = await apiUpload<{ avatarUrl: string }>(
        "/api/me/avatar",
        formData,
      );

      if (!result.avatarUrl) {
        throw new Error("The server did not return an image URL.");
      }

      props.onChange(result.avatarUrl);
      toast.success("Profile photo updated.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not upload your photo.",
      );
    } finally {
      setUploading(false);
    }
  }

  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";
  const image = previewUrl || value;

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        Profile photo
      </p>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white/5 text-lg font-semibold text-slate-300">
          {image ? (
            <img
              src={image}
              alt={name || "Profile photo"}
              className="size-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-medium text-slate-200">
            Choose a profile photo
          </p>
          <p className="text-xs text-slate-500">
            JPG, PNG, or WebP. Maximum file size: 5 MB.
          </p>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {uploading ? "Uploading..." : "Upload photo"}
          </Button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        disabled={disabled || uploading}
        onChange={handleUpload}
      />
    </div>
  );
}
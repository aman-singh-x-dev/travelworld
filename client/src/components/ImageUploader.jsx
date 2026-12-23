import { useEffect, useId, useState } from 'react';
import { Link as LinkIcon, Upload, X } from 'lucide-react';
import {
  CURATED_TOUR_PRESETS,
  handleImageFallback,
  resolveImageSrc,
} from '../utils/media';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 8 * 1024 * 1024;

async function optimizeHighDpiImage(file) {
  const bitmap = await createImageBitmap(file);
  const maxDim = 2400;
  let { width, height } = bitmap;
  if (width > maxDim || height > maxDim) {
    const scale = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const outType = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, outType, 0.94)
  );
  if (!blob) throw new Error('Unable to optimize image.');
  const ext = outType === 'image/webp' ? 'webp' : 'jpg';
  const baseName = file.name.replace(/\.[^.]+$/, '');
  return new File([blob], `${baseName}-hd.${ext}`, { type: outType });
}

export default function ImageUploader({
  label = 'Photo',
  file = null,
  url = '',
  onFileChange,
  onUrlChange,
  currentImageUrl = '',
  showPresets = false,
  previewAspect = 'aspect-[4/3]',
}) {
  const inputId = useId();
  const [mode, setMode] = useState(url && !file ? 'url' : 'file');
  const [error, setError] = useState('');
  const [oversizedFile, setOversizedFile] = useState(null);
  const [optimizing, setOptimizing] = useState(false);
  const [objectUrl, setObjectUrl] = useState('');

  useEffect(() => {
    if (!file) {
      setObjectUrl('');
      return undefined;
    }
    const created = URL.createObjectURL(file);
    setObjectUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [file]);

  const handleFileSelect = (selected) => {
    setError('');
    setOversizedFile(null);
    if (!selected) return;

    if (!ALLOWED_TYPES.has(selected.type)) {
      setError('Image must be JPG, PNG, or WebP.');
      return;
    }
    if (selected.size > MAX_BYTES) {
      setOversizedFile(selected);
      setError(
        `File is ${(selected.size / (1024 * 1024)).toFixed(1)} MB (limit 8 MB). You can optimize it to high-DPI below.`
      );
      return;
    }

    // Lossless pass-through: files <= 8 MB go untouched byte-for-byte
    onFileChange?.(selected);
    onUrlChange?.('');
  };

  const handleOptimize = async () => {
    if (!oversizedFile) return;
    setOptimizing(true);
    setError('');
    try {
      const optimized = await optimizeHighDpiImage(oversizedFile);
      if (optimized.size > MAX_BYTES) {
        setError('Optimized image is still over 8 MB. Please choose a smaller file.');
        return;
      }
      setOversizedFile(null);
      onFileChange?.(optimized);
      onUrlChange?.('');
    } catch (err) {
      setError(err.message || 'Unable to optimize image.');
    } finally {
      setOptimizing(false);
    }
  };

  const switchMode = (nextMode) => {
    setError('');
    setOversizedFile(null);
    setMode(nextMode);
    if (nextMode === 'url') {
      onFileChange?.(null);
    } else {
      onUrlChange?.('');
    }
  };

  const clearSelection = () => {
    setError('');
    setOversizedFile(null);
    onFileChange?.(null);
    onUrlChange?.('');
  };

  const activePreview =
    objectUrl || (url && url.trim()) || (currentImageUrl && currentImageUrl.trim()) || '';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[var(--ink-primary)]">
          {label}
        </span>
        <div className="inline-flex rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-0.5 text-[12px]">
          <button
            type="button"
            onClick={() => switchMode('file')}
            className={`inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 transition-colors cursor-pointer ${
              mode === 'file'
                ? 'bg-[var(--accent-primary)] text-[#FBF9F5]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Upload size={13} strokeWidth={1.5} />
            Upload file
          </button>
          <button
            type="button"
            onClick={() => switchMode('url')}
            className={`inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 transition-colors cursor-pointer ${
              mode === 'url'
                ? 'bg-[var(--accent-primary)] text-[#FBF9F5]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <LinkIcon size={13} strokeWidth={1.5} />
            HTTPS URL
          </button>
        </div>
      </div>

      {mode === 'file' ? (
        <label
          htmlFor={inputId}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) handleFileSelect(dropped);
          }}
          className="flex cursor-pointer items-center justify-between gap-3 rounded border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-3 text-[13px] text-[var(--ink-secondary)] hover:border-[var(--ink-primary)] transition-colors"
        >
          <span className="truncate">
            {file
              ? `${file.name} (${
                  file.size >= 1024 * 1024
                    ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                    : `${(file.size / 1024).toFixed(0)} KB`
                } · original)`
              : 'Choose JPG, PNG, or WebP (max 8 MB · original quality)'}
          </span>
          <span className="shrink-0 font-mono-label text-[11px] uppercase text-[var(--accent-primary)]">
            Browse
          </span>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) handleFileSelect(selected);
              e.target.value = '';
            }}
          />
        </label>
      ) : (
        <div className="space-y-2.5">
          <input
            type="url"
            value={url}
            onChange={(e) => {
              setError('');
              onUrlChange?.(e.target.value);
            }}
            placeholder="https://images.unsplash.com/..."
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
          />

          {showPresets && (
            <div>
              <p className="mb-1.5 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                Curated travel presets
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CURATED_TOUR_PRESETS.map((preset) => {
                  const selected = url === preset.url;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setError('');
                        onFileChange?.(null);
                        onUrlChange?.(preset.url);
                      }}
                      className={`group overflow-hidden rounded-[2px] border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[var(--accent-primary)]'
                          : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-[var(--bg-surface)]">
                        <img
                          src={preset.url}
                          alt={preset.label}
                          onError={handleImageFallback}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="px-2 py-1 text-[11px] font-medium text-[var(--ink-primary)] truncate">
                        {preset.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-[var(--status-error-bg)] px-3 py-2 text-[12px] text-[var(--status-error-ink)]">
          <span>{error}</span>
          {oversizedFile && (
            <button
              type="button"
              onClick={handleOptimize}
              disabled={optimizing}
              className="rounded border border-current px-2.5 py-1 font-medium hover:opacity-85 cursor-pointer"
            >
              {optimizing ? 'Optimizing...' : 'Optimize to high-DPI (2400px, 0.94)'}
            </button>
          )}
        </div>
      )}

      {activePreview && (
        <div className="flex items-start gap-3 pt-1">
          <div
            className={`w-28 shrink-0 overflow-hidden rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] ${previewAspect}`}
          >
            <img
              src={resolveImageSrc(activePreview)}
              alt="Selected preview"
              onError={handleImageFallback}
              className="h-full w-full object-cover"
            />
          </div>
          {(file || url) && (
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-secondary)] hover:text-[var(--status-error-ink)] cursor-pointer"
            >
              <X size={13} strokeWidth={1.5} />
              Clear selection
            </button>
          )}
        </div>
      )}
    </div>
  );
}

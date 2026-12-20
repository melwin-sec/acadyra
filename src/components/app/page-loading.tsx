import { BrandSymbol } from "@/components/brand/brand-symbol";

export function PageLoading({ page }: { page: string }) {
  return (
    <p role="status" className="flex items-center gap-3 py-6 text-sm text-muted">
      <BrandSymbol alt="" width={27} height={24} />
      Loading {page}…
    </p>
  );
}

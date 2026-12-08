export function PageLoading({ page }: { page: string }) {
  return (
    <p role="status" className="py-6 text-sm text-muted">
      Loading {page}…
    </p>
  );
}

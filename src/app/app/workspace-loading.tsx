/** Screen-reader-only feedback; never render a visual interstitial or fake page. */
export function WorkspaceLoading({ message }: { message: string }) {
  return <p role="status" className="sr-only">{message}</p>;
}

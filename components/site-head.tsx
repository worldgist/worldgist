/** Native no-op — document head is web-only. */
export function SiteHead(_props: {
  title?: string;
  description?: string;
  path?: string;
  noIndex?: boolean;
}) {
  return null;
}

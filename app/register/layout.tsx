// Rendered per request so the page arrives with its content (not a "লোড হচ্ছে…" placeholder that waits for JavaScript).
export const dynamic = 'force-dynamic';

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

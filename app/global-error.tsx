'use client';

/** Last-resort boundary (errors in the root layout itself). Inline styles only — no CSS may be available. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="bn">
      <body style={{ margin: 0, background: '#111a2e', color: '#f1f5f9', fontFamily: 'system-ui, sans-serif' }}>
        <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
          <div style={{ fontSize: 40 }}>⚠️</div>
          <h1 style={{ fontSize: 24, margin: '16px 0 8px' }}>কিছু একটা সমস্যা হয়েছে</h1>
          <p style={{ opacity: 0.7, maxWidth: 360 }}>পেজটি এই মুহূর্তে লোড করা যায়নি। একটু পরে আবার চেষ্টা করুন।</p>
          <button
            type="button"
            onClick={() => reset()}
            style={{ marginTop: 20, padding: '12px 24px', borderRadius: 12, border: 0, color: '#fff', fontWeight: 600, background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}
          >
            আবার চেষ্টা করুন
          </button>
          {error.digest && <p style={{ marginTop: 20, fontSize: 12, opacity: 0.5 }}>ত্রুটি কোড: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}

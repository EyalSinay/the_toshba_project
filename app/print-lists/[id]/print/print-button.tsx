'use client';

export function PrintButton() {
  return (
    <button type="button" className="btn btn-primary no-print mb-6" onClick={() => window.print()}>
      הדפסה
    </button>
  );
}

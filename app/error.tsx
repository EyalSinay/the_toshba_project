'use client';

import { Page } from '@/ui/components/page';

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <Page title="אירעה שגיאה" width="narrow">
      <p className="mb-6 text-gray-700">לא הצלחנו להציג את הדף. ייתכן שזו תקלה זמנית.</p>
      <button type="button" className="btn btn-primary" onClick={() => retry()}>
        ניסיון נוסף
      </button>
    </Page>
  );
}

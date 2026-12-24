import type { Metadata } from 'next';
import Link from 'next/link';
import { Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'הדף לא נמצא' };

export default function NotFound() {
  return (
    <Page title="הדף לא נמצא" width="narrow">
      <p className="mb-6 text-gray-700">
        ייתכן שהקישור שגוי, שהתוכן הוסר או שאין לך הרשאה לצפות בו.
      </p>
      <Link href="/articles" className="btn btn-primary">
        לרשימת המאמרים
      </Link>
    </Page>
  );
}

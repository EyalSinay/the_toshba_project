import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { findResponseById } from '@/db/opinion-repository';
import { getCurrentUser } from '@/lib/auth-utils';
import { canViewOpinionResponse } from '@/application/opinion/can-view-response';
import { OpinionEditor } from '@/ui/components/opinion-editor';

export default async function EditOpinionPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const [response, currentUser] = await Promise.all([findResponseById(id), getCurrentUser()]);

  if (!response) notFound();
  if (!currentUser) redirect(`/login?callbackUrl=/articles/${slug}/opinion/${id}/edit`);
  if (currentUser.id !== response.userId) notFound();

  const allowed = await canViewOpinionResponse(response, currentUser.id);
  if (!allowed) notFound();

  return (
    <main className="px-4 py-8" dir="rtl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold">עריכת תגובת דעה</h1>
        <Link
          href={`/articles/${slug}/opinion/${id}`}
          className="text-sm text-blue-600 hover:underline"
        >
          חזרה לצפייה
        </Link>
      </div>

      <OpinionEditor
        responseId={id}
        initialContent={response.content}
        initialClusterId={response.clusterId}
        initialPublished={response.published}
        deleteRedirectUrl={`/articles/${slug}`}
      />
    </main>
  );
}

interface AgreementNamesProps {
  agreements: Array<{ user: { id: string; name: string } }>;
}

/** The names of those who agreed, folded until asked for. */
export function AgreementNames({ agreements }: AgreementNamesProps) {
  if (agreements.length === 0) return null;
  return (
    <details className="text-sm text-gray-700">
      <summary>מי הסכים</summary>
      <ul className="mt-1 list-inside list-disc">
        {agreements.map(({ user }) => (
          <li key={user.id}>{user.name}</li>
        ))}
      </ul>
    </details>
  );
}

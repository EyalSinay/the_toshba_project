import { ActionButton } from '@/ui/components/action-button';

interface UserActionProps {
  userId: string;
  userName: string;
}

export function VerifyUserButton({ userId, userName }: UserActionProps) {
  return (
    <ActionButton
      label="אמת משתמש"
      className="btn btn-success btn-sm"
      request={{ url: `/api/admin/users/${userId}/verify`, method: 'POST' }}
      confirm={{ title: 'אימות משתמש', message: `לאמת את ${userName}?` }}
    />
  );
}

export function RevokeVerificationButton({ userId, userName }: UserActionProps) {
  return (
    <ActionButton
      label="בטל אימות"
      className="btn btn-warning btn-sm"
      request={{ url: `/api/admin/users/${userId}/verify`, method: 'DELETE' }}
      confirm={{
        title: 'ביטול אימות',
        message: `לבטל את האימות של ${userName}? המשתמש יוכל לקרוא בלבד עד לאימות חדש.`,
        variant: 'danger',
      }}
    />
  );
}

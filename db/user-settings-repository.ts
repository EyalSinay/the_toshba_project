import { db } from './prisma';

export interface DbUserSettings {
  id: string;
  userId: string;
  activeTableViewId: string | null;
}

const USER_SETTINGS_SELECT = {
  id: true,
  userId: true,
  activeTableViewId: true,
} as const;

export async function ensureUserSettings(userId: string): Promise<DbUserSettings> {
  return db().userSettings.upsert({
    where: { userId },
    update: {},
    create: { userId },
    select: USER_SETTINGS_SELECT,
  });
}

export async function setActiveTableView(
  userId: string,
  tableViewId: string | null,
): Promise<DbUserSettings> {
  return db().userSettings.update({
    where: { userId },
    data: { activeTableViewId: tableViewId },
    select: USER_SETTINGS_SELECT,
  });
}

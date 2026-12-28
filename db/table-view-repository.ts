import type { ArticlesViewConfig } from '@/domain/articles-list/view-config';
import type { JsonValue } from '@/domain/json';
import { toJson } from './json';
import { db } from './prisma';

export interface DbTableView {
  id: string;
  userSettingsId: string;
  name: string;
  scope: string;
  /** As stored; it depends on the scope, and is checked when it is read. */
  config: JsonValue;
  createdAt: Date;
  updatedAt: Date;
}

const TABLE_VIEW_SELECT = {
  id: true,
  userSettingsId: true,
  name: true,
  scope: true,
  config: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function listTableViews(
  userSettingsId: string,
  scope: string,
): Promise<DbTableView[]> {
  return db().tableView.findMany({
    where: { userSettingsId, scope },
    select: TABLE_VIEW_SELECT,
    orderBy: { createdAt: 'asc' },
  });
}

export async function findTableViewById(id: string): Promise<DbTableView | null> {
  return db().tableView.findUnique({ where: { id }, select: TABLE_VIEW_SELECT });
}

export async function createTableView(data: {
  userSettingsId: string;
  name: string;
  scope: string;
  config: ArticlesViewConfig;
}): Promise<DbTableView> {
  return db().tableView.create({
    data: {
      userSettingsId: data.userSettingsId,
      name: data.name,
      scope: data.scope,
      config: toJson(data.config),
    },
    select: TABLE_VIEW_SELECT,
  });
}

export async function updateTableView(
  id: string,
  data: { name?: string; config?: ArticlesViewConfig },
): Promise<DbTableView> {
  return db().tableView.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.config !== undefined ? { config: toJson(data.config) } : {}),
    },
    select: TABLE_VIEW_SELECT,
  });
}

export async function deleteTableView(id: string): Promise<void> {
  await db().tableView.delete({ where: { id } });
}

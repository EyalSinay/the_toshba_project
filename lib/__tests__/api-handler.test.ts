import type { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { conflict, forbidden, notFound } from '@/domain/errors';
import { apiSuccess } from '../api-error';
import { parseBody, route } from '../api-handler';

const call = async (handler: Parameters<typeof route>[0], body?: string) => {
  const request = new Request('http://localhost/api', { method: 'POST', body });
  const response = await route(handler)(request as NextRequest, { params: Promise.resolve({}) });
  return { status: response.status, body: await response.json() };
};
const failWith = (error: unknown) => () => Promise.reject(error);
const databaseError = (code: string) =>
  Object.assign(new Error('details of the database'), {
    name: 'PrismaClientKnownRequestError',
    code,
  });

afterEach(() => vi.restoreAllMocks());

describe('route', () => {
  it.each([
    [forbidden(), 403, 'FORBIDDEN'],
    [notFound('אין'), 404, 'NOT_FOUND'],
    [conflict('כבר'), 409, 'CONFLICT'],
    [databaseError('P2002'), 409, 'CONFLICT'],
    [databaseError('P2025'), 404, 'NOT_FOUND'],
  ])('answers %s with its status', async (error, status, code) => {
    const response = await call(failWith(error));
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ success: false, error: { code } });
  });

  it('keeps the details of an unexpected error in the log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { status, body } = await call(failWith(new Error('password=1234')));
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain('1234');
    expect(log).toHaveBeenCalledOnce();
  });
});

describe('parseBody', () => {
  const schema = z.object({ title: z.string('יש להזין כותרת') });
  const echo: Parameters<typeof route>[0] = async ({ request }) =>
    apiSuccess(await parseBody(request, schema));

  it('tells malformed JSON from a wrong shape', async () => {
    expect((await call(echo, '{')).status).toBe(400);
    const wrong = await call(echo, '{}');
    expect(wrong.status).toBe(422);
    expect(wrong.body.error).toMatchObject({
      message: 'יש להזין כותרת',
      details: { fields: { title: ['יש להזין כותרת'] } },
    });
  });

  it('drops fields the schema does not know', async () => {
    const { body } = await call(echo, '{"title":"שבת","role":"Admin"}');
    expect(body.data).toEqual({ title: 'שבת' });
  });
});

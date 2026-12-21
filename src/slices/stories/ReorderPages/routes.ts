import { assertNotEmptyString, EmmettError } from '@event-driven-io/emmett';
import {
  getETagValueFromIfMatch,
  HttpResponse,
  toWeakETag,
  type WebApiSetup,
} from '@event-driven-io/emmett-honojs';
import { handleReorderPages, type ReorderPagesCommand } from './ReorderPagesCommand';

export const api = (): WebApiSetup => (router) => {
  /**
   * @openapi
   * /api/reorderpages/{id}:
   *   post:
   *     tags: [Stories]
   *     summary: Reorder Pages
   *     description: Sets a new page order for a story. Emits Pages Reordered; rejected unless the new order lists every page of the story exactly once. storyId is taken from the path.
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: The storyId of the story whose pages are reordered
   *         example: e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31
   *       - in: header
   *         name: If-Match
   *         required: false
   *         schema:
   *           type: string
   *         description: The ETag of the last read (W/"<version>"); the command fails with 412 if the stream changed since
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [pageIds]
   *             properties:
   *               pageIds:
   *                 type: array
   *                 items:
   *                   type: string
   *                 example: [p-2b91, p-7f3a21c8]
   *     responses:
   *       '201':
   *         description: Accepted — Pages Reordered appended
   *         headers:
   *           ETag:
   *             schema:
   *               type: string
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 ok:
   *                   type: boolean
   *                 next_expected_stream_version:
   *                   type: string
   *                 last_event_global_position:
   *                   type: string
   *       '409':
   *         description: New order must list every page of the story exactly once
   *       '412':
   *         description: The stream changed since the If-Match version
   *       '500':
   *         description: Server error
   */
  router.post('/api/reorderpages/:id', async (context) => {
    const storyId = assertNotEmptyString(context.req.param('id'));
    const body = await context.req.json<{ pageIds: string[] }>();
    if (!Array.isArray(body.pageIds))
      throw new EmmettError({ errorCode: 400, message: 'pageIds must be an array of strings' });
    const correlationId = context.req.header('correlation_id') ?? storyId;

    const command: ReorderPagesCommand = {
      type: 'ReorderPages',
      data: { storyId, pageIds: body.pageIds.map((id) => assertNotEmptyString(id)) },
      metadata: { correlation_id: correlationId, causation_id: storyId },
    };

    const expectedStreamVersion = context.req.header('If-Match')
      ? BigInt(getETagValueFromIfMatch(context))
      : undefined;

    const { nextExpectedStreamVersion, lastEventGlobalPosition } = await handleReorderPages(
      storyId,
      command,
      expectedStreamVersion,
    );

    return HttpResponse({
      context,
      statusCode: 201,
      eTag: toWeakETag(nextExpectedStreamVersion),
      body: {
        ok: true,
        next_expected_stream_version: nextExpectedStreamVersion.toString(),
        last_event_global_position: lastEventGlobalPosition.toString(),
      },
    });
  });
};

import { assertNotEmptyString } from '@event-driven-io/emmett';
import {
  getETagValueFromIfMatch,
  HttpResponse,
  toWeakETag,
  type WebApiSetup,
} from '@event-driven-io/emmett-honojs';
import { handleRemovePage, type RemovePageCommand } from './RemovePageCommand';

export const api = (): WebApiSetup => (router) => {
  /**
   * @openapi
   * /api/removepage/{id}:
   *   post:
   *     tags: [Stories]
   *     summary: Remove Page
   *     description: Removes a page from a story. Emits Page Removed; rejected if the page is not in the story or it is the story's last page. storyId is taken from the path.
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: The storyId of the story to remove the page from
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
   *             required: [pageId]
   *             properties:
   *               pageId:
   *                 type: string
   *                 example: p-7f3a21c8
   *     responses:
   *       '201':
   *         description: Accepted — Page Removed appended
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
   *         description: Page not found / A story needs at least one page
   *       '412':
   *         description: The stream changed since the If-Match version
   *       '500':
   *         description: Server error
   */
  router.post('/api/removepage/:id', async (context) => {
    const storyId = assertNotEmptyString(context.req.param('id'));
    const body = await context.req.json<{ pageId: string }>();
    const correlationId = context.req.header('correlation_id') ?? storyId;

    const command: RemovePageCommand = {
      type: 'RemovePage',
      data: { storyId, pageId: assertNotEmptyString(body.pageId) },
      metadata: { correlation_id: correlationId, causation_id: storyId },
    };

    const expectedStreamVersion = context.req.header('If-Match')
      ? BigInt(getETagValueFromIfMatch(context))
      : undefined;

    const { nextExpectedStreamVersion, lastEventGlobalPosition } = await handleRemovePage(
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

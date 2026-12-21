import { assertNotEmptyString } from '@event-driven-io/emmett';
import {
  getETagValueFromIfMatch,
  HttpResponse,
  toWeakETag,
  type WebApiSetup,
} from '@event-driven-io/emmett-honojs';
import { handleDeleteStory, type DeleteStoryCommand } from './DeleteStoryCommand';

export const api = (): WebApiSetup => (router) => {
  /**
   * @openapi
   * /api/deletestory/{id}:
   *   post:
   *     tags: [Stories]
   *     summary: Delete Story
   *     description: Deletes an existing story. Emits Story Deleted; rejected if the story does not exist or was already deleted. The only command field (storyId) is taken from the path, so no request body is needed.
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: The storyId of the story to delete
   *         example: e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31
   *       - in: header
   *         name: If-Match
   *         required: false
   *         schema:
   *           type: string
   *         description: The ETag of the last read (W/"<version>"); the command fails with 412 if the stream changed since
   *     responses:
   *       '201':
   *         description: Accepted — Story Deleted appended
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
   *         description: Story not found / Story already deleted
   *       '412':
   *         description: The stream changed since the If-Match version
   *       '500':
   *         description: Server error
   */
  router.post('/api/deletestory/:id', async (context) => {
    const storyId = assertNotEmptyString(context.req.param('id'));
    const correlationId = context.req.header('correlation_id') ?? storyId;

    const command: DeleteStoryCommand = {
      type: 'DeleteStory',
      data: { storyId },
      metadata: { correlation_id: correlationId, causation_id: storyId },
    };

    const expectedStreamVersion = context.req.header('If-Match')
      ? BigInt(getETagValueFromIfMatch(context))
      : undefined;

    const { nextExpectedStreamVersion, lastEventGlobalPosition } = await handleDeleteStory(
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

import { assertNotEmptyString } from '@event-driven-io/emmett';
import {
  getETagValueFromIfMatch,
  HttpResponse,
  toWeakETag,
  type WebApiSetup,
} from '@event-driven-io/emmett-honojs';
import { handleEditStory, type EditStoryCommand } from './EditStoryCommand';

type EditStoryBody = {
  title: string;
  author: string;
  ageRange: string;
  coverImageUrl?: string;
  readingTimeMinutes?: number;
};

export const api = (): WebApiSetup => (router) => {
  /**
   * @openapi
   * /api/editstory/{id}:
   *   post:
   *     tags: [Stories]
   *     summary: Edit Story
   *     description: Edits the title, author, age range, cover image and reading time of an existing story. Emits Story Edited; rejected if the story does not exist or was deleted.
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: The storyId of the story to edit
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
   *             required: [title, author, ageRange]
   *             properties:
   *               title:
   *                 type: string
   *                 example: The Snail and the Whale
   *               author:
   *                 type: string
   *                 example: Julia Donaldson
   *               ageRange:
   *                 type: string
   *                 example: 3-5
   *               coverImageUrl:
   *                 type: string
   *                 example: https://covers.local/snail-whale.jpg
   *               readingTimeMinutes:
   *                 type: integer
   *                 format: int32
   *                 example: 8
   *     responses:
   *       '201':
   *         description: Accepted — Story Edited appended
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
   *       '400':
   *         description: title, author or ageRange missing
   *       '409':
   *         description: Story not found / Story was deleted
   *       '412':
   *         description: The stream changed since the If-Match version
   *       '500':
   *         description: Server error
   */
  router.post('/api/editstory/:id', async (context) => {
    const storyId = assertNotEmptyString(context.req.param('id'));
    const body = await context.req.json<EditStoryBody>();
    const correlationId = context.req.header('correlation_id') ?? storyId;

    const command: EditStoryCommand = {
      type: 'EditStory',
      data: {
        storyId,
        title: assertNotEmptyString(body.title),
        author: assertNotEmptyString(body.author),
        ageRange: assertNotEmptyString(body.ageRange),
        ...(body.coverImageUrl !== undefined ? { coverImageUrl: body.coverImageUrl } : {}),
        ...(body.readingTimeMinutes !== undefined
          ? { readingTimeMinutes: body.readingTimeMinutes }
          : {}),
      },
      metadata: { correlation_id: correlationId, causation_id: storyId },
    };

    const expectedStreamVersion = context.req.header('If-Match')
      ? BigInt(getETagValueFromIfMatch(context))
      : undefined;

    const { nextExpectedStreamVersion, lastEventGlobalPosition } = await handleEditStory(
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

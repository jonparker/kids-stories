import { NotFoundError } from '@event-driven-io/emmett';
import { OK, type WebApiSetup } from '@event-driven-io/emmett-honojs';
import { pongoDb } from '../../../common/pongo';
import { viewStoryCollection, type ViewStoryReadModel } from './ViewStoryProjection';

export const api = (): WebApiSetup => (router) => {
  const collection = pongoDb.collection<ViewStoryReadModel>(viewStoryCollection.tableName);

  /**
   * @openapi
   * /api/query/viewstory-collection:
   *   get:
   *     tags: [Stories]
   *     summary: View Story
   *     description: A single story with its pages, keyed by storyId (_id). A deleted story is not found.
   *     parameters:
   *       - in: query
   *         name: _id
   *         required: false
   *         schema:
   *           type: string
   *         description: When set (the storyId), returns the single story with this id instead of the full collection
   *     responses:
   *       '200':
   *         description: The ViewStory read model
   *         content:
   *           application/json:
   *             schema:
   *               oneOf:
   *                 - $ref: '#/components/schemas/ViewStoryReadModel'
   *                 - type: array
   *                   items:
   *                     $ref: '#/components/schemas/ViewStoryReadModel'
   *       '404':
   *         description: No story with this _id
   *       '500':
   *         description: Server error
   * components:
   *   schemas:
   *     ViewStoryReadModel:
   *       type: object
   *       properties:
   *         _id:
   *           type: string
   *         storyId:
   *           type: string
   *           example: e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31
   *         title:
   *           type: string
   *           example: The Snail and the Whale
   *         author:
   *           type: string
   *           example: Julia Donaldson
   *         ageRange:
   *           type: string
   *           example: 3-5
   *         pages:
   *           type: array
   *           items:
   *             type: object
   *             properties:
   *               pageId:
   *                 type: string
   *                 example: p-2b91
   *               text:
   *                 type: string
   *                 example: This is the tale of a tiny snail and a great big grey-blue humpback whale.
   *               illustrationUrl:
   *                 type: string
   *                 example: https://pictures.local/snail-whale.png
   *         coverImageUrl:
   *           type: string
   *           example: https://covers.local/snail-whale.jpg
   *         readingTimeMinutes:
   *           type: integer
   *           format: int32
   *           example: 8
   *         addedAt:
   *           type: string
   *           format: date-time
   *           example: 2026-03-02T19:14:00Z
   */
  router.get('/api/query/viewstory-collection', async (context) => {
    const id = context.req.query('_id');

    if (id) {
      const document = await collection.findOne({ _id: id });
      if (document === null) throw new NotFoundError({ id, type: 'ViewStory' });
      return OK({ context, body: toResponse(document) });
    }

    const documents = await collection.find({});
    return OK({ context, body: documents.map(toResponse) });
  });
};

// Pongo adds an internal _version (a bigint) to every document; it is not part of the read model.
const toResponse = ({ _version, ...document }: ViewStoryReadModel & { _version?: bigint }) => document;

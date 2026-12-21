import { NotFoundError } from '@event-driven-io/emmett';
import { OK, type WebApiSetup } from '@event-driven-io/emmett-honojs';
import { pongoDb } from '../../../common/pongo';
import { storyListCollection, type StoryListReadModel } from './StoryListProjection';

export const api = (): WebApiSetup => (router) => {
  const collection = pongoDb.collection<StoryListReadModel>(storyListCollection.tableName);

  /**
   * @openapi
   * /api/query/storylist-collection:
   *   get:
   *     tags: [Stories]
   *     summary: Story List
   *     description: All stories in the library (the Story List `stories` list), one entry per storyId (_id), with page count. Deleted stories are not listed.
   *     parameters:
   *       - in: query
   *         name: _id
   *         required: false
   *         schema:
   *           type: string
   *         description: When set (the storyId), returns the single story entry with this id instead of the full list
   *     responses:
   *       '200':
   *         description: The StoryList read model
   *         content:
   *           application/json:
   *             schema:
   *               oneOf:
   *                 - $ref: '#/components/schemas/StoryListReadModel'
   *                 - type: array
   *                   items:
   *                     $ref: '#/components/schemas/StoryListReadModel'
   *       '404':
   *         description: No story with this _id
   *       '500':
   *         description: Server error
   * components:
   *   schemas:
   *     StoryListReadModel:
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
   *         coverImageUrl:
   *           type: string
   *           example: https://covers.local/snail-whale.jpg
   *         pageCount:
   *           type: integer
   *           format: int32
   *           example: 12
   *         readingTimeMinutes:
   *           type: integer
   *           format: int32
   *           example: 8
   *         addedAt:
   *           type: string
   *           format: date-time
   *           example: 2026-03-02T19:14:00Z
   */
  router.get('/api/query/storylist-collection', async (context) => {
    const id = context.req.query('_id');

    if (id) {
      const document = await collection.findOne({ _id: id });
      if (document === null) throw new NotFoundError({ id, type: 'StoryList' });
      return OK({ context, body: toResponse(document) });
    }

    const documents = await collection.find({});
    return OK({ context, body: documents.map(toResponse) });
  });
};

// Pongo adds an internal _version (a bigint) to every document; it is not part of the read model.
const toResponse = ({ _version, ...document }: StoryListReadModel & { _version?: bigint }) => document;

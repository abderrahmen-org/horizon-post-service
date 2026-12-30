import { ObjectId } from 'mongodb';

// Stands in for MongoDB: keeps the posts in a list.
export function fakeDb() {
  const posts = [];
  const collection = {
    async insertOne(post) {
      const insertedId = new ObjectId();
      posts.push({ ...post, _id: insertedId });
      return { insertedId };
    },
  };
  return { posts, collection: () => collection };
}
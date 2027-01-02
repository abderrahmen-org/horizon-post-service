import { ObjectId } from 'mongodb';

// Dates and ids can't be compared as they are.
const comparable = (value) => (value instanceof Date ? value.getTime() : String(value));

// Stands in for MongoDB: keeps the posts in a list.
export function fakeDb() {
  const posts = [];
  const collection = {
    async insertOne(post) {
      const insertedId = new ObjectId();
      posts.push({ ...post, _id: insertedId });
      return { insertedId };
    },
    // Understands only the search by author: { authorId: { $in } }.
    find({ authorId }) {
      let found = posts.filter((post) => authorId.$in.includes(post.authorId));
      const cursor = {
        sort(order) {
          found.sort((a, b) => {
            for (const [key, direction] of Object.entries(order)) {
              const [x, y] = [comparable(a[key]), comparable(b[key])];
              if (x !== y) return x < y ? -direction : direction;
            }
            return 0;
          });
          return cursor;
        },
        limit(count) {
          found = found.slice(0, count);
          return cursor;
        },
        toArray: async () => found,
      };
      return cursor;
    },
  };
  return { posts, collection: () => collection };
}
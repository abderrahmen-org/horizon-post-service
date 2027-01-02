import { ObjectId } from 'mongodb';

// Dates and ids can't be compared as they are.
const comparable = (value) => (value instanceof Date ? value.getTime() : String(value));

// In MongoDB, { likes: 'id' } finds the posts whose list of likes contains the id.
const matches = (post, filter) =>
  Object.entries(filter).every(([key, value]) => (Array.isArray(post[key]) ? post[key].includes(value) : String(post[key]) === String(value)));

// Stands in for MongoDB: keeps the posts in a list.
export function fakeDb() {
  const posts = [];
  const collection = {
    async insertOne(post) {
      const insertedId = new ObjectId();
      posts.push({ ...post, _id: insertedId });
      return { insertedId };
    },
    async findOne(filter) {
      return posts.find((post) => matches(post, filter)) ?? null;
    },
    // Understands only adding to a number.
    async updateOne(filter, { $inc }) {
      const post = posts.find((one) => matches(one, filter));
      if (post) for (const [key, value] of Object.entries($inc)) post[key] += value;
    },
    // Understands only adding to a list and taking out of it.
    async findOneAndUpdate(filter, { $addToSet = {}, $pull = {}, $push = {} }) {
      const post = posts.find((one) => matches(one, filter));
      if (!post) return null;
      for (const [key, value] of Object.entries($addToSet)) if (!post[key].includes(value)) post[key] = [...post[key], value];
      for (const [key, value] of Object.entries($pull)) post[key] = post[key].filter((other) => other !== value);
      for (const [key, value] of Object.entries($push)) post[key] = [...post[key], value];
      return { ...post };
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
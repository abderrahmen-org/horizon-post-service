import { ObjectId } from "mongodb";

// Checks a text that someone wrote. Answers the problem, or null when the text is fine.
export function textProblem(text, max) {
  if (typeof text !== 'string' || !text.trim()) return 'Write something first';
  if (text.length > max) return `The text can have ${max} characters at most`;
  return null;
}

// Saves a new post. The author comes from the token, so nobody can write in someone else's name.
// The text is saved exactly as it was written.
export async function createPost(db, token, text) {
  const post = {
    authorId: token.sub,
    authorName: token.name,
    authorRole: token.role,
    text,
    likes: [],
    comments: [],
    shareCount: 0,
    sharedFrom: null,
    createdAt: new Date(),
  };
  const { insertedId } = await db.collection('posts').insertOne(post);
  return { ...post, _id: insertedId };
}

// A post as API.md describes it. Everything in a post is public, so only the name of the id changes.
export function toPost({ _id, ...post }) {
  return { id: String(_id), ...post };
}

// Keeps each person's posts sorted by date, newest first, so a feed never has to read all the posts.
// The id comes last, so that two posts with the same date always keep the same order.
export function preparePosts(db) {
  return db.collection('posts').createIndex({ authorId: 1, createdAt: -1, _id: -1 });
}

// The 50 newest posts by these people, newest first.
export async function newestPosts(db, authorIds) {
  const posts = await db
    .collection('posts')
    .find({ authorId: { $in: authorIds } })
    .sort({ createdAt: -1, _id: -1 })
    .limit(50)
    .toArray();
  return posts.map(toPost);
}

// Finds one post by its id. An id that can't be one of ours finds nothing.
const byId = (id) => ({ _id: /^[0-9a-f]{24}$/.test(id) ? new ObjectId(id) : null });

// Likes a post, or takes my like back. Answers with the post as it is now, or null when it doesn't exist.
// MongoDB makes each change in one step, so two people who like at the same moment both count.
export async function toggleLike(db, id, me) {
  const posts = db.collection('posts');
  const after = { returnDocument: 'after' };
  const unliked = await posts.findOneAndUpdate({ ...byId(id), likes: me }, { $pull: { likes: me } }, after);
  return unliked ?? posts.findOneAndUpdate(byId(id), { $addToSet: { likes: me } }, after);
}

// adds a comment to a post, Answers with the post as it is now, or null when it doesn't exist.
export async function addComment(db, id, token, text) {
  const comment = {
    id: String(new ObjectId()),
    authorId: token.sub,
    authorName: token.name,
    text,
    createdAt: new Date(),
  };
  const posts = db.collection('posts');
  const after = { returnDocument: 'after'}
  return posts.findOneAndUpdate(byId(id), { $push: { comments: comment} }, after)
}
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
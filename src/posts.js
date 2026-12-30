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
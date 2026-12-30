import jwt from 'jsonwebtoken';

export const lina = { sub: 'id-of-lina', name: 'Lina Haddad', role: 'student' };
export const omar = { sub: 'id-of-omar', name: 'Omar Said', role: 'staff' };

// What a person sends to show who they are. user-service makes the real tokens.
export const bearer = (person) => `Bearer ${jwt.sign(person, 'test', { expiresIn: '1d', jwtid: `token-of-${person.sub}` })}`;
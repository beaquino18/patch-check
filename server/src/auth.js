import jwt from 'jsonwebtoken'
import { GraphQLError } from 'graphql'

export function signToken(user) {
  const payload = {
    userId: user.id,
    role: user.role,
    ownerId: user.ownerId.toString()
  }

  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' })
}

export function getUserFromToken(authHeader) {
  if (!authHeader) return null

  const token = authHeader.replace('Bearer ', '')

  try {
    return jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return null
  }
}

export function requireAuth(context) {
  if (!context.user)
    throw new GraphQLError('You must be logged in', 
      { extensions: { code: 'UNAUTHENTICATED' }})

  return context.user
}

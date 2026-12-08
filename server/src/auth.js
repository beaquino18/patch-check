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

export function requireRole(context, role) {
  const user = requireAuth(context)

  if (user.role !== role)
    throw new GraphQLError('You do not have permission to do that',
      { extensions: { code: 'FORBIDDEN' }})

  return user
}

export function requireOwnerOrAdmin(context, ownerId) {
  const user = requireAuth(context)

  if (user.role !== 'admin' && user.ownerId !== ownerId?.toString())
    throw new GraphQLError('You can only change your own records',
      { extensions: { code: 'FORBIDDEN' }})

  return user
}

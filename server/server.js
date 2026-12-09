import bcrypt from 'bcryptjs'
import { GraphQLError } from 'graphql';
import {
  getUserFromToken,
  signToken,
  requireAuth,
  requireRole,
  requireOwnerOrAdmin,
} from './src/auth.js';
import 'dotenv/config'
import mongoose from 'mongoose';
import Owner from './src/models/Owner.js';
import Model from './src/models/Model.js';
import Device from './src/models/Device.js';
import User from './src/models/User.js';
import { ApolloServer } from "@apollo/server"; 
import { startStandaloneServer } from '@apollo/server/standalone'

await mongoose.connect(process.env.MONGO_URI)
console.log('Connected to MongoDB')

const typeDefs = `#graphql
  enum SupportStatus {
    SUPPORTED
    ENDING_SOON
    UNSUPPORTED
    UNKNOWN
  }

  type Owner {
    id: ID!
    name: String!
    devices: [Device!]!
  }

  type Model {
    id: ID!
    company: String!
    product: String!
    version: String!
    supportEndsOn: String
    status: SupportStatus!
  }

  type Device {
    id: ID!
    nickname: String!
    purchasedOn: String
    owner: Owner!
    model: Model!
  }

  type DevicePage {
    items: [Device!]!
    total: Int!
    hasMore: Boolean!
  }

  type DeviceEdge {
    node: Device!
    cursor: String!
  }

  type PageInfo {
    hasNextPage: Boolean!
    endCursor: String
  }

  type DeviceConnection {
    edges: [DeviceEdge!]!
    pageInfo: PageInfo!
  }

  type StatusCount {
    status: SupportStatus!
    count: Int!
  }

  type User {
    id: ID!
    email: String!
    role: String!
    owner: Owner!
  }

  type Query {
    allOwners: [Owner!]!
    getOwner(id: ID!): Owner
    allDevices: [Device!]!
    getDevice(id: ID!): Device
    getDevicesByStatus(status: SupportStatus!): [Device!]!
    getDevicesByOwner(ownerId: ID!): [Device!]!
    allModels: [Model!]!
    deviceCount: Int!
    devicesPage(limit: Int = 10, offset: Int = 0, ownerId: ID): DevicePage!
    devicesConnection(first: Int = 10, after: String, ownerId: ID): DeviceConnection!
    statusCounts(ownerId: ID): [StatusCount!]!
    me: User
  }

  type Mutation {
    addOwner(name: String!): Owner!
    updateOwner(id: ID!, name: String!): Owner
    addModel(
      company: String!
      product: String!
      version: String!
      supportEndsOn: String
    ): Model!
    addDevice(
      nickname: String!
      ownerId: ID!
      modelId: ID!
      purchasedOn: String
    ): Device!
    deleteDevice(id: ID!): Boolean!
    updateDevice(
      id: ID!
      nickname: String
      ownerId: ID
      modelId: ID
      purchasedOn: String
    ): Device
    register(
      name: String!
      email: String!
      password: String!
    ): AuthPayload!
    login(
      email: String!,
      password: String!
    ): AuthPayload!
  }

  type AuthPayload {
    token: String!
    user: User!
  }
`

function getStatus(model) {
  if (!model.supportEndsOn) {
    return "UNKNOWN"
  }

  const supportEnd = new Date(`${model.supportEndsOn}T00:00:00`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  if (supportEnd < today) {
    return "UNSUPPORTED"
  }

  const sixMonthsFromToday = new Date(today)
  sixMonthsFromToday.setMonth(sixMonthsFromToday.getMonth() + 6)

  if (supportEnd <= sixMonthsFromToday) {
    return "ENDING_SOON"
  }

  return "SUPPORTED"
}

// Cursors are opaque to clients: base64 of the last device's _id
const encodeCursor = (id) => Buffer.from(id.toString()).toString('base64')
function decodeCursor(cursor) {
  const id = Buffer.from(cursor, 'base64').toString()
  if (!mongoose.isValidObjectId(id)) {
    throw new GraphQLError('Invalid cursor', {
      extensions: { code: 'BAD_USER_INPUT' },
    })
  }
  return id
}
const clamp = (n, min, max) => Math.min(Math.max(n, min), max)

const resolvers = {
  Query: {
    allOwners: async (_, __, context) => await context.Owner.find(),
    getOwner: async (_, { id }, context) => await context.Owner.findById(id),
    allDevices: async (_, __, context) => await context.Device.find(),
    getDevice: async(_, { id }, context) => await context.Device.findById(id),
    getDevicesByStatus: async (_, { status }, context) => {
      const matchingModels = (await context.Model.find()).filter((model) =>
        getStatus(model) === status)
      const modelIds = matchingModels.map((model) => model.id)
      return await context.Device.find({ modelId: { $in: modelIds } })
    },
    getDevicesByOwner: async (_, { ownerId }, context) => await context.Device.find({ ownerId }),
    allModels: async (_, __, context) => await context.Model.find(),
    deviceCount: async (_, __, context) => await context.Device.countDocuments(),
    devicesPage: async (_, { limit, offset, ownerId }, context) => {
      const safeLimit = clamp(limit, 1, 50)
      const safeOffset = Math.max(offset, 0)
      const filter = ownerId ? { ownerId } : {}

      const [items, total] = await Promise.all([
        context.Device.find(filter).sort({ _id: -1 }).skip(safeOffset).limit(safeLimit),
        context.Device.countDocuments(filter),
      ])

      return { items, total, hasMore: safeOffset + items.length < total }
    },
    devicesConnection: async (_, { first, after, ownerId }, context) => {
      const limit = clamp(first, 1, 50)
      const filter = ownerId ? { ownerId } : {}
      // Newest first, so the cursor continues with smaller _ids
      if (after) filter._id = { $lt: decodeCursor(after) }

      // Fetch one extra to learn whether another page exists
      const docs = await context.Device.find(filter).sort({ _id: -1 }).limit(limit + 1)
      const hasNextPage = docs.length > limit
      const page = docs.slice(0, limit)

      return {
        edges: page.map((device) => ({ node: device, cursor: encodeCursor(device.id) })),
        pageInfo: {
          hasNextPage,
          endCursor: page.length ? encodeCursor(page[page.length - 1].id) : null,
        },
      }
    },
    statusCounts: async (_, { ownerId }, context) => {
      const filter = ownerId ? { ownerId } : {}
      const models = await context.Model.find()
      const statusByModel = new Map(models.map((m) => [m.id, getStatus(m)]))
      const counts = { SUPPORTED: 0, ENDING_SOON: 0, UNSUPPORTED: 0, UNKNOWN: 0 }

      const perModel = await context.Device.aggregate([
        { $match: filter.ownerId ? { ownerId: new mongoose.Types.ObjectId(ownerId) } : {} },
        { $group: { _id: '$modelId', count: { $sum: 1 } } },
      ])
      for (const { _id, count } of perModel) {
        const status = statusByModel.get(_id.toString())
        if (status) counts[status] += count
      }
      return Object.entries(counts).map(([status, count]) => ({ status, count }))
    },
    me: async (_, __, context) =>
      context.user ? await context.User.findById(context.user.userId) : null,
  },

  User: {
    owner: async (parent, __, context) => await context.Owner.findById(parent.ownerId),
  },

  Owner: {
    devices: async (parent, __, context) => await context.Device.find({ ownerId: parent.id }), 
  },

  Device: {
    owner: async (parent, __, context) => await context.Owner.findById(parent.ownerId),
    model: async (parent, __, context) => await context.Model.findById(parent.modelId) 
  },

  Model: {
    status: async (parent) => getStatus(parent),
  },
  Mutation: {
    addOwner: async (_, { name }, context) => {
      requireRole(context, 'admin')
      return await context.Owner.create({ name })
    },
    updateOwner: async (_, { id, name }, context) => {
      requireOwnerOrAdmin(context, id)
      return await context.Owner.findByIdAndUpdate(id, { name }, { returnDocument: 'after', runValidators: true })
    },
    addModel: async (_, { company, product, version, supportEndsOn }, context) => {
      requireRole(context, 'admin')
      return await context.Model.create({ company, product, version, supportEndsOn })
    },
    addDevice: async (_, { nickname, ownerId, modelId, purchasedOn }, context) => {
      requireOwnerOrAdmin(context, ownerId)

      const owner = await context.Owner.findById(ownerId)
      const model = await context.Model.findById(modelId)

      if (!owner) {
        throw new Error("Owner not found")
      }

      if (!model) {
        throw new Error("Model not found")
      }
      const device = context.Device.create({nickname, ownerId, modelId, purchasedOn })
      return await device
    },
    deleteDevice: async (_, { id }, context) => {
      requireAuth(context)

      const device = await context.Device.findById(id)
      if (!device) return false
      requireOwnerOrAdmin(context, device.ownerId)

      await device.deleteOne()
      return true
    },
    updateDevice: async (_, { id, nickname, ownerId, modelId, purchasedOn}, context) => {
      requireAuth(context)

      const device = await context.Device.findById(id)
      if (!device) return null
      requireOwnerOrAdmin(context, device.ownerId)

      const update = {}

      if (nickname !== undefined) update.nickname = nickname
      if (purchasedOn !== undefined) update.purchasedOn = purchasedOn

      if (ownerId !== undefined) {
        // Only admins can move a device to a different owner
        requireOwnerOrAdmin(context, ownerId)

        const owner = await context.Owner.findById(ownerId)
        if (!owner) {
          throw new Error("Owner not found")
        }
        update.ownerId = ownerId
      }

      if (modelId !== undefined) {
        const model = await context.Model.findById(modelId)
        if (!model) {
          throw new Error("Model not found")
        }
        update.modelId = modelId
      }
      
      return await context.Device.findByIdAndUpdate(id, update, { returnDocument: 'after', runValidators: true })
    },
    register: async (_, { name, email, password }, context) => {
      const cleanEmail = email.trim().toLowerCase()

      if (password.length < 8) {
        throw new GraphQLError('Password must be at least 8 characters', {
          extensions: { code: 'BAD_USER_INPUT'},
        })
      }

      const existing = await context.User.findOne({ email: cleanEmail })
      if (existing) {
        throw new GraphQLError('That email is already registered', {
          extensions: { code: 'BAD_USER_INPUT'},
        })
      }

      const passwordHash = await bcrypt.hash(password, 10)
      const owner = await context.Owner.create({ name })

      let user
      try {
        user = await context.User.create({
          email: cleanEmail,
          passwordHash,
          ownerId: owner.id,
        })
      } catch (err) {
        await context.Owner.findByIdAndDelete(owner.id)
        throw err
      }

      return { token: signToken(user), user }
    },
    login: async (_, { email, password }, context) => {
      const cleanEmail = email.trim().toLowerCase()
      const user = await context.User.findOne({ email: cleanEmail })
      const valid = user && await bcrypt.compare(password, user.passwordHash)

      // Same message for both cases, so it doesn't reveal which emails are registered
      if (!valid) {
        throw new GraphQLError('Invalid email or password', {
          extensions: { code: 'UNAUTHENTICATED'},
        })
      }

      return { token: signToken(user), user }
    }
  }
}

const server = new ApolloServer({ typeDefs, resolvers })
const { url } = await startStandaloneServer(server, {
  listen: { port:4000 },
  context: async ({ req }) => ({ 
    Owner, Model, Device, User,
    user: getUserFromToken(req.headers.authorization),
  })
})

console.log(`Server ready at: ${url}`)

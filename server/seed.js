// Adds 40 demo devices so pagination has something to page through.
import 'dotenv/config'
import mongoose from 'mongoose'
import Owner from './src/models/Owner.js'
import Model from './src/models/Model.js'
import Device from './src/models/Device.js'

await mongoose.connect(process.env.MONGO_URI)

const owners = await Owner.find()
const models = await Model.find()
if (!owners.length || !models.length) {
  console.error('Create at least one owner and one model first.')
  process.exit(1)
}

const names = ['Laptop', 'Phone', 'Tablet', 'Router', 'Desktop']
const docs = Array.from({ length: 40 }, (_, i) => ({
  nickname: `Demo ${names[i % names.length]} ${i + 1}`,
  ownerId: owners[i % owners.length].id,
  modelId: models[i % models.length].id,
}))

// Insert one at a time so _ids (and therefore ordering) are strictly increasing
for (const doc of docs) await Device.create(doc)

console.log(`Seeded ${docs.length} devices`)
await mongoose.disconnect()

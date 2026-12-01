import mongoose from 'mongoose'

const ownerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
})

const Owner = mongoose.model('Owner', ownerSchema)

export default Owner

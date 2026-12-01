import mongoose from 'mongoose'

const modelSchema = new mongoose.Schema({
  company: { type: String, required: true, trim: true, maxlength: 60 },
  product: { type: String, required: true, trim: true, maxlength: 60 },
  version: { type: String, required: true, trim: true, maxlength: 60 },
  supportEndsOn: {
    type: String,
    match: [/^\d{4}-\d{2}-\d{2}$/, 'supportEndsOn must be formatted YYYY-MM-DD'],
  },
})

const Model = mongoose.model('Model', modelSchema)

export default Model

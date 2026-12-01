import mongoose from "mongoose";

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/

const deviceSchema = new mongoose.Schema({
  nickname: { type: String, required: true, trim: true, maxlength: 60 },
  purchasedOn: {
    type: String,
    match: [DATE_FORMAT, 'purchasedOn must be formatted YYYY-MM-DD'],
  },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
  modelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Model', required: true, index: true },
})

const Device = mongoose.model('Device', deviceSchema)

export default Device

const mongoose = require("mongoose")

const entrySchema = new mongoose.Schema({

 transactionId:{
  type:mongoose.Schema.Types.ObjectId,
  ref:"Transaction"
 },

 accountId:{
  type:mongoose.Schema.Types.ObjectId,
  ref:"Account"
 },

 debit:{
  type:Number,
  default:0
 },

 credit:{
  type:Number,
  default:0
 }

})

module.exports = mongoose.model("Entry",entrySchema)
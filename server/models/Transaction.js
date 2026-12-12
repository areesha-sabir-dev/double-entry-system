const mongoose = require("mongoose")

const transactionSchema = new mongoose.Schema({

 account:{
  type:mongoose.Schema.Types.ObjectId,
  ref:"Account"
 },

 type:{
  type:String,
  enum:["debit","credit"]
 },

 amount:{
  type:Number,
  required:true
 },

 customerName:{
  type:String
 },

 invoice:{
  type:mongoose.Schema.Types.ObjectId,
  ref:"Invoice"
 },

 description:{
  type:String
 },

 status: {
  type:String,
  enum: ['Pending', 'Paid']
 },

 date:{
  type:Date,
  default:Date.now
 }

})

module.exports = mongoose.model("Transaction",transactionSchema)


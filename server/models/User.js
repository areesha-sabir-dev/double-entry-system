const mongoose = require("mongoose")

const userSchema = new mongoose.Schema({

 name:{
  type:String,
  required:true
 },

 email:{
  type:String,
  required:true,
  unique:true
 },

 password:{
  type:String,
  required:true
 },

 // Logins from before this moment no longer work
 passwordChangedAt:{
  type:Date
 },

 // The owner signs up first and adds everyone else; staff cannot manage users
 role:{
  type:String,
  enum:["owner","staff"],
  default:"staff"
 }

}, {
 timestamps:true,
 // Never send the password hash in API responses
 toJSON: {
  transform: (doc, ret) => {
   delete ret.password
   delete ret.passwordChangedAt
   return ret
  }
 }
})

module.exports = mongoose.model("User",userSchema)

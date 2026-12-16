
const User = require("../models/User")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const { validateNewUser, checkName, checkEmail, checkPassword, cleanName, cleanEmail, findByEmail, ensureOwner, isDuplicateKeyError } = require("../utils/users")
const { isDemoMode, isOpenSignupAllowed } = require("../config/settings")
const { DEMO_USER_ID } = require("../demo/demoData")
const { blockedMinutes, recordFailure, recordSuccess } = require("../utils/loginLimiter")

const signToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1d" })

// The very first account becomes the owner. After that signup is closed and the owner adds
// people on the Users page, unless ALLOW_SIGNUP=true lets anyone join as staff.
const isFirstUser = async () => (await User.countDocuments()) === 0

// The public demo has its own "Try the demo" login, so signup is always closed there
const isSignupOpen = async () => !isDemoMode() && (isOpenSignupAllowed() || await isFirstUser())

// SIGNUP STATUS (public): tells the login and signup pages what to offer
exports.signupStatus = async (req,res)=>{
 try{
  res.json({ open: await isSignupOpen(), firstUser: await isFirstUser(), demo: isDemoMode() })
 }catch(error){
  console.error(error)
  res.status(500).json({message:"Server error"})
 }
}

// SIGNUP
exports.signup = async (req,res)=>{

 try{

  if(!(await isSignupOpen())){
   return res.status(403).json({ message:"Signup is closed. Ask the owner to add you." })
  }

  // The signup form has a hidden "website" field that people never see or fill in.
  // Bots that fill in every field give themselves away, and no account is made.
  if(String(req.body.website || "").trim()){
   return res.status(400).json({ message:"Signup failed. Please try again." })
  }

  const input = validateNewUser(req.body)
  if(input.error){
   return res.status(400).json({ message: input.error })
  }

  // Emails are matched without caring about capital letters
  if(await findByEmail(input.email)){
   return res.status(400).json({ message:"An account with this email already exists" })
  }

  const hash = await bcrypt.hash(input.password,10)
  const role = (await isFirstUser()) ? "owner" : "staff"

  const user = await User.create({
   name: input.name,
   email: input.email,
   password: hash,
   role
  })

  res.json({
   message:"User created successfully",
   token: signToken(user),
   user
  })

 }catch(error){
  if(isDuplicateKeyError(error)){
   return res.status(400).json({ message:"An account with this email already exists" })
  }
  console.error(error)
  res.status(500).json({message:"Server error"})
 }

}


// DEMO LOGIN (public, only in demo mode): no password, fake data only
exports.demoLogin = async (req,res)=>{
 try{
  const user = isDemoMode() ? await User.findById(DEMO_USER_ID) : null
  if(!user) return res.status(404).json({ message:"The demo is not available" })
  res.json({ token: signToken(user), user })
 }catch(error){
  console.error(error)
  res.status(500).json({message:"Server error"})
 }
}


// LOGIN
exports.login = async (req,res)=>{

 try{

  const email = String(req.body.email || "").trim()
  const password = String(req.body.password || "")

  if(!email || !password){
   return res.status(400).json({ message:"Email and password are required" })
  }

  const waitMinutes = blockedMinutes(req.ip, email)
  if(waitMinutes){
   return res.status(429).json({
    message:`Too many wrong attempts. Please try again in ${waitMinutes} minute${waitMinutes === 1 ? "" : "s"}.`
   })
  }

  const user = await findByEmail(email)
  const match = user ? await bcrypt.compare(password,user.password) : false

  // Same message either way, so the response doesn't reveal which emails are registered
  if(!match){
   recordFailure(req.ip, email)
   return res.status(400).json({
    message:"Invalid email or password"
   })
  }

  recordSuccess(req.ip, email)

  // Older databases have no owner yet; the oldest user becomes it
  const owner = await ensureOwner()
  if(owner && String(owner._id) === String(user._id)) user.role = "owner"

  res.json({
   token: signToken(user),
   user
  })

 }catch(error){
  console.error(error)
  res.status(500).json({message:"Server error"})
 }

}


// CURRENT USER (requires a valid token)
exports.me = async (req,res)=>{
 try{
  const owner = await ensureOwner()
  if(owner && String(owner._id) === String(req.user._id)) req.user.role = "owner"
  res.json({ user: req.user })
 }catch(error){
  console.error(error)
  res.status(500).json({message:"Server error"})
 }
}


// UPDATE MY PROFILE (requires a valid token)
// Name can be changed freely. Changing the email or password needs the current password.
exports.updateMe = async (req,res)=>{
 try{

  // Everyone shares the demo account, so one visitor must not change it for the others
  if(isDemoMode()) return res.status(403).json({ message:"The demo profile cannot be changed" })

  const user = await User.findById(req.user._id)
  if(!user) return res.status(404).json({ message:"User not found" })

  const name = req.body.name === undefined ? user.name : cleanName(req.body.name)
  const email = req.body.email === undefined ? String(user.email).toLowerCase() : cleanEmail(req.body.email)
  const newPassword = String(req.body.newPassword || "")
  const currentPassword = String(req.body.currentPassword || "")

  // The signup rules apply to what is being changed, so older names and emails still save
  const nameChanged = name !== user.name
  const emailChanged = email !== String(user.email).toLowerCase()
  const error = (nameChanged && checkName(name)) || (emailChanged && checkEmail(email)) || (newPassword && checkPassword(newPassword))
  if(error) return res.status(400).json({ message: error })
  const input = { name, email }

  if(emailChanged || newPassword){
   if(!currentPassword){
    return res.status(400).json({ message:"Enter your current password to change your email or password" })
   }
   if(!(await bcrypt.compare(currentPassword, user.password))){
    return res.status(400).json({ message:"Current password is wrong" })
   }
  }

  if(emailChanged){
   const other = await findByEmail(input.email)
   if(other && String(other._id) !== String(user._id)){
    return res.status(400).json({ message:"An account with this email already exists" })
   }
   user.email = input.email
  }

  user.name = input.name
  if(newPassword){
   user.password = await bcrypt.hash(newPassword,10)
   user.passwordChangedAt = new Date()
  }
  await user.save()

  // Keep the owner role shown correctly for older databases
  const owner = await ensureOwner()
  if(owner && String(owner._id) === String(user._id)) user.role = "owner"

  // A new token, because a password change ends all older logins
  res.json({ message:"Profile updated", user, token: signToken(user) })

 }catch(error){
  if(isDuplicateKeyError(error)){
   return res.status(400).json({ message:"An account with this email already exists" })
  }
  console.error(error)
  res.status(500).json({message:"Server error"})
 }
}

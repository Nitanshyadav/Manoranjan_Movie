export const protectAdmin = async (req, res, next)=>{
  try{
    const { userId }=req.auth();
    const user = await clerkClient.users.getUser(userId)
    console.log("Admin check:", userId, user.privateMetadata.role)

    if(user.privateMetadata.role !== 'admin'){
      return res.json({success: false, message: "not authorized"})
    }
    next();
  }catch(error){
    console.error("Admin check failed:", error.message)
    return res.json({success: false, message: "not authorized"});
  }
}
import { clerkClient } from "@clerk/express";

export const protectAdmin = async (req, res, next)=>{
  try{
    const { userId } = req.auth();
    if(!userId){
      return res.json({success: false, message: "not authorized: no login token received"})
    }

    const user = await clerkClient.users.getUser(userId)
    if(user.privateMetadata.role !== 'admin'){
      return res.json({success: false, message: `not authorized: role is ${user.privateMetadata.role} for ${userId}`})
    }

    next();
  }catch(error){
    return res.json({success: false, message: `not authorized: ${error.message}`});
  }
}

import stripe from "stripe";
import Booking from '../models/Booking.js'
import { inngest } from "../inngest/index.js";

export const stripeWebhooks = async (request, response)=>{
  const stripeInstance = new stripe(process.env.STRIPE_SECRET_KEY);
  const sig = request.headers["stripe-signature"];

  let event;
  try{
    event = stripeInstance.webhooks.constructEvent(request.body, sig, process.env.STRIPE_WEBHOOK_SECRET)
  }catch(error){
    console.error("Webhook signature error:", error.message);
    return response.status(400).send(`Webhook Error: ${error.message}`);
  }

  try{
    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object;
        const sessionList = await stripeInstance.checkout.sessions.list({
          payment_intent: paymentIntent.id
        })

        const bookingId = sessionList.data[0]?.metadata?.bookingId;
        if(!bookingId) break;

        await Booking.findByIdAndUpdate(bookingId, {
          isPaid: true,
          paymentLink: ""
        })

        // Send confirmation email (a failure here shouldn't fail the payment update)
        try{
          await inngest.send({
            name: "app/show.booked",
            data: {bookingId}
          })
        }catch(error){
          console.error("Inngest error:", error.message);
        }

        break;
      }

      default:
        console.log('Unhandled event type:',event.type)
    }
    response.json({received: true})
  }catch(error){
    console.error("Webhook processing error:",error);
    response.status(500).send("Internal Server Error");
  }
}
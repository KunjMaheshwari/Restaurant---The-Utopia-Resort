import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js"
import Stripe from "stripe";

//config variables
const currency = "inr";
const deliveryCharge = 50;
const getFrontendUrl = (req) => process.env.FRONTEND_URL || req.get("origin") || "http://localhost:5173";
const getStripe = () => process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

// Placing User Order for Frontend using stripe
const placeOrder = async (req, res) => {

    let newOrder;
    try {
        const stripe = getStripe();
        if (!stripe) {
            return res.status(500).json({ success: false, message: "Stripe is not configured" });
        }

        if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
            return res.status(400).json({ success: false, message: "Cart is empty" });
        }

        newOrder = new orderModel({
            userId: req.body.userId,
            items: req.body.items,
            amount: req.body.amount,
            address: req.body.address,
        })
        await newOrder.save();

        const line_items = req.body.items.map((item) => ({
            price_data: {
                currency: currency,
                product_data: {
                    name: item.name
                },
                unit_amount: item.price * 100 
            },
            quantity: item.quantity
        }))

        line_items.push({
            price_data: {
                currency: currency,
                product_data: {
                    name: "Delivery Charge"
                },
                unit_amount: deliveryCharge * 100
            },
            quantity: 1
        })

        const session = await stripe.checkout.sessions.create({
            success_url: `${getFrontendUrl(req)}/verify?success=true&orderId=${newOrder._id}&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${getFrontendUrl(req)}/verify?success=false&orderId=${newOrder._id}`,
            line_items: line_items,
            mode: 'payment',
            client_reference_id: newOrder._id.toString(),
            metadata: {
                orderId: newOrder._id.toString(),
            },
        });

        newOrder.stripeSessionId = session.id;
        await newOrder.save();
        await userModel.findByIdAndUpdate(req.body.userId, { cartData: {} });
        res.json({ success: true, session_url: session.url });

    } catch (error) {
        console.log(error);
        if (newOrder && !newOrder.stripeSessionId) {
            try {
                await orderModel.findByIdAndDelete(newOrder._id);
            } catch (cleanupError) {
                console.log(cleanupError);
            }
        }
        res.status(500).json({ success: false, message: "Error" })
    }
}

// Placing User Order for Frontend using stripe
const placeOrderCod = async (req, res) => {

    try {
        if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
            return res.status(400).json({ success: false, message: "Cart is empty" });
        }

        const newOrder = new orderModel({
            userId: req.body.userId,
            items: req.body.items,
            amount: req.body.amount,
            address: req.body.address,
            payment: true,
        })
        await newOrder.save();
        await userModel.findByIdAndUpdate(req.body.userId, { cartData: {} });

        res.json({ success: true, message: "Order Placed" });

    } catch (error) {
        console.log(error);
        res.status(500).json({ success: false, message: "Error" })
    }
}

// Listing Order for Admin panel
const listOrders = async (req, res) => {
    try {
        const orders = await orderModel.find({});
        res.json({ success: true, data: orders })
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" })
    }
}

// User Orders for Frontend
const userOrders = async (req, res) => {
    try {
        const orders = await orderModel.find({ userId: req.body.userId });
        res.json({ success: true, data: orders })
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" })
    }
}

const updateStatus = async (req, res) => {
    console.log(req.body);
    try {
        await orderModel.findByIdAndUpdate(req.body.orderId, { status: req.body.status });
        res.json({ success: true, message: "Status Updated" })
    } catch (error) {
        res.json({ success: false, message: "Error" })
    }

}

const verifyOrder = async (req, res) => {
    const { orderId, success, session_id } = req.body;
    try {
        if (!orderId || typeof success === "undefined") {
            return res.status(400).json({ success: false, message: "Invalid verification request" });
        }

        const order = await orderModel.findById(orderId);
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        if (success === "true") {
            const stripe = getStripe();
            if (session_id && stripe) {
                const session = await stripe.checkout.sessions.retrieve(session_id);
                const sessionOrderId = session.client_reference_id || session.metadata?.orderId;
                if (
                    sessionOrderId !== orderId ||
                    order.stripeSessionId !== session_id ||
                    session.payment_status !== "paid"
                ) {
                    return res.status(400).json({ success: false, message: "Payment not verified" });
                }
            }
            await orderModel.findByIdAndUpdate(orderId, { payment: true });
            res.json({ success: true, message: "Paid" })
        }
        else {
            await orderModel.findByIdAndDelete(orderId)
            res.json({ success: false, message: "Not Paid" })
        }
    } catch (error) {
        console.log(error);
        res.status(500).json({ success: false, message: "Not Verified" })
    }

}

export { placeOrder, listOrders, userOrders, updateStatus, verifyOrder, placeOrderCod }

export async function POST(req: Request) {
  const { amount } = await req.json();
  if (!Number.isInteger(amount) || amount < 100) {
    return Response.json({ error: { description: "Invalid amount" } }, { status: 400 });
  }
  const auth = Buffer.from(
    `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
  ).toString("base64");

  const r = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({ amount, currency: "INR", receipt: "rcpt_" + Date.now() }),
  });
  const data = await r.json();
  return Response.json(data, { status: r.status });
}
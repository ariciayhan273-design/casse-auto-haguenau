const Stripe=require('stripe');
const {createClient}=require('@supabase/supabase-js');
const stripe=new Stripe(process.env.STRIPE_SECRET_KEY);
const sb=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_KEY);
exports.handler=async e=>{
  let ev;
  try{ev=stripe.webhooks.constructEvent(e.isBase64Encoded?Buffer.from(e.body,'base64'):e.body,e.headers['stripe-signature'],process.env.STRIPE_WEBHOOK_SECRET)}
  catch{return {statusCode:400,body:'Signature invalide'}}
  const id=ev.data.object.metadata&&ev.data.object.metadata.order_id;
  if(id&&ev.type==='checkout.session.completed')
    await sb.from('orders').update({status:'Payée'}).eq('id',id).eq('status','En attente de paiement');
  if(id&&ev.type==='checkout.session.expired'){
    const {data:o}=await sb.from('orders').select('items,status').eq('id',id).single();
    if(o&&o.status==='En attente de paiement'){
      await sb.rpc('release_stock',{items:o.items.map(l=>({id:l.id,qty:l.qty}))});
      await sb.from('orders').update({status:'Annulée'}).eq('id',id);
    }
  }
  return {statusCode:200,body:'ok'};
};

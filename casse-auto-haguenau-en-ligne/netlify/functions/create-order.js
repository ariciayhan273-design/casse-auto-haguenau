const Stripe=require('stripe');
const {createClient}=require('@supabase/supabase-js');
const sb=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_KEY);
const stripe=process.env.STRIPE_SECRET_KEY?new Stripe(process.env.STRIPE_SECRET_KEY):null;
const json=(c,b)=>({statusCode:c,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
exports.handler=async e=>{
  if(e.httpMethod!=='POST')return json(405,{error:'Méthode non autorisée'});
  let b;try{b=JSON.parse(e.body)}catch{return json(400,{error:'Requête invalide'})}
  const {items,customer={},mode,pay,note}=b;
  if(!Array.isArray(items)||!items.length||items.length>30||!customer.name||!customer.phone)return json(400,{error:'Informations manquantes'});
  const qtys=new Map();
  for(const i of items){const q=Math.floor(Number(i.qty));if(!i.id||!(q>=1&&q<=50))return json(400,{error:'Quantité invalide'});qtys.set(i.id,(qtys.get(i.id)||0)+q)}
  // Les prix viennent de la base, jamais du navigateur
  const {data:rows,error}=await sb.from('parts').select('id,name,price').in('id',[...qtys.keys()]);
  if(error||!rows||rows.length!==qtys.size)return json(400,{error:'Une pièce n’existe plus.'});
  const lines=rows.map(r=>({id:r.id,name:r.name,price:Number(r.price),qty:qtys.get(r.id)}));
  const total=Math.round(lines.reduce((s,l)=>s+l.price*l.qty,0)*100)/100;
  const card=String(pay).startsWith('Carte');
  if(card&&!stripe)return json(503,{error:'Le paiement par carte n’est pas encore activé.'});
  const stock=lines.map(l=>({id:l.id,qty:l.qty}));
  const {error:re}=await sb.rpc('reserve_stock',{items:stock});
  if(re)return json(409,{error:'Stock insuffisant pour une des pièces.'});
  const ref='CMD-'+Math.random().toString(36).slice(2,8).toUpperCase();
  const {data:o,error:oe}=await sb.from('orders').insert({ref,status:card?'En attente de paiement':'Nouvelle',name:String(customer.name).slice(0,120),phone:String(customer.phone).slice(0,40),email:String(customer.email||'').slice(0,160),mode:String(mode||'').slice(0,60),pay:String(pay||'').slice(0,60),note:String(note||'').slice(0,500),items:lines,total}).select().single();
  if(oe){await sb.rpc('release_stock',{items:stock});return json(500,{error:'Commande impossible, réessayez.'})}
  if(!card)return json(200,{ref,total});
  const site=process.env.SITE_URL||process.env.URL;
  try{
    const s=await stripe.checkout.sessions.create({
      mode:'payment',payment_method_types:['card'],customer_email:customer.email||undefined,
      line_items:lines.map(l=>({quantity:l.qty,price_data:{currency:'eur',unit_amount:Math.round(l.price*100),product_data:{name:l.name}}})),
      metadata:{order_id:o.id,ref},expires_at:Math.floor(Date.now()/1000)+1800,
      success_url:`${site}/?paid=${ref}`,cancel_url:`${site}/?cancel=1`});
    await sb.from('orders').update({stripe_session:s.id}).eq('id',o.id);
    return json(200,{ref,total,url:s.url});
  }catch(err){
    await sb.from('orders').update({status:'Annulée'}).eq('id',o.id);await sb.rpc('release_stock',{items:stock});
    return json(500,{error:'Paiement indisponible, réessayez.'});
  }
};

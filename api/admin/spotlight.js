const { requireAdmin, firebaseAuth } = require("../_auth");
const { supabaseAdmin } = require("../_supabase");
const CATEGORIES = new Set(["academics","sports","arts","leadership","community","events"]);
const clean = (v,n=500)=>String(v??"").trim().slice(0,n);
module.exports = async function handler(req,res){
  if(req.method==="POST"){
    const header=String(req.headers.authorization||"");
    const token=header.match(/^Bearer\s+(.+)$/i)?.[1];
    if(!token)return res.status(401).json({error:"Sign in to nominate."});
    try {\n      const user=await firebaseAuth().verifyIdToken(token,true);\n      if(!user.uid || user.email_verified!==true || user.isAnonymous) return res.status(403).json({error:"Verified sign-in required"});\n      const d=req.body||{}; const category=clean(d.category,24).toLowerCase();\n      if(!CATEGORIES.has(category)) return res.status(400).json({error:"Invalid category"});\n      const name=clean(d.nominee_name,80), achievement=clean(d.achievement,500);\n      if(!name||achievement.length<5) return res.status(400).json({error:"Name and a meaningful nomination are required"});\n      const {data,error}=await supabaseAdmin().from("spotlight_nominations").insert({nominee_name:name,category,achievement,nominated_by:user.uid}).select("id,created_at,status").single();\n      if(error) throw error; return res.status(201).json(data);\n    } catch(e){ return res.status(401).json({error:"Could not verify account or save nomination"}); }
  }
  const admin=await requireAdmin(req,res); if(!admin)return;
  const sb=supabaseAdmin();
  try{
    if(req.method==="GET"){
      const [n,h]=await Promise.all([
        sb.from("spotlight_nominations").select("*").order("created_at",{ascending:false}).limit(200),
        sb.from("spotlight_hall_of_fame").select("*").order("position",{ascending:true}).order("updated_at",{ascending:false})
      ]);
      if(n.error)throw n.error;if(h.error)throw h.error;
      return res.status(200).json({nominations:n.data||[],hall:h.data||[]});
    }
    if(req.method==="PATCH"){
      const id=clean(req.body?.id,64);const status=clean(req.body?.status,16);
      if(!id||!["pending","approved","rejected"].includes(status))return res.status(400).json({error:"Invalid nomination update"});
      const {data,error}=await sb.from("spotlight_nominations").update({status}).eq("id",id).select().single();
      if(error)throw error;return res.status(200).json(data);
    }
    if(req.method==="PUT"){
      const d=req.body||{};
      if(d.id){
        const {data,error}=await sb.from("spotlight_hall_of_fame").update({
          name:clean(d.name,80),title:clean(d.title,100),category:CATEGORIES.has(d.category)?d.category:"community",
          portrait_url:clean(d.portrait_url,500),editorial:clean(d.editorial,500),achievement:clean(d.achievement,500),
          published:!!d.published,position:Number.isFinite(Number(d.position))?Number(d.position):0,updated_at:new Date().toISOString()
        }).eq("id",d.id).select().single();
        if(error)throw error;return res.status(200).json(data);
      }
      const {data,error}=await sb.from("spotlight_hall_of_fame").insert({
        name:clean(d.name,80),title:clean(d.title,100),category:CATEGORIES.has(d.category)?d.category:"community",
        portrait_url:clean(d.portrait_url,500),editorial:clean(d.editorial,500),achievement:clean(d.achievement,500),
        published:!!d.published,position:Number.isFinite(Number(d.position))?Number(d.position):0
      }).select().single();
      if(error)throw error;return res.status(201).json(data);
    }
    if(req.method==="DELETE"){
      const id=clean(req.query.id,64);if(!id)return res.status(400).json({error:"Missing record id"});
      const {error}=await sb.from("spotlight_hall_of_fame").delete().eq("id",id);if(error)throw error;
      return res.status(204).end();
    }
    res.setHeader("Allow","GET, PATCH, PUT, DELETE");return res.status(405).end();
  }catch(e){return res.status(500).json({error:"Spotlight admin request failed",details:e.message});}
};

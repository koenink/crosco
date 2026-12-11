/* Bootstrap user: PASSWORD='...' node server/create-user.js admin@contoh.id admin[,reviewer] */
const {Pool}=require("pg"),auth=require("./auth");
(async()=>{const [email,rl]=process.argv.slice(2),pw=process.env.PASSWORD||"",roles=(rl||"").split(",").filter(Boolean);
  if(!/^[^@\s]+@[^@\s]+$/.test(email||"")||pw.length<12||!roles.length||roles.some(r=>!auth.ROLES.includes(r))){console.error("pakai: PASSWORD=<min 12 char> node server/create-user.js email role[,role]  (role: "+auth.ROLES.join("|")+")");process.exit(1)}
  const pool=new Pool({connectionString:process.env.DATABASE_URL});
  try{const r=await pool.query("insert into users(email,password_hash,roles) values($1,$2,$3) returning id",[email.toLowerCase(),auth.hashPassword(pw),roles]);console.log("dibuat:",r.rows[0].id)}
  catch(e){console.error(e.message);process.exitCode=1}finally{await pool.end()}})();

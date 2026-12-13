import express,{type ErrorRequestHandler,type RequestHandler} from 'express'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {z} from 'zod'

class Problem extends Error {constructor(public status:number,message:string){super(message)}}
const random=()=>randomBytes(32).toString('hex')
const digest=(value:string)=>createHash('sha256').update(value).digest('hex')
const hash=async(password:string,salt:string)=> (await promisify(scrypt)(password,salt,64)) as Buffer
const login=z.object({email:z.string().trim().toLowerCase().email().max(254),password:z.string().min(8).max(128)})
const profile=login.extend({name:z.string().trim().min(1).max(60)})
type User={id:number,email:string,name:string,role:'admin'|'user'|'guest'}
export function createApp(file:string,clock=Date.now){
 const db=new DatabaseSync(file)
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,name TEXT,role TEXT,salt TEXT,password BLOB);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,userId INTEGER REFERENCES users,expires INTEGER);`)
 const app=express()
 app.use(express.json({limit:'16kb'}))
 async function createUser(input:z.input<typeof profile>,role:User['role']='user'){
 const {email,name,password}=profile.parse(input),salt=random()
 const user=db.prepare('INSERT OR IGNORE INTO users(email,name,role,salt,password) VALUES(?,?,?,?,?) RETURNING id,email,name,role').get(email,name,role,salt,await hash(password,salt)) as User|undefined
 if(!user)throw new Problem(409,'Email already registered')
 return user
 }
 function session(user:User){
 const token=random()
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),user.id,clock()+7*86400000)
 return {token,user}
 }
 app.post('/api/auth/register',async(req,res)=>{res.status(201).json(session(await createUser(req.body)))})
 app.post('/api/auth/login',async(req,res)=>{
 const {email,password}=login.parse(req.body)
 const row=db.prepare('SELECT * FROM users WHERE email=?').get(email) as (User&{salt:string,password:Buffer})|undefined
 const candidate=await hash(password,row?.salt??random())
 if(!row||!timingSafeEqual(row.password,candidate))throw new Problem(401,'Incorrect email or password')
 const {id,name,role}=row
 res.json(session({id,name,email,role}))
 })
 app.use('/api',(req,res,next)=>{
 const token=digest(req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]??'')
 const user=db.prepare('SELECT id,name,email,role FROM sessions JOIN users ON users.id=userId WHERE token=? AND expires>?').get(token,clock())
 if(!user)throw new Problem(401,'Please sign in again')
 res.locals.user=user
 res.locals.token=token
 next()
 })
 app.post('/api/auth/logout',(_,res)=>{db.prepare('DELETE FROM sessions WHERE token=?').run(res.locals.token);res.sendStatus(204)})
 const admin:RequestHandler=(_,res,next)=>{
 if(res.locals.user.role!=='admin')throw new Problem(403,'Admin access required')
 next()
 }
 app.get('/api/events',(_,res)=>{res.json([])})
 app.post(['/api/events','/api/events/:id/add-seats'],admin)
 app.put('/api/events/:id',admin)
 app.delete('/api/events/:id',admin)
 app.use('/api',()=>{throw new Problem(404,'Unknown route')})
 const errors:ErrorRequestHandler=(err,_req,res,_next)=>{
 if(err instanceof z.ZodError){const x=err.issues[0];res.status(400).json({error:x.path.join('.')+' '+x.message});return}
 const status=err.status??500
 if(status===500)console.error(err)
 res.status(status).json({error:err instanceof Problem?err.message:status===500?'Internal error':'Invalid request'})
 }
 app.use(errors)
 return {app,db,createUser}
}

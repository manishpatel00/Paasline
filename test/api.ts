import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {createApp} from '../server/app.ts'
const dir=mkdtempSync(tmpdir()+'/pass-')
let now=Date.now()
const {app,db,createUser}=createApp(dir+'/test.db',()=>now)
after(()=>{db.close();rmSync(dir,{recursive:true})})
const api=request(app), password='a good password'
const person={name:'Jane',email:'Jane@example.org',password}
let admin:string,user:string
before(async()=>{
 await createUser({...person,email:'team@test.com'},'admin')
 admin='Bearer '+(await api.post('/api/auth/login').send({email:'team@test.com',password}).expect(200)).body.token
})
test('register normalizes email and never accepts an elevated role',async()=>{
 const {body}=await api.post('/api/auth/register').send({...person,role:'admin'}).expect(201)
 assert.equal(body.user.role,'user')
 assert.equal(body.user.email,'jane@example.org')
 user='Bearer '+body.token
 await api.post('/api/auth/register').send({...person,email:'jane@example.org'}).expect(409)
})
test('login validates credentials and payload',async()=>{
 await api.post('/api/auth/login').send({...person,password:'incorrect'}).expect(401)
 await api.post('/api/auth/register').send({...person,password:'short'}).expect(400)
 await api.post('/api/auth/login').send(person).expect(200)
})
test('events require login and only admins may change inventory',async()=>{
 await api.get('/api/events').expect(401)
 await api.get('/api/events').set('Authorization',user).expect(200)
 for(const path of ['/api/events','/api/events/1/add-seats'])await api.post(path).set('Authorization',user).expect(403)
 await api.put('/api/events/1').set('Authorization',user).expect(403)
 await api.delete('/api/events/1').set('Authorization',user).expect(403)
})
const future=new Date(now+86400000).toISOString()
const event={code:'LIVE',name:'Indie night',venue:'Town Hall',category:'Music',date:future,price:10.01,seats:3}
const post=(path:string,data:object={},token=admin)=>api.post('/api/'+path).set('Authorization',token).send(data)
const get=(path='events',token=user)=>api.get('/api/'+path).set('Authorization',token)
const update=(id:number,data:object)=>api.put('/api/events/'+id).set('Authorization',admin).send(data)
const remove=(id:number)=>api.delete('/api/events/'+id).set('Authorization',admin)
const seats=async()=> (await get()).body.find((e:any)=>e.code==='LIVE').seats
let id:number
test('create and edit reject duplicate codes even with different case',async()=>{
 id=(await post('events',event).expect(201)).body.id
 await post('events',{...event,code:' live '}).expect(409)
 const other=(await post('events',{...event,code:'B'}).expect(201)).body.id
 await update(other,{code:event.code}).expect(409)
 await update(other,{name:'Changed'}).expect(200)
 await remove(other).expect(204)
 await remove(other).expect(404)
})
test('search combines text, category, inclusive date and money boundaries',async()=>{
 const results=await get('events/search').query({name:'IND',venue:'hall',category:'music',from:future,to:future,minPrice:10.01,maxPrice:10.01}).expect(200)
 assert.equal(results.body.length,1)
 for(const query of [{name:'pop'},{venue:'arena'},{category:'comedy'},{minPrice:11},{maxPrice:10},{to:new Date(now).toISOString()}])assert.deepEqual((await get('events/search').query(query)).body,[])
 await get('events/search?from=bad').expect(400)
})
test('inventory cannot be overwritten and increments are positive integers',async()=>{
 await update(id,{seats:999}).expect(400)
 for(const count of [-1,0,1.5,'2'])await post('events/'+id+'/add-seats',{seats:count}).expect(400)
 await post('events/'+id+'/add-seats',{seats:2}).expect(200)
 assert.equal(await seats(),5)
})

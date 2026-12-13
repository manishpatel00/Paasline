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

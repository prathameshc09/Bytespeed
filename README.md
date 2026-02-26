# Identity Reconciliation Service | Bytespeed 

This backend service links multiple contact records (email/phone) that belong to the same customer and returns a unified identity.

##  Endpoint
**POST** `/identify`  
`http://localhost:3000/identify`

## 🛠 Tech Stack
Node.js • Express • PostgreSQL

##  Setup
1. Install dependencies  
   ```
   npm install
   ```
2. Create PostgreSQL database `bitespeed` and the `Contact` table.
3. Create `.env`:
   ```
   DATABASE_URL=postgresql://postgres:your_password@localhost:5432/bitespeed
   PORT=3000
   ```
4. Start server  
   ```
   node server.js
   ```

##  Example Request
```json
{
  "email": "doc@fluxkart.com",
  "phoneNumber": "999999"
}
```

##  Response
Returns a consolidated contact with:

- primary contact id  
- all linked emails  
- all linked phone numbers  
- secondary contact ids  

##  Test in Browser
Open:
```
http://localhost:3000
```

## 👨‍💻 Author
Prathamesh Chaudhari

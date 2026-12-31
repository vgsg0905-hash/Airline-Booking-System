first run this 
npm install
npm start 
if you see skyverse server started you are good to go

The server refuses to start without this:

JWT_SECRET=put-any-random-text-here-at-least-32-characters-long
PORT=4000
2. Run the command that matches the result

If it's in backend:

powershell
cd backend
node server.js

If it's in backend\src:

powershell
cd backend
node src/server.js

If it's in src:

powershell
node src/server.js

its should look like server started
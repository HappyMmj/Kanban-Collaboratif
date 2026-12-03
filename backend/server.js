import express from 'express'; // impor de la fonction qui retourne une objet
import http from 'http'; // import de d'un objet http donc on utilise . pour accede au methode  
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';

dotenv.config();

const app = express(); // creation d'une objet app qui permet de gerer les route, les donne (JsOON, formulaire ...)
const server = http.createServer(app); //  creation d'un seerveur reseau http en branchant le app 

// creation du serveur temps reel socket.io par dessus server et autorise les requetes venant de votre frontend http://localhost:5173
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

app.use(cors());
app.use(express.json());

// Routes API
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

app.get('/', (req, res) => {
  res.send('API Kanban Collaboratif en ligne');
});

// Synchronisation temps réel
io.on('connection', (socket) => {
  console.log(`Utilisateur connecté (${socket.id})`);

  socket.on('sync_board', (data) => {
    socket.broadcast.emit('board_updated', data);
  });

  socket.on('disconnect', () => {
    console.log(`Utilisateur déconnecté (${socket.id})`);
  });
});

const PORT = process.env.PORT || 5000;

initDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
  });
});

import express from 'express'; // impor de la fonction qui retourne une objet
import http from 'http'; // import de d'un objet http donc on utilise . pour accede au methode  
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import invitationRoutes from './routes/invitationRoutes.js';
import { attachProjectSocketHandlers } from './services/projectSockets.js';
import { csrfProtection } from './middlewares/csrfMiddleware.js';

dotenv.config();

const app = express(); // creation d'une objet app qui permet de gerer les route, les donne (JsOON, formulaire ...)
const server = http.createServer(app); //  creation d'un seerveur reseau http en branchant le app 
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
const clientOrigin = new URL(clientUrl).origin;
const corsOptions = {
  origin: clientOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
};

// creation du serveur temps reel socket.io par dessus server et autorise les requetes venant de votre frontend http://localhost:5173
const io = new Server(server, {
  cors: corsOptions,
});
attachProjectSocketHandlers(io);
app.set('io', io);

app.use(cors(corsOptions));
app.use(express.json());
app.use('/api', csrfProtection);

// Routes API
app.use('/api/auth', authRoutes);
app.use('/api/invitations', invitationRoutes);
app.use('/api/projects', projectRoutes);

app.get('/', (req, res) => {
  res.send('API Kanban Collaboratif en ligne');
});

const PORT = process.env.PORT || 5000;

initDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
  });
});

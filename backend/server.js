import express from 'express'; // impor de la fonction qui retourne une objet
import http from 'http'; // import de d'un objet http donc on utilise . pour accede au methode  
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDB } from './config/db.js';
import { assertSecurityConfig } from './config/security.js';
import authRoutes from './routes/authRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import invitationRoutes from './routes/invitationRoutes.js';
import { attachProjectSocketHandlers } from './services/projectSockets.js';
import { csrfProtection } from './middlewares/csrfMiddleware.js';
import { handleRequestError, validateRequest } from './middlewares/requestValidation.js';

dotenv.config();

const app = express(); // creation d'une objet app qui permet de gerer les route, les donne (JsOON, formulaire ...)
const server = http.createServer(app); //  creation d'un seerveur reseau http en branchant le app 
const { clientOrigin } = assertSecurityConfig();
const frontendDistDirectory = resolve(fileURLToPath(new URL('../frontend/dist', import.meta.url)));
const frontendIndexPath = resolve(frontendDistDirectory, 'index.html');
const hasFrontendBuild = existsSync(frontendIndexPath);
if (process.env.NODE_ENV === 'production' && !hasFrontendBuild) {
  throw new Error('Build frontend introuvable : exécute `npm --prefix frontend run build` avant le démarrage en production.');
}

// Render termine HTTPS au proxy et transmet la requête à une seule couche de proxy.
app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false);
const corsOptions = {
  origin: clientOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
};

// Socket.IO partage le serveur HTTP et l'origine autorisée du frontend.
const io = new Server(server, {
  cors: corsOptions,
});
attachProjectSocketHandlers(io);
app.set('io', io);

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      styleSrc: ["'self'"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'", clientOrigin, 'ws:', 'wss:'],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
    },
  },
}));
app.use(cors(corsOptions));
app.use(express.json({ limit: '32kb', strict: true }));
app.use('/api', csrfProtection);
app.use('/api', validateRequest);

// Routes API
app.use('/api/auth', authRoutes);
app.use('/api/invitations', invitationRoutes);
app.use('/api/projects', projectRoutes);

app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

app.use('/api', (req, res) => res.status(404).json({ message: 'Ressource API introuvable.' }));

if (hasFrontendBuild) {
  app.use(express.static(frontendDistDirectory, { index: 'index.html' }));
  app.get(/.*/, (req, res, next) => {
    if (!req.accepts('html')) return next();
    res.sendFile(frontendIndexPath);
  });
} else {
  app.get('/', (req, res) => res.send('API Kanban Collaboratif en ligne'));
}

app.use((req, res) => res.status(404).json({ message: 'Ressource introuvable.' }));
app.use(handleRequestError);

const PORT = process.env.PORT || 5000;

initDB().then(() => {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Serveur démarré sur le port ${PORT}.`);
  });
}).catch((error) => {
  console.error('Démarrage du serveur refusé :', error.message);
  process.exitCode = 1;
});

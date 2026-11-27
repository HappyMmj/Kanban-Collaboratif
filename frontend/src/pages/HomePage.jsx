import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div style={{ textAlign: 'center', padding: '60px 20px', fontFamily: 'sans-serif' }}>
      <h1>📋 Kanban Collaboratif Temps Réel</h1>
      <p style={{ maxWidth: '600px', margin: '20px auto', color: '#555' }}>
        Organisez vos tâches en équipe, déplacez vos cartes par glisser-déposer et observez les mises à jour instantanément.
      </p>

      {user ? (
        <div>
          <p>Bienvenue, <strong>{user.username}</strong> !</p>
          <Link to="/board" style={btnStyle}>Accéder au Tableau Kanban</Link>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
          <Link to="/login" style={btnStyle}>Se connecter / S'inscrire</Link>
        </div>
      )}
    </div>
  );
}

const btnStyle = {
  display: 'inline-block',
  padding: '12px 24px',
  backgroundColor: '#2563eb',
  color: '#fff',
  textDecoration: 'none',
  borderRadius: '6px',
  fontWeight: 'bold'
};

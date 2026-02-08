import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { SignIn, useAuth } from '@clerk/clerk-react';
import '../styles/Login.css';

export default function Login() {
  const navigate = useNavigate();
  const { isSignedIn, isLoaded } = useAuth();

  // Redirect if already signed in
  useEffect(() => {
    if (isLoaded && isSignedIn) {
      navigate('/dashboard');
    }
  }, [isLoaded, isSignedIn, navigate]);

  // Generate stars and shooting stars on component mount
  useEffect(() => {
    const starsContainer = document.getElementById('stars');
    if (starsContainer) {
      starsContainer.innerHTML = '';
      
      // Static twinkling stars
      for (let i = 0; i < 200; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        star.style.left = Math.random() * 100 + '%';
        star.style.top = Math.random() * 100 + '%';
        const size = Math.random() * 2 + 1 + 'px';
        star.style.width = size;
        star.style.height = size;
        star.style.setProperty('--duration', (Math.random() * 3 + 1) + 's');
        starsContainer.appendChild(star);
      }

      // Shooting stars interval
      const createShootingStar = () => {
        const star = document.createElement('div');
        star.className = 'shooting-star';
        star.style.left = Math.random() * 100 + '%';
        star.style.top = Math.random() * 60 + '%';
        const angle = Math.random() * 45;
        star.style.transform = `rotate(${angle}deg)`;
        starsContainer.appendChild(star);
        star.style.animation = 'shoot 3s ease-in-out';
        setTimeout(() => star.remove(), 3000);
      };

      const shootingStarInterval = setInterval(createShootingStar, 4000);
      return () => clearInterval(shootingStarInterval);
    }
  }, []);

  const handleMouseMove = (e) => {
    const stars = document.getElementById('stars');
    const loginForm = document.querySelector('.login-container');
    
    if (stars && loginForm) {
      const x = (window.innerWidth - e.pageX * 2) / 100;
      const y = (window.innerHeight - e.pageY * 2) / 100;
      
      stars.style.transform = `translateX(${x}px) translateY(${y}px)`;
      loginForm.style.transform = `translateX(${-x / 2}px) translateY(${-y / 2}px)`;
    }
  };

  return (
    <div className="login-page" onMouseMove={handleMouseMove}>
      <div className="stars" id="stars"></div>
      
      <div className="login-container" style={{ maxWidth: '450px', padding: '2rem' }}>
        <h2 className="clickable-title" onClick={() => navigate('/')} style={{ whiteSpace: 'nowrap', marginBottom: '1.5rem' }}>Cosmic Watch</h2>
        
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <SignIn
            routing="hash"
            afterSignInUrl="/dashboard"
            signUpUrl="/register"
          />
        </div>
        
        <div className="register-link">
          New to the cosmos? <span onClick={() => navigate('/register')}>Register here</span>
        </div>
      </div>
    </div>
  );
}

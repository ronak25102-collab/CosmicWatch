export const HomeIcon = ({ size = 24, className = "" }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    style={{ display: 'block' }}
  >
    {/* Planet */}
    <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="2" />
    
    {/* Ring */}
    <ellipse cx="12" cy="12" rx="9.5" ry="3.5" stroke="currentColor" strokeWidth="2" transform="rotate(-30 12 12)" />
    
    {/* Top Hexagon Accent */}
    <path 
      d="M12 2L13.5 2.8V4.4L12 5.2L10.5 4.4V2.8L12 2Z" 
      fill="currentColor"
    />
  </svg>
);


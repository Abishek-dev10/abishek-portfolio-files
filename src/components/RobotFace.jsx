/** Small animated 2D robot head for the chat header (eyes react to the assistant mode). */
export default function RobotFace({ mode = 'idle' }) {
  return (
    <svg className={`robot-face ${mode}`} viewBox="0 0 40 40" aria-hidden="true">
      <line x1="20" y1="3" x2="20" y2="9" stroke="#FF1F3D" strokeWidth="1.6" strokeLinecap="round" />
      <circle className="bulb" cx="20" cy="3" r="2.2" />
      <rect x="7" y="9" width="26" height="22" rx="10" fill="#FFF1F3" />
      <rect x="10.5" y="14" width="19" height="12" rx="6" fill="#08020A" />
      <ellipse className="eye" cx="15.5" cy="20" rx="2.2" ry="2.9" />
      <ellipse className="eye" cx="24.5" cy="20" rx="2.2" ry="2.9" />
      <rect x="3.5" y="17" width="3.5" height="7" rx="1.7" fill="#FF1F3D" />
      <rect x="33" y="17" width="3.5" height="7" rx="1.7" fill="#FF1F3D" />
    </svg>
  )
}
